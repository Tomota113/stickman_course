import { STICKMAN_APPEARANCES } from './constants';
import type { GameSimulation } from './simulation';
import type { ActiveTrap, Platform, RacerState } from './types';

export interface Vec2 {
  x: number;
  y: number;
}

/**
 * Exact 2-bone analytical Inverse Kinematics solver so stickman knees bend FORWARD
 * and elbows bend BACKWARD like Pivot Animator / Alan Becker Flash animations.
 */
export function solveTwoBoneIK(
  root: Vec2,
  target: Vec2,
  len1: number,
  len2: number,
  bendSign: 1 | -1,
): { mid: Vec2; end: Vec2 } {
  const dx = target.x - root.x;
  const dy = target.y - root.y;
  const rawDist = Math.hypot(dx, dy) || 0.001;
  const maxReach = len1 + len2 - 0.5;
  const minReach = Math.abs(len1 - len2) + 0.5;
  const dist = Math.max(minReach, Math.min(maxReach, rawDist));

  const baseAngle = Math.atan2(dy, dx);
  const cosAngle = Math.max(-1, Math.min(1, (len1 * len1 + dist * dist - len2 * len2) / (2 * len1 * dist)));
  const jointAngle = baseAngle + bendSign * Math.acos(cosAngle);

  const mid: Vec2 = {
    x: root.x + Math.cos(jointAngle) * len1,
    y: root.y + Math.sin(jointAngle) * len1,
  };
  const end: Vec2 = {
    x: root.x + (dx / rawDist) * dist,
    y: root.y + (dy / rawDist) * dist,
  };
  return { mid, end };
}

function boilOffset(seed: number, boilFrame: number, amp = 1.15): number {
  const s = Math.sin(seed * 12.9898 + boilFrame * 78.233) * 43758.5453;
  return (s - Math.floor(s) - 0.5) * 2 * amp;
}

function drawSketchRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  seed: number,
  boilFrame: number,
  fill: string,
  stroke = '#141418',
): void {
  const j1 = boilOffset(seed + 1, boilFrame, 1.0);
  const j2 = boilOffset(seed + 2, boilFrame, 1.0);
  const j3 = boilOffset(seed + 3, boilFrame, 1.0);
  const j4 = boilOffset(seed + 4, boilFrame, 1.0);

  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(x + j1, y + j2);
  ctx.lineTo(x + w + j3, y + j1);
  ctx.lineTo(x + w + j2, y + h + j4);
  ctx.lineTo(x + j4, y + h + j3);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2.6;
  ctx.lineJoin = 'round';
  ctx.stroke();
}

export function renderSimulation(
  ctx: CanvasRenderingContext2D,
  sim: GameSimulation,
  width: number,
  height: number,
): void {
  const boilFrame = Math.floor(sim.elapsedTime * 10); // Authentic 10-12fps Flipnote/Flash boiling ink cadence
  const theme = sim.track.theme;

  // 1. Animation paper / sketchbook / blueprint backdrop
  const bgColor =
    theme === 'blueprint' ? '#EDF3F8' : theme === 'studio' ? '#F3EFE6' : '#F6F2E8';
  const gridColor =
    theme === 'blueprint'
      ? 'rgba(37, 99, 235, 0.09)'
      : theme === 'studio'
        ? 'rgba(20, 20, 24, 0.065)'
        : 'rgba(120, 113, 108, 0.11)';

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, width, height);

  // Parallax animation grid & notebook margin lines
  drawPaperBackground(ctx, sim, width, height, gridColor, theme);

  // Camera shake from trauma * trauma
  const shakeMag = sim.trauma * sim.trauma * 18;
  const shakeX = (Math.random() - 0.5) * 2 * shakeMag;
  const shakeY = (Math.random() - 0.5) * 2 * shakeMag;

  const halfWorldW = (width * 0.5) / sim.cameraZoom + 220;
  const viewLeft = sim.cameraX - halfWorldW;
  const viewRight = sim.cameraX + halfWorldW;

  ctx.save();
  ctx.translate(width * 0.5 + shakeX, height * 0.54 + shakeY);
  ctx.scale(sim.cameraZoom, sim.cameraZoom);
  ctx.translate(-sim.cameraX, -sim.cameraY);

  // 2. Parallax sketched skyline silhouettes in world space
  drawWorldParallax(ctx, sim, width);

  // 3. Start & Finish banners (race mode only) or Arena KO pit line
  if (!sim.track.isArena) {
    drawStartAndFinish(ctx, sim, boilFrame);
  } else {
    ctx.save();
    ctx.setLineDash([10, 10]);
    ctx.strokeStyle = 'rgba(225, 29, 72, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-220, sim.track.deathY - 35);
    ctx.lineTo(1320, sim.track.deathY - 35);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // 4. Platforms, bounce pads, boost strips, hazards (frustum culled)
  for (let i = 0; i < sim.track.platforms.length; i++) {
    const p = sim.track.platforms[i];
    if (p.x + p.w < viewLeft || p.x > viewRight) continue;
    drawPlatform(ctx, p, i * 13, boilFrame, sim.elapsedTime);
  }

  // 5. Trap Crates ("?" sketchbook boxes, frustum culled)
  for (let i = 0; i < sim.track.crates.length; i++) {
    const c = sim.track.crates[i];
    if (c.respawnTimer > 0 || c.x < viewLeft || c.x > viewRight) continue;
    drawTrapCrate(ctx, c.x, c.y, sim.elapsedTime, i * 7, boilFrame);
  }

  // 6. Active Traps (frustum culled)
  for (const t of sim.traps) {
    if (t.x < viewLeft || t.x > viewRight) continue;
    drawActiveTrap(ctx, t, sim.elapsedTime);
  }

  // 7. Stickman Racers (draw bots first, human player on top for legibility)
  const sortedDraw = [...sim.racers].sort((a, b) => Number(a.isHuman) - Number(b.isHuman));
  for (const r of sortedDraw) {
    if (r.eliminated && r.koTimer <= 0) continue;
    if (r.x < viewLeft - 80 || r.x > viewRight + 80) continue;
    drawStickman(ctx, r, sim.elapsedTime, Boolean(sim.track.isArena));
  }

  // 8. Smear Arcs (Flash animation combat slashes)
  for (const s of sim.smears) {
    const t = Math.max(0, s.life / s.maxLife);
    ctx.save();
    ctx.globalAlpha = t * 0.92;
    ctx.strokeStyle = s.color;
    ctx.lineWidth = s.thickness * t;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.radius, s.startAngle, s.endAngle, s.endAngle < s.startAngle);
    ctx.stroke();
    ctx.restore();
  }

  // 9. Pooled Ink / Spark / Shockwave Particles
  drawParticles(ctx, sim, viewLeft, viewRight);

  // 10. Comic Onomatopoeia Callouts (PAF!, BAM!, BOUM!, CRAC!)
  for (const c of sim.callouts) {
    const alpha = Math.min(1, (c.life / c.maxLife) * 1.4);
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rotation);
    const popScale = c.scale * (1 + (1 - c.life / c.maxLife) * 0.18);
    ctx.scale(popScale, popScale);
    ctx.globalAlpha = alpha;
    ctx.font = '800 22px "Bricolage Grotesque", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#FAF7F0';
    ctx.strokeText(c.text, 0, 0);
    ctx.fillStyle = c.color;
    ctx.fillText(c.text, 0, 0);
    ctx.restore();
  }

  ctx.restore();

  // 11. High-speed anime/Flash peripheral speed lines
  const primary = sim.getPrimaryRacer();
  const speed = Math.abs(primary.vx);
  if (speed > 460 && !sim.demoMode) {
    drawSpeedLines(ctx, width, height, Math.min(1, (speed - 460) / 340), sim.elapsedTime);
  }

  // 12. Signature Stickman Animation IMPACT FRAME (stark black/white flash on heavy hits!)
  if (sim.impactFlashTimer > 0) {
    drawImpactFrameOverlay(ctx, sim, width, height);
  }
}

function drawPaperBackground(
  ctx: CanvasRenderingContext2D,
  sim: GameSimulation,
  width: number,
  height: number,
  gridColor: string,
  theme: string,
): void {
  const spacing = 48;
  const offsetX = ((-sim.cameraX * 0.25) % spacing + spacing) % spacing;
  const offsetY = ((-sim.cameraY * 0.25) % spacing + spacing) % spacing;

  ctx.strokeStyle = gridColor;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = offsetX; x < width; x += spacing) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
  }
  for (let y = offsetY; y < height; y += spacing) {
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  ctx.stroke();

  // Animator cel pegbar perforations along top edge (subtle signature craft!)
  ctx.fillStyle = 'rgba(20, 20, 24, 0.08)';
  const pegCenter = width * 0.5;
  ctx.beginPath();
  ctx.arc(pegCenter, 14, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(pegCenter - 96, 10, 22, 8);
  ctx.fillRect(pegCenter + 74, 10, 22, 8);

  if (theme === 'notebook') {
    ctx.strokeStyle = 'rgba(225, 29, 72, 0.14)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 34);
    ctx.lineTo(width, 34);
    ctx.stroke();
  }
}

function drawWorldParallax(ctx: CanvasRenderingContext2D, sim: GameSimulation, viewWidth: number): void {
  const parallaxFactor = 0.35;
  const startX = Math.floor((sim.cameraX - viewWidth) / 360) * 360;
  const endX = sim.cameraX + viewWidth + 400;

  ctx.save();
  ctx.strokeStyle = 'rgba(20, 20, 24, 0.11)';
  ctx.fillStyle = 'rgba(20, 20, 24, 0.035)';
  ctx.lineWidth = 1.6;

  for (let wx = startX; wx < endX; wx += 360) {
    const px = wx + sim.cameraX * (1 - parallaxFactor) * 0.4;
    const h = 120 + (Math.abs(Math.sin(wx * 0.013)) * 180);
    const w = 110 + (Math.abs(Math.cos(wx * 0.019)) * 90);
    const baseY = 560;
    ctx.fillRect(px, baseY - h, w, h);
    ctx.strokeRect(px, baseY - h, w, h);
    ctx.beginPath();
    ctx.moveTo(px + 8, baseY - h + 18);
    ctx.lineTo(px + w - 8, baseY - h + 18);
    ctx.stroke();
  }
  ctx.restore();
}

function drawStartAndFinish(ctx: CanvasRenderingContext2D, sim: GameSimulation, boilFrame: number): void {
  // Start Gate
  const sx = sim.track.spawnX - 30;
  const sy = sim.track.spawnY + 60;
  ctx.save();
  ctx.strokeStyle = '#141418';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(sx, sy - 125);
  ctx.stroke();
  ctx.fillStyle = '#141418';
  ctx.fillRect(sx, sy - 125, 64, 24);
  ctx.fillStyle = '#FAF7F0';
  ctx.font = '800 11px "Bricolage Grotesque", sans-serif';
  ctx.fillText('DÉPART', sx + 10, sy - 109);

  // Checkered Finish Archway
  const fx = sim.track.length;
  const fy = 340;
  ctx.strokeStyle = '#141418';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(fx, fy);
  ctx.lineTo(fx, fy - 220);
  ctx.stroke();

  const sq = 12;
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 7; col++) {
      ctx.fillStyle = (row + col) % 2 === 0 ? '#141418' : '#FAF7F0';
      const wave = Math.sin(boilFrame * 0.8 + col * 0.7) * 2;
      ctx.fillRect(fx + col * sq, fy - 220 + row * sq + wave, sq, sq);
    }
  }
  ctx.strokeStyle = '#141418';
  ctx.lineWidth = 2;
  ctx.strokeRect(fx, fy - 220, sq * 7, sq * 3);

  // Vertical dashed ink finish ribbon
  ctx.setLineDash([7, 7]);
  ctx.strokeStyle = '#E11D48';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(fx, fy);
  ctx.lineTo(fx, fy - 180);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function drawPlatform(
  ctx: CanvasRenderingContext2D,
  p: Platform,
  seed: number,
  boilFrame: number,
  time: number,
): void {
  ctx.save();
  if (p.kind === 'solid' || p.kind === 'wall') {
    const fill = p.kind === 'wall' ? '#E4DFD3' : '#EAE5DA';
    drawSketchRect(ctx, p.x, p.y, p.w, p.h, seed, boilFrame, fill, '#141418');

    // Bold top ink ledge highlight & notebook cross-hatching
    ctx.strokeStyle = '#141418';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y + 1.5);
    ctx.lineTo(p.x + p.w, p.y + 1.5);
    ctx.stroke();

    // Hand-drawn diagonal graphite hatching inside blocks
    ctx.strokeStyle = 'rgba(20, 20, 24, 0.14)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    const step = 34;
    const maxHatchH = Math.min(p.h - 6, 44);
    for (let hx = p.x + 14; hx < p.x + p.w - 8; hx += step) {
      ctx.moveTo(hx, p.y + 8);
      ctx.lineTo(hx - 10, p.y + 8 + maxHatchH);
    }
    ctx.stroke();
  } else if (p.kind === 'oneway') {
    drawSketchRect(ctx, p.x, p.y, p.w, p.h, seed, boilFrame, '#FAF7F0', '#141418');
    // Dashed underside indicates jump-through
    ctx.strokeStyle = '#57534E';
    ctx.setLineDash([6, 5]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(p.x + 6, p.y + p.h + 4);
    ctx.lineTo(p.x + p.w - 6, p.y + p.h + 4);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (p.kind === 'boost') {
    drawSketchRect(ctx, p.x, p.y, p.w, p.h, seed, boilFrame, '#FEF08A', '#141418');
    // Animated chevrons pointing right
    ctx.strokeStyle = '#D97706';
    ctx.lineWidth = 2.6;
    const shift = (time * 80) % 24;
    for (let cx = p.x + 12 + shift; cx < p.x + p.w - 10; cx += 24) {
      ctx.beginPath();
      ctx.moveTo(cx - 5, p.y + 3);
      ctx.lineTo(cx + 3, p.y + p.h * 0.5);
      ctx.lineTo(cx - 5, p.y + p.h - 3);
      ctx.stroke();
    }
  } else if (p.kind === 'bounce') {
    // Coiled ink spring pad
    ctx.strokeStyle = '#141418';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(p.x + 12, p.y + p.h);
    ctx.lineTo(p.x + p.w - 12, p.y + p.h * 0.6);
    ctx.lineTo(p.x + 12, p.y + p.h * 0.3);
    ctx.lineTo(p.x + p.w - 12, p.y);
    ctx.stroke();
    drawSketchRect(ctx, p.x, p.y - 3, p.w, 10, seed, boilFrame, '#2563EB', '#141418');
  } else if (p.kind === 'hazard') {
    // Sketchbook sawtooth spikes (clear red ink danger telegraph)
    const teeth = Math.max(3, Math.floor(p.w / 14));
    const tw = p.w / teeth;
    ctx.fillStyle = '#E11D48';
    ctx.strokeStyle = '#141418';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y + p.h);
    for (let i = 0; i < teeth; i++) {
      ctx.lineTo(p.x + i * tw + tw * 0.5, p.y);
      ctx.lineTo(p.x + (i + 1) * tw, p.y + p.h);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawTrapCrate(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number,
  seed: number,
  boilFrame: number,
): void {
  const bob = Math.sin(time * 4.2 + seed) * 5;
  const size = 30;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.rotate(Math.sin(time * 2.5 + seed) * 0.08);
  drawSketchRect(ctx, -size / 2, -size / 2, size, size, seed, boilFrame, '#FDE68A', '#141418');
  ctx.fillStyle = '#141418';
  ctx.font = '800 18px "Bricolage Grotesque", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('?', 0, 1);
  ctx.restore();
}

function drawActiveTrap(ctx: CanvasRenderingContext2D, t: ActiveTrap, time: number): void {
  ctx.save();
  ctx.translate(t.x, t.y);

  if (t.kind === 'bomb') {
    const blink = Math.sin(time * (t.fuseTimer < 0.4 ? 36 : 16)) > 0;
    // Danger blast radius telegraph ring on ground
    ctx.strokeStyle = blink ? 'rgba(225, 29, 72, 0.55)' : 'rgba(225, 29, 72, 0.22)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.arc(0, -10, 44, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Bomb sphere
    ctx.fillStyle = blink ? '#E11D48' : '#141418';
    ctx.strokeStyle = '#141418';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, -12, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Fuse & spark
    ctx.strokeStyle = '#141418';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(4, -22);
    ctx.quadraticCurveTo(12, -30, 16, -24);
    ctx.stroke();
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.arc(16, -24, blink ? 5 : 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (t.kind === 'bear_trap') {
    const shut = t.triggered;
    ctx.fillStyle = '#B91C1C';
    ctx.strokeStyle = '#141418';
    ctx.lineWidth = 2.4;
    if (shut) {
      ctx.beginPath();
      ctx.moveTo(-12, 0);
      ctx.lineTo(-4, -15);
      ctx.lineTo(4, -15);
      ctx.lineTo(12, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillRect(-16, -5, 32, 6);
      ctx.strokeRect(-16, -5, 32, 6);
      // Jagged jaws
      ctx.beginPath();
      ctx.moveTo(-15, -5);
      ctx.lineTo(-10, -13);
      ctx.lineTo(-5, -5);
      ctx.lineTo(0, -11);
      ctx.lineTo(5, -5);
      ctx.lineTo(10, -13);
      ctx.lineTo(15, -5);
      ctx.stroke();
    }
  } else if (t.kind === 'spring') {
    const stretch = t.triggered ? 18 : 0;
    ctx.strokeStyle = '#141418';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-12, 0);
    ctx.lineTo(12, -6 - stretch * 0.4);
    ctx.lineTo(-12, -12 - stretch * 0.8);
    ctx.lineTo(12, -16 - stretch);
    ctx.stroke();
    ctx.fillStyle = '#2563EB';
    ctx.fillRect(-16, -22 - stretch, 32, 7);
    ctx.strokeRect(-16, -22 - stretch, 32, 7);
  } else if (t.kind === 'ink_slick') {
    ctx.fillStyle = '#141418';
    ctx.beginPath();
    ctx.ellipse(0, -2, 26, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FAF7F0';
    ctx.beginPath();
    ctx.ellipse(-8, -3, 7, 1.8, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (t.kind === 'shuriken') {
    // Fast spinning 4-blade ink shuriken with trailing streak
    const dir = Math.sign(t.vx || 1);
    ctx.strokeStyle = 'rgba(225, 29, 72, 0.45)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-dir * 26, 0);
    ctx.stroke();

    ctx.rotate(time * 28 * dir);
    ctx.fillStyle = '#141418';
    ctx.strokeStyle = '#E11D48';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let k = 0; k < 8; k++) {
      const rad = k % 2 === 0 ? 11 : 3.5;
      const a = (k * Math.PI) / 4;
      if (k === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FAF7F0';
    ctx.beginPath();
    ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawStickman(
  ctx: CanvasRenderingContext2D,
  r: RacerState,
  time: number,
  isArena: boolean,
): void {
  const appearance = STICKMAN_APPEARANCES[r.colorIndex];
  const blinkSkip = r.invulnTimer > 0 && Math.floor(time * 22) % 2 === 0;
  if (blinkSkip) return;

  // 1. Onion-skin afterimages (dash & combos)
  for (const img of r.afterimages) {
    ctx.save();
    ctx.globalAlpha = img.alpha * 0.45;
    ctx.translate(img.x, img.y);
    drawSimpleGhostStickman(ctx, img.facing, img.color, img.legPhase);
    ctx.restore();
  }

  // 2. Ground contact shadow
  if (r.onGround && r.koTimer <= 0) {
    ctx.fillStyle = 'rgba(20, 20, 24, 0.16)';
    ctx.beginPath();
    ctx.ellipse(r.x, r.y + 1, r.sliding ? 22 : 14, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3. Flowing Verlet scarf / headband behind the body
  drawScarf(ctx, r, appearance.scarfColor);

  // 4. Articulated IK Stickman Skeleton
  ctx.save();
  ctx.translate(r.x, r.y);
  if (r.spinAngle !== 0) {
    ctx.translate(0, -28);
    ctx.rotate(r.spinAngle);
    ctx.translate(0, 28);
  }
  ctx.scale(r.squashX, r.squashY);

  const inkColor = r.hitFlashTimer > 0 ? '#FFFFFF' : appearance.bodyColor;
  const f = r.facing;
  const speedRatio = Math.min(1, Math.abs(r.vx) / 420);

  // Compute torso lean & hip position based on action pose
  let hip: Vec2 = { x: 0, y: -25 };
  let shoulder: Vec2 = { x: f * (4 + speedRatio * 7), y: -44 };
  let headCenter: Vec2 = { x: shoulder.x + f * 2, y: shoulder.y - 10 };

  let footLTarget: Vec2 = { x: -7, y: 0 };
  let footRTarget: Vec2 = { x: 7, y: 0 };
  let handLTarget: Vec2 = { x: shoulder.x - f * 10, y: shoulder.y + 14 };
  let handRTarget: Vec2 = { x: shoulder.x + f * 12, y: shoulder.y + 12 };

  if (r.sliding) {
    hip = { x: -f * 4, y: -11 };
    shoulder = { x: -f * 16, y: -20 };
    headCenter = { x: shoulder.x - f * 5, y: shoulder.y - 8 };
    footRTarget = { x: f * 22, y: -3 };
    footLTarget = { x: f * 7, y: -1 };
    handLTarget = { x: -f * 20, y: -6 };
    handRTarget = { x: f * 4, y: -14 };
  } else if (r.dashTimer > 0) {
    hip = { x: -f * 6, y: -26 };
    shoulder = { x: f * 14, y: -40 };
    headCenter = { x: shoulder.x + f * 6, y: shoulder.y - 7 };
    footRTarget = { x: -f * 22, y: -14 };
    footLTarget = { x: f * 8, y: -10 };
    handLTarget = { x: -f * 18, y: -30 };
    handRTarget = { x: f * 24, y: -34 };
  } else if (r.stunTimer > 0 || r.koTimer > 0 || r.slipTimer > 0) {
    hip = { x: 0, y: -26 };
    shoulder = { x: -f * 10, y: -42 };
    headCenter = { x: shoulder.x - f * 4, y: shoulder.y - 10 };
    footLTarget = { x: f * 12, y: -8 };
    footRTarget = { x: -f * 10, y: -2 };
    handLTarget = { x: -f * 20, y: -52 };
    handRTarget = { x: f * 16, y: -50 };
  } else if (r.wallSlideDir !== 0) {
    const w = r.wallSlideDir;
    hip = { x: -w * 3, y: -26 };
    shoulder = { x: -w * 2, y: -44 };
    headCenter = { x: shoulder.x - w * 3, y: shoulder.y - 10 };
    footRTarget = { x: w * 10, y: -10 };
    footLTarget = { x: -w * 6, y: -3 };
    handRTarget = { x: w * 11, y: -52 };
    handLTarget = { x: -w * 12, y: -34 };
  } else if (!r.onGround) {
    // Dynamic parkour air tuck
    const rising = r.vy < 0;
    hip = { x: 0, y: -27 };
    shoulder = { x: f * 6, y: -45 };
    headCenter = { x: shoulder.x + f * 2, y: shoulder.y - 10 };
    footRTarget = rising ? { x: f * 11, y: -12 } : { x: f * 13, y: -4 };
    footLTarget = rising ? { x: -f * 12, y: -4 } : { x: -f * 10, y: -12 };
    handRTarget = rising ? { x: f * 16, y: -54 } : { x: f * 18, y: -38 };
    handLTarget = rising ? { x: -f * 14, y: -36 } : { x: -f * 16, y: -52 };
  } else if (Math.abs(r.vx) > 25) {
    // Forward-driving athletic stickman sprint cycle (facing-aware!)
    const phase = r.runCycle;
    const bounce = Math.abs(Math.sin(phase)) * 4.5;
    hip = { x: 0, y: -24 - bounce };
    shoulder = { x: f * (9 + speedRatio * 7), y: -41 - bounce };
    headCenter = { x: shoulder.x + f * 3.5, y: shoulder.y - 9.5 };

    const strideX = 16 + speedRatio * 6;
    const liftY = 13;
    footRTarget = {
      x: f * Math.cos(phase) * strideX,
      y: Math.min(0, Math.sin(phase) * liftY),
    };
    footLTarget = {
      x: f * Math.cos(phase + Math.PI) * strideX,
      y: Math.min(0, Math.sin(phase + Math.PI) * liftY),
    };
    handRTarget = {
      x: shoulder.x + f * Math.cos(phase + Math.PI) * 15,
      y: shoulder.y + 8 + Math.sin(phase + Math.PI) * 7,
    };
    handLTarget = {
      x: shoulder.x + f * Math.cos(phase) * 15,
      y: shoulder.y + 8 + Math.sin(phase) * 7,
    };
  } else {
    // Martial arts breathing idle stance
    const breath = Math.sin(time * 5.2 + r.colorIndex) * 1.8;
    hip = { x: 0, y: -25 + breath * 0.4 };
    shoulder = { x: f * 3, y: -44 + breath };
    headCenter = { x: shoulder.x + f * 1.5, y: shoulder.y - 10 };
    footLTarget = { x: -f * 9, y: 0 };
    footRTarget = { x: f * 10, y: 0 };
    handRTarget = { x: shoulder.x + f * 15, y: shoulder.y + 4 + breath };
    handLTarget = { x: shoulder.x - f * 7, y: shoulder.y + 9 + breath };
  }

  // Override limbs for expressive martial-arts attack poses!
  if (r.attackKind) {
    const prog = 1 - r.attackTimer / Math.max(0.01, r.attackDuration);
    const snap = Math.sin(Math.min(1, prog * 1.4) * Math.PI);
    if (r.attackKind === 'jab' || r.attackKind === 'cross') {
      shoulder.x += f * 6 * snap;
      handRTarget = { x: shoulder.x + f * (14 + 24 * snap), y: shoulder.y + 1 };
      handLTarget = { x: shoulder.x - f * 12, y: shoulder.y + 8 };
    } else if (r.attackKind === 'uppercut') {
      shoulder.y -= 5 * snap;
      handRTarget = { x: shoulder.x + f * 14, y: shoulder.y - 26 * snap };
      handLTarget = { x: shoulder.x - f * 10, y: shoulder.y + 12 };
    } else if (r.attackKind === 'spin_kick') {
      shoulder.x -= f * 9 * snap;
      footRTarget = { x: f * (12 + 28 * snap), y: -32 - 6 * snap };
      footLTarget = { x: -f * 4, y: 0 };
      handRTarget = { x: shoulder.x - f * 14, y: shoulder.y + 4 };
    } else if (r.attackKind === 'flying_kick') {
      shoulder = { x: -f * 10, y: -38 };
      headCenter = { x: shoulder.x - f * 4, y: shoulder.y - 9 };
      footRTarget = { x: f * 30, y: -22 };
      footLTarget = { x: -f * 8, y: -14 };
      handRTarget = { x: -f * 20, y: -30 };
      handLTarget = { x: f * 8, y: -42 };
    } else if (r.attackKind === 'slide_kick') {
      footRTarget = { x: f * 30, y: -7 };
    }
  }

  // Solve 2-bone IK: knees bend FORWARD (-f in Canvas +Y-down), elbows bend BACKWARD (+f)
  const kneeBend = (-f) as 1 | -1;
  const elbowBend = f as 1 | -1;
  const legR = solveTwoBoneIK(hip, footRTarget, 14, 14, kneeBend);
  const legL = solveTwoBoneIK(hip, footLTarget, 14, 14, kneeBend);
  const armR = solveTwoBoneIK(shoulder, handRTarget, 12, 12, elbowBend);
  const armL = solveTwoBoneIK(shoulder, handLTarget, 12, 12, elbowBend);

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = inkColor;

  // Back limbs slightly thinner for crisp 2D animation depth
  ctx.lineWidth = 4.0;
  drawLimb(ctx, hip, legL.mid, legL.end);
  drawLimb(ctx, shoulder, armL.mid, armL.end);

  // Spine / Torso
  ctx.lineWidth = 4.8;
  ctx.beginPath();
  ctx.moveTo(hip.x, hip.y);
  ctx.lineTo(shoulder.x, shoulder.y);
  ctx.stroke();

  // Front limbs
  ctx.lineWidth = 4.4;
  drawLimb(ctx, hip, legR.mid, legR.end);
  drawLimb(ctx, shoulder, armR.mid, armR.end);

  // Head (classic iconic stickman circle: solid or hollow Animator vs Animation style!)
  ctx.beginPath();
  ctx.arc(headCenter.x, headCenter.y, 9.2, 0, Math.PI * 2);
  if (appearance.headStyle === 'solid' || r.hitFlashTimer > 0) {
    ctx.fillStyle = inkColor;
    ctx.fill();
  } else {
    ctx.fillStyle = '#FAF7F0';
    ctx.fill();
    ctx.lineWidth = 3.8;
    ctx.strokeStyle = inkColor;
    ctx.stroke();
  }

  // Headband strip accent across forehead
  ctx.strokeStyle = appearance.scarfColor;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(headCenter.x - 8, headCenter.y - 2.5);
  ctx.lineTo(headCenter.x + 8, headCenter.y - 2.5);
  ctx.stroke();

  ctx.restore();

  // 5. Rooted bear-trap indicator around feet
  if (r.rootTimer > 0) {
    ctx.save();
    ctx.strokeStyle = '#B91C1C';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(r.x - 13, r.y);
    ctx.lineTo(r.x - 5, r.y - 12);
    ctx.lineTo(r.x + 5, r.y - 12);
    ctx.lineTo(r.x + 13, r.y);
    ctx.stroke();
    ctx.restore();
  }

  // 6. Clean floating player tag (compact, non-pill) & dash cooldown arc for humans
  if (r.koTimer <= 0) {
    ctx.save();
    ctx.font = r.isHuman ? '700 12px "Plus Jakarta Sans", sans-serif' : '600 11px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#FAF7F0';
    const tagY = r.y - 70;
    ctx.strokeText(r.name, r.x, tagY);
    ctx.fillStyle = appearance.accentColor;
    ctx.fillText(r.name, r.x, tagY);

    // Subtle downward pointer caret on primary human stickman for instant gaze tracking
    if (r.isHuman && r.controlSlot === 0) {
      ctx.fillStyle = appearance.accentColor;
      ctx.beginPath();
      ctx.moveTo(r.x, tagY - 12);
      ctx.lineTo(r.x - 5, tagY - 19);
      ctx.lineTo(r.x + 5, tagY - 19);
      ctx.closePath();
      ctx.fill();
    }

    // Arena Stick Fight overhead HP bar & stock pips
    if (isArena) {
      const hpRatio = Math.max(0, r.hp / Math.max(1, r.maxHp));
      const barW = 34;
      const barY = tagY + 4;
      ctx.fillStyle = '#FAF7F0';
      ctx.fillRect(r.x - barW / 2 - 1, barY - 1, barW + 2, 6);
      ctx.fillStyle = hpRatio > 0.35 ? appearance.accentColor : '#DC2626';
      ctx.fillRect(r.x - barW / 2, barY, barW * hpRatio, 4);
      ctx.strokeStyle = '#141418';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(r.x - barW / 2 - 1, barY - 1, barW + 2, 6);

      // Stock dots
      for (let s = 0; s < 3; s++) {
        ctx.beginPath();
        ctx.arc(r.x - 8 + s * 8, barY + 10, 2.3, 0, Math.PI * 2);
        ctx.fillStyle = s < r.stocks ? appearance.accentColor : 'rgba(20,20,24,0.18)';
        ctx.fill();
      }
    } else if (r.isHuman && r.dashCooldown > 0) {
      // Subtle gaze-routed dash recharge bar directly under player tag
      const ratio = 1 - r.dashCooldown / 1.55;
      ctx.fillStyle = 'rgba(20, 20, 24, 0.22)';
      ctx.fillRect(r.x - 14, tagY + 5, 28, 3);
      ctx.fillStyle = appearance.accentColor;
      ctx.fillRect(r.x - 14, tagY + 5, 28 * ratio, 3);
    }
    ctx.restore();
  }
}

function drawLimb(ctx: CanvasRenderingContext2D, a: Vec2, b: Vec2, c: Vec2): void {
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.lineTo(c.x, c.y);
  ctx.stroke();
}

function drawScarf(ctx: CanvasRenderingContext2D, r: RacerState, color: string): void {
  if (r.scarf.length < 2) return;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 0; i < r.scarf.length - 1; i++) {
    ctx.lineWidth = Math.max(1.5, 4.4 - i * 0.55);
    ctx.beginPath();
    ctx.moveTo(r.scarf[i].x, r.scarf[i].y);
    ctx.lineTo(r.scarf[i + 1].x, r.scarf[i + 1].y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSimpleGhostStickman(
  ctx: CanvasRenderingContext2D,
  facing: 1 | -1,
  color: string,
  phase: number,
): void {
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -24);
  ctx.lineTo(facing * 9, -42);
  ctx.moveTo(0, -24);
  ctx.lineTo(Math.cos(phase) * 14, 0);
  ctx.moveTo(0, -24);
  ctx.lineTo(-Math.cos(phase) * 14, 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(facing * 11, -51, 8, 0, Math.PI * 2);
  ctx.fill();
}

function drawParticles(
  ctx: CanvasRenderingContext2D,
  sim: GameSimulation,
  viewLeft: number,
  viewRight: number,
): void {
  for (let i = 0; i < sim.particles.items.length; i++) {
    const p = sim.particles.items[i];
    if (!p.active || p.x < viewLeft || p.x > viewRight) continue;
    const t = Math.max(0, p.life / p.maxLife);
    ctx.save();
    ctx.globalAlpha = t;
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rotation);

    if (p.kind === 'dust') {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 1.6;
      ctx.fillStyle = 'rgba(250, 247, 240, 0.7)';
      ctx.beginPath();
      ctx.arc(0, 0, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (p.kind === 'ring') {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 3.5 * t;
      ctx.beginPath();
      ctx.arc(0, 0, p.size, 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.kind === 'star') {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      for (let k = 0; k < 8; k++) {
        const rad = k % 2 === 0 ? p.size * 1.4 : p.size * 0.45;
        const a = (k * Math.PI) / 4;
        if (k === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
    } else if (p.kind === 'ink') {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size * 1.2, p.size * 0.75, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Sharp Flash spark line
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-p.size * 1.4, 0);
      ctx.lineTo(p.size * 1.4, 0);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawSpeedLines(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  intensity: number,
  time: number,
): void {
  ctx.save();
  ctx.strokeStyle = `rgba(20, 20, 24, ${0.14 * intensity})`;
  ctx.lineWidth = 2;
  const count = 14;
  for (let i = 0; i < count; i++) {
    const y = ((i * 97 + time * 420) % height);
    const len = 60 + ((i * 43) % 110);
    const leftSide = i % 2 === 0;
    const x = leftSide ? 0 : width - len;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawImpactFrameOverlay(
  ctx: CanvasRenderingContext2D,
  sim: GameSimulation,
  width: number,
  height: number,
): void {
  // Classic 2-frame black & white anime/stickman impact burst!
  const screenX = width * 0.5 + (sim.impactFocusX - sim.cameraX) * sim.cameraZoom;
  const screenY = height * 0.54 + (sim.impactFocusY - sim.cameraY) * sim.cameraZoom;
  const invertPhase = sim.impactFlashTimer > 0.028;

  ctx.save();
  ctx.fillStyle = invertPhase ? 'rgba(20, 20, 24, 0.24)' : 'rgba(255, 255, 255, 0.34)';
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = invertPhase ? '#FAF7F0' : '#141418';
  ctx.lineWidth = 3;
  const rays = 16;
  for (let i = 0; i < rays; i++) {
    const a = (Math.PI * 2 * i) / rays + (invertPhase ? 0.1 : 0);
    const r0 = 38 + (i % 3) * 14;
    const r1 = Math.max(width, height) * 0.75;
    ctx.beginPath();
    ctx.moveTo(screenX + Math.cos(a) * r0, screenY + Math.sin(a) * r0);
    ctx.lineTo(screenX + Math.cos(a) * r1, screenY + Math.sin(a) * r1);
    ctx.stroke();
  }
  ctx.restore();
}
