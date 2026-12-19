import { EMOTE_BUBBLES, STICKMAN_APPEARANCES, WEAPON_META } from './constants';
import type { GameSimulation } from './simulation';
import type {
  ActiveTrap,
  ExplosiveBarrel,
  GrapplePoint,
  HumanCannon,
  JetpackPickup,
  Platform,
  RacerState,
  RagdollBody,
  WeaponPickup,
  WeaponProjectile,
  WeaponSkinId,
  WorldProp,
  Zipline,
} from './types';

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

  // 1. Dynamic World Theme backdrop (classic / neon_night / storm / burnt_notebook)
  const wTheme = sim.worldTheme ?? 'classic';
  const bgColor =
    wTheme === 'neon_night'
      ? '#0F172A'
      : wTheme === 'storm'
        ? '#CBD5E1'
        : wTheme === 'burnt_notebook'
          ? '#E7D3B7'
          : theme === 'blueprint'
            ? '#EDF3F8'
            : theme === 'studio'
              ? '#F3EFE6'
              : '#F6F2E8';
  const gridColor =
    wTheme === 'neon_night'
      ? 'rgba(56, 189, 248, 0.14)'
      : wTheme === 'storm'
        ? 'rgba(51, 65, 85, 0.12)'
        : wTheme === 'burnt_notebook'
          ? 'rgba(124, 45, 18, 0.13)'
          : theme === 'blueprint'
            ? 'rgba(37, 99, 235, 0.09)'
            : theme === 'studio'
              ? 'rgba(20, 20, 24, 0.065)'
              : 'rgba(120, 113, 108, 0.11)';

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, width, height);

  // Parallax animation grid & notebook margin lines
  drawPaperBackground(ctx, sim, width, height, gridColor, theme, wTheme);

  // Camera shake from trauma * trauma
  const shakeMag = sim.trauma * sim.trauma * 18;
  const shakeX = (Math.random() - 0.5) * 2 * shakeMag;
  const shakeY = (Math.random() - 0.5) * 2 * shakeMag;

  // Responsive zoom for both narrow portrait and short mobile landscape screens (e.g. 844x390)
  const isArenaLike =
    sim.matchType === 'arena' ||
    sim.matchType === 'survival' ||
    sim.matchType === 'training' ||
    sim.matchType === 'raid' ||
    Boolean(sim.track.isArena);
  const responsiveScale = isArenaLike
    ? Math.min(1, Math.max(0.42, Math.min(width / 1180, height / 620)))
    : Math.min(1, Math.max(0.5, Math.min(width / 920, height / 580)));
  const effectiveZoom = sim.cameraZoom * responsiveScale;

  const halfWorldW = (width * 0.5) / effectiveZoom + 220;
  const viewLeft = sim.cameraX - halfWorldW;
  const viewRight = sim.cameraX + halfWorldW;

  ctx.save();
  ctx.translate(width * 0.5 + shakeX, height * 0.52 + shakeY);
  ctx.scale(effectiveZoom, effectiveZoom);
  ctx.translate(-sim.cameraX, -sim.cameraY);

  // 2. Parallax sketched skyline silhouettes in world space
  drawWorldParallax(ctx, sim, width);

  // 2b. Rich hand-drawn world props (tunnels, trees, cranes, gears, arches, signs, lamps)
  drawWorldProps(ctx, sim, viewLeft, viewRight, sim.elapsedTime, boilFrame);

  // 3. Start & Finish banners (race mode only) or Arena KO pit line
  if (!isArenaLike) {
    drawStartAndFinish(ctx, sim, boilFrame);
  } else {
    ctx.save();
    ctx.setLineDash([10, 10]);
    ctx.strokeStyle = 'rgba(225, 29, 72, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-220, sim.track.deathY - 35);
    ctx.lineTo(1480, sim.track.deathY - 35);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // 4. Platforms, bounce pads, boost strips, hazards, destructibles (frustum culled)
  for (let i = 0; i < sim.track.platforms.length; i++) {
    const p = sim.track.platforms[i];
    if (p.x + p.w < viewLeft || p.x > viewRight) continue;
    drawPlatform(ctx, p, i * 13, boilFrame, sim.elapsedTime, wTheme);
  }

  // 4a. Overhead Ziplines & Human Cannons
  drawZiplines(ctx, sim, viewLeft, viewRight, sim.elapsedTime);
  drawHumanCannons(ctx, sim, viewLeft, viewRight, sim.elapsedTime);

  // 4b. Interactive Grapple Rings (overhead blue rings with lock-on line when player is in range)
  drawGrapplePoints(ctx, sim, viewLeft, viewRight, sim.elapsedTime);

  // 4c. Jetpack Pickups (bobbing red/amber twin-thruster packs)
  drawJetpackPickups(ctx, sim, viewLeft, viewRight, sim.elapsedTime);

  // 5. Trap Crates ("?" sketchbook boxes, frustum culled)
  for (let i = 0; i < sim.track.crates.length; i++) {
    const c = sim.track.crates[i];
    if (c.respawnTimer > 0 || c.x < viewLeft || c.x > viewRight) continue;
    drawTrapCrate(ctx, c.x, c.y, sim.elapsedTime, i * 7, boilFrame);
  }

  // 5b. Explosive TNT Barrels (frustum culled)
  for (const barrel of sim.barrels) {
    if (barrel.exploded || barrel.x < viewLeft || barrel.x > viewRight) continue;
    drawExplosiveBarrel(ctx, barrel, sim.elapsedTime, boilFrame);
  }

  // 5c. Dropped / Parachuting Stick Fight Weapons (frustum culled)
  for (const wp of sim.weaponPickups) {
    if (wp.x < viewLeft || wp.x > viewRight) continue;
    drawWeaponPickup(ctx, wp, sim.elapsedTime);
  }

  // 6. Active Traps (frustum culled)
  for (const t of sim.traps) {
    if (t.x < viewLeft || t.x > viewRight) continue;
    drawActiveTrap(ctx, t, sim.elapsedTime);
  }

  // 6b. Weapon Projectiles (Cannonballs & Grapple Hook Lines)
  for (const proj of sim.weaponProjectiles) {
    drawWeaponProjectile(ctx, proj, sim.elapsedTime);
  }

  // 6c. Active Pendulum Grapple Rope (taut Spider-Man/Stickman Hook swing cord!)
  for (const r of sim.racers) {
    if ((r.grappleActive || r.grappleLineTimer > 0) && !r.eliminated) {
      const alpha = r.grappleActive ? 1 : Math.min(1, r.grappleLineTimer / 0.18);
      const ax = r.grappleActive ? r.grappleAnchorX : r.grappleLineX;
      const ay = r.grappleActive ? r.grappleAnchorY : r.grappleLineY;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = '#141418';
      ctx.lineWidth = r.grappleActive ? 5.2 : 4.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(r.x + r.facing * 8, r.y - 38);
      ctx.lineTo(ax, ay);
      ctx.stroke();
      ctx.strokeStyle = r.grappleActive ? '#0EA5E9' : '#38BDF8';
      ctx.lineWidth = r.grappleActive ? 2.8 : 2.2;
      ctx.beginPath();
      ctx.moveTo(r.x + r.facing * 8, r.y - 38);
      ctx.lineTo(ax, ay);
      ctx.stroke();
      if (r.grappleActive) {
        ctx.fillStyle = '#E11D48';
        ctx.strokeStyle = '#141418';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(ax, ay, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // 7a. Ghost replay runner of personal best run (Race & Vector modes)
  if (sim.currentGhostFrame && !sim.demoMode) {
    const gf = sim.currentGhostFrame;
    ctx.save();
    ctx.globalAlpha = 0.42;
    ctx.translate(gf.x, gf.y);
    drawSimpleGhostStickman(ctx, gf.facing, '#06B6D4', gf.x * 0.045, gf.sliding ? 'slide' : gf.onGround ? 'run' : 'air');
    ctx.globalAlpha = 0.72;
    ctx.font = '800 10px "Bricolage Grotesque", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#0891B2';
    ctx.fillText('FANTÔME', 0, -68);
    ctx.restore();
  }

  // 7. Stickman Racers (draw bots first, human player on top for legibility)
  const sortedDraw = [...sim.racers].sort((a, b) => Number(a.isHuman) - Number(b.isHuman));
  for (const r of sortedDraw) {
    if (r.eliminated && r.koTimer <= 0) continue;
    if (r.x < viewLeft - 80 || r.x > viewRight + 80) continue;
    if (wTheme === 'neon_night') {
      ctx.save();
      const grad = ctx.createRadialGradient(r.x, r.y - 28, 4, r.x, r.y - 28, 40);
      grad.addColorStop(0, r.isChaser ? 'rgba(239, 68, 68, 0.36)' : 'rgba(56, 189, 248, 0.30)');
      grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(r.x, r.y - 28, 40, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    drawStickman(ctx, r, sim.elapsedTime, isArenaLike);
  }

  // 7b. Verlet K.O. Ragdoll bodies tumbling across platforms!
  drawRagdolls(ctx, sim, viewLeft, viewRight);

  // 8. Smear Arcs (Flash animation combat slashes)
  for (const s of sim.smears) {
    const t = Math.max(0, s.life / s.maxLife);
    ctx.save();
    ctx.globalAlpha = t * 0.9;
    ctx.strokeStyle = s.color;
    ctx.lineWidth = s.thickness * t;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.radius, s.startAngle, s.endAngle, s.endAngle < s.startAngle);
    ctx.stroke();
    ctx.restore();
  }

  // 8b. Crisp World-Space Punch Impact Starbursts & Shockwaves (punchy & 100% readable!)
  drawImpactBursts(ctx, sim, viewLeft, viewRight);

  // 8c. Unlockable K.O. Finisher Bursts (ink rings, lightning star, confetti, comic BOOM, portal)
  drawKoFinisherBursts(ctx, sim);

  // 8d. Dynamic Lightning Weather warning columns & thunderbolts
  drawLightningStrikes(ctx, sim);

  // 9. Pooled Ink / Spark / Shockwave Particles
  drawParticles(ctx, sim, viewLeft, viewRight);

  // 10. Comic Onomatopoeia Callouts (PAF!, BAM!, BOUM!, CRAC!, ESQUIVE!)
  for (const c of sim.callouts) {
    const alpha = Math.min(1, (c.life / c.maxLife) * 1.45);
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rotation);
    const popScale = c.scale * (1 + (1 - c.life / c.maxLife) * 0.14);
    ctx.scale(popScale, popScale);
    ctx.globalAlpha = alpha;
    ctx.font = '800 20px "Bricolage Grotesque", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 5.5;
    ctx.strokeStyle = '#FAF7F0';
    ctx.strokeText(c.text, 0, 0);
    ctx.fillStyle = c.color;
    ctx.fillText(c.text, 0, 0);
    ctx.restore();
  }

  ctx.restore();

  // 11. High-speed anime/Flash peripheral speed lines (also boosted during Arena K.O. zoom!)
  const primary = sim.getPrimaryRacer();
  const speed = Math.abs(primary.vx);
  if (sim.koZoomTimer > 0 && !sim.demoMode) {
    drawSpeedLines(ctx, width, height, Math.min(1, sim.koZoomTimer * 1.6), sim.elapsedTime);
  } else if (speed > 460 && !sim.demoMode) {
    drawSpeedLines(ctx, width, height, Math.min(1, (speed - 460) / 340), sim.elapsedTime);
  }

  // 11b. Screen-space off-screen rival / Boss & POI edge arrows
  if (!sim.demoMode) {
    drawOffscreenIndicators(ctx, sim, width, height, effectiveZoom);
  }

  // 12. Readable Peripheral Impact Accent (outer border anime speed-burst without hiding fighters!)
  if (sim.impactFlashTimer > 0) {
    drawImpactFrameOverlay(ctx, sim, width, height);
  }

  // 13. Dynamic World Theme foreground weather & atmosphere overlay
  if (wTheme === 'storm') {
    ctx.save();
    ctx.strokeStyle = 'rgba(51, 65, 85, 0.24)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    const rainCount = 46;
    for (let i = 0; i < rainCount; i++) {
      const rx = ((i * 197 + sim.elapsedTime * 360) % (width + 120)) - 60;
      const ry = ((i * 131 + sim.elapsedTime * 920) % (height + 80)) - 40;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 10, ry + 26);
    }
    ctx.stroke();
    // Rare subtle lightning brighten
    if (Math.sin(sim.elapsedTime * 0.9) > 0.985) {
      ctx.fillStyle = 'rgba(241, 245, 249, 0.22)';
      ctx.fillRect(0, 0, width, height);
    }
    ctx.restore();
  } else if (wTheme === 'burnt_notebook') {
    ctx.save();
    const grad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.5,
      Math.min(width, height) * 0.3,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.72,
    );
    grad.addColorStop(0, 'rgba(124, 45, 18, 0)');
    grad.addColorStop(1, 'rgba(67, 20, 7, 0.34)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    // Drifting glowing embers
    ctx.fillStyle = 'rgba(234, 88, 12, 0.65)';
    for (let i = 0; i < 16; i++) {
      const ex = (i * 223 + Math.sin(sim.elapsedTime * 1.4 + i) * 35) % width;
      const ey = height - (((i * 97 + sim.elapsedTime * (34 + (i % 4) * 14)) % (height + 40)) - 20);
      ctx.beginPath();
      ctx.arc(ex, ey, 2 + (i % 2), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else if (wTheme === 'neon_night') {
    ctx.save();
    const grad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.45,
      Math.min(width, height) * 0.28,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.75,
    );
    grad.addColorStop(0, 'rgba(56, 189, 248, 0.04)');
    grad.addColorStop(1, 'rgba(15, 23, 42, 0.45)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  // 14. Gameplay Weather Visuals (Wind streaks / Ice shimmer)
  if (sim.weather === 'wind') {
    ctx.save();
    const windDir = sim.windForce >= 0 ? 1 : -1;
    const speedMag = Math.max(220, Math.abs(sim.windForce) * 3.2);
    ctx.strokeStyle = wTheme === 'neon_night' ? 'rgba(148, 163, 184, 0.34)' : 'rgba(51, 65, 85, 0.25)';
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < 20; i++) {
      const wx = ((((i * 193 + sim.elapsedTime * speedMag * windDir) % (width + 140)) + width + 140) % (width + 140)) - 70;
      const wy = (i * 67 + Math.sin(sim.elapsedTime * 3 + i) * 14) % height;
      ctx.moveTo(wx, wy);
      ctx.lineTo(wx + windDir * (34 + (i % 3) * 14), wy + Math.sin(sim.elapsedTime * 5 + i) * 3);
    }
    ctx.stroke();
    ctx.restore();
  } else if (sim.weather === 'ice') {
    ctx.save();
    ctx.fillStyle = 'rgba(186, 230, 253, 0.72)';
    for (let i = 0; i < 28; i++) {
      const sx = (i * 179 + Math.sin(sim.elapsedTime * 1.2 + i) * 28 + width) % width;
      const sy = (i * 107 + sim.elapsedTime * (42 + (i % 4) * 12)) % height;
      ctx.beginPath();
      ctx.arc(sx, sy, 1.8 + (i % 2) * 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawPaperBackground(
  ctx: CanvasRenderingContext2D,
  sim: GameSimulation,
  width: number,
  height: number,
  gridColor: string,
  theme: string,
  wTheme: string = 'classic',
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
  ctx.fillStyle = wTheme === 'neon_night' ? 'rgba(56, 189, 248, 0.22)' : 'rgba(20, 20, 24, 0.08)';
  const pegCenter = width * 0.5;
  ctx.beginPath();
  ctx.arc(pegCenter, 14, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(pegCenter - 96, 10, 22, 8);
  ctx.fillRect(pegCenter + 74, 10, 22, 8);

  if (theme === 'notebook' && wTheme !== 'neon_night') {
    ctx.strokeStyle = 'rgba(225, 29, 72, 0.14)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 34);
    ctx.lineTo(width, 34);
    ctx.stroke();
  }
}

function drawWorldParallax(ctx: CanvasRenderingContext2D, sim: GameSimulation, viewWidth: number): void {
  const wTheme = sim.worldTheme ?? 'classic';
  const parallaxFactor = 0.35;
  const startX = Math.floor((sim.cameraX - viewWidth) / 360) * 360;
  const endX = sim.cameraX + viewWidth + 400;

  const isNeon = wTheme === 'neon_night';
  const isStorm = wTheme === 'storm';
  const isBurnt = wTheme === 'burnt_notebook';

  ctx.save();
  ctx.strokeStyle = isNeon
    ? 'rgba(56, 189, 248, 0.25)'
    : isBurnt
      ? 'rgba(124, 45, 18, 0.2)'
      : isStorm
        ? 'rgba(30, 41, 59, 0.2)'
        : 'rgba(20, 20, 24, 0.11)';
  ctx.fillStyle = isNeon
    ? 'rgba(30, 41, 59, 0.45)'
    : isBurnt
      ? 'rgba(124, 45, 18, 0.06)'
      : isStorm
        ? 'rgba(51, 65, 85, 0.08)'
        : 'rgba(20, 20, 24, 0.035)';
  ctx.lineWidth = 1.6;

  // Distant sketched mountain peaks / torn ridges for richer vertical scale
  const mtStart = Math.floor((sim.cameraX - viewWidth - 400) / 520) * 520;
  const mtEnd = sim.cameraX + viewWidth + 600;
  ctx.save();
  ctx.strokeStyle = isNeon
    ? 'rgba(168, 85, 247, 0.24)'
    : isBurnt
      ? 'rgba(154, 52, 18, 0.18)'
      : 'rgba(20, 20, 24, 0.09)';
  ctx.fillStyle = isNeon
    ? 'rgba(15, 23, 42, 0.55)'
    : isStorm
      ? 'rgba(71, 85, 105, 0.1)'
      : 'rgba(20, 20, 24, 0.025)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(mtStart, 720);
  for (let mx = mtStart; mx <= mtEnd; mx += 260) {
    const peakH = 220 + Math.abs(Math.sin(mx * 0.0041)) * 290;
    const peakX = mx + sim.cameraX * 0.14;
    ctx.lineTo(peakX, 560 - peakH);
    ctx.lineTo(peakX + 130, 560 - peakH * 0.48);
  }
  ctx.lineTo(mtEnd + 260, 720);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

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

    // Theme-specific architectural details!
    if (isNeon) {
      // Glowing cyber skyscraper windows + blinking rooftop antenna
      ctx.save();
      ctx.fillStyle = (Math.floor(wx / 360) % 2 === 0) ? 'rgba(56, 189, 248, 0.35)' : 'rgba(244, 63, 94, 0.32)';
      for (let wy = baseY - h + 28; wy < baseY - 24; wy += 22) {
        for (let bx = px + 14; bx < px + w - 18; bx += 22) {
          if ((bx + wy) % 3 !== 0) ctx.fillRect(bx, wy, 10, 7);
        }
      }
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.beginPath();
      ctx.moveTo(px + w * 0.5, baseY - h);
      ctx.lineTo(px + w * 0.5, baseY - h - 28);
      ctx.stroke();
      ctx.fillStyle = Math.sin(sim.elapsedTime * 5 + wx) > 0 ? '#F43F5E' : '#38BDF8';
      ctx.beginPath();
      ctx.arc(px + w * 0.5, baseY - h - 28, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (isBurnt) {
      // Scorched ink cross-hatching on burnt notebook silhouettes
      ctx.save();
      ctx.strokeStyle = 'rgba(234, 88, 12, 0.24)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(px, baseY - h);
      ctx.lineTo(px + w, baseY - h + 32);
      ctx.stroke();
      ctx.restore();
    }

    // Living notebook doodles floating in parallax: sketched comic cloud & rotating star/gear!
    const cloudX = px + 40 + Math.sin(sim.elapsedTime * 0.55 + wx * 0.01) * 26;
    const cloudY = 92 + Math.abs(Math.sin(wx * 0.027)) * 75;
    ctx.save();
    ctx.strokeStyle = 'rgba(20, 20, 24, 0.13)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cloudX, cloudY, 15, Math.PI * 0.85, Math.PI * 1.95);
    ctx.arc(cloudX + 18, cloudY - 4, 18, Math.PI * 1.05, Math.PI * 1.98);
    ctx.arc(cloudX + 36, cloudY + 1, 13, Math.PI * 1.1, Math.PI * 0.15);
    ctx.lineTo(cloudX - 12, cloudY + 8);
    ctx.stroke();

    // Slowly spinning sketched 4-point star / animation doodle
    const starX = px + w + 55;
    const starY = 148 + Math.sin(sim.elapsedTime * 1.4 + wx * 0.02) * 14;
    ctx.translate(starX, starY);
    ctx.rotate(sim.elapsedTime * 0.45 + wx * 0.01);
    ctx.beginPath();
    for (let s = 0; s < 8; s++) {
      const a = (s * Math.PI) / 4;
      const rad = s % 2 === 0 ? 11 : 4.5;
      if (s === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }

  // Gliding hand-drawn paper airplane drifting gracefully across the notebook sky
  const planeSpan = 1600;
  const planeProgress = ((sim.elapsedTime * 65) % planeSpan) / planeSpan;
  const planeX = sim.cameraX - 750 + planeProgress * planeSpan;
  const planeY = 108 + Math.sin(sim.elapsedTime * 2.2) * 18;
  ctx.save();
  ctx.translate(planeX, planeY);
  ctx.rotate(Math.cos(sim.elapsedTime * 2.2) * 0.12);
  ctx.strokeStyle = 'rgba(20, 20, 24, 0.22)';
  ctx.fillStyle = 'rgba(250, 247, 240, 0.7)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-14, -9);
  ctx.lineTo(-8, 0);
  ctx.lineTo(-14, 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-8, 0);
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

function drawExplosiveBarrel(
  ctx: CanvasRenderingContext2D,
  barrel: ExplosiveBarrel,
  time: number,
  boilFrame: number,
): void {
  const bx = barrel.x;
  const by = barrel.y;
  const jitter = boilOffset(bx * 0.1, boilFrame, 0.7);
  ctx.save();
  ctx.translate(bx, by);

  // Subtle ground shadow
  ctx.fillStyle = 'rgba(20, 20, 24, 0.15)';
  ctx.beginPath();
  ctx.ellipse(0, 1, 16, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Barrel cylinder body (red TNT sketch style)
  ctx.fillStyle = barrel.hitFlash > 0 ? '#FFFFFF' : '#DC2626';
  ctx.strokeStyle = '#141418';
  ctx.lineWidth = 2.6;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.roundRect(-14 + jitter * 0.4, -38, 28, 38, 4);
  ctx.fill();
  ctx.stroke();

  // Metallic sketch bands
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(-14, -31, 28, 5);
  ctx.fillRect(-14, -10, 28, 5);
  ctx.strokeRect(-14, -31, 28, 5);
  ctx.strokeRect(-14, -10, 28, 5);

  // Bold TNT label
  ctx.fillStyle = '#FAF7F0';
  ctx.font = '800 10px "Bricolage Grotesque", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TNT', 0, -18);

  // Flickering top spark fuse
  const spark = 0.7 + 0.3 * Math.sin(time * 22 + bx);
  ctx.strokeStyle = '#141418';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -38);
  ctx.quadraticCurveTo(4, -44, 8, -45);
  ctx.stroke();
  ctx.fillStyle = '#F59E0B';
  ctx.beginPath();
  ctx.arc(9, -46, 3.2 * spark, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawWeaponIconCanvas(ctx: CanvasRenderingContext2D, kind: WeaponPickup['kind'], scale = 1): void {
  ctx.save();
  ctx.scale(scale, scale);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (kind === 'katana') {
    // Razor-sharp curved ink katana blade + crimson hilt
    ctx.strokeStyle = '#141418';
    ctx.lineWidth = 2.6;
    ctx.fillStyle = '#FAF7F0';
    ctx.beginPath();
    ctx.moveTo(-14, 10);
    ctx.quadraticCurveTo(4, -2, 18, -14);
    ctx.lineTo(14, -6);
    ctx.quadraticCurveTo(1, 4, -10, 13);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Guard & crimson handle
    ctx.strokeStyle = '#E11D48';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-10, 9);
    ctx.lineTo(-18, 15);
    ctx.stroke();
    ctx.strokeStyle = '#141418';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-13, 5);
    ctx.lineTo(-6, 13);
    ctx.stroke();
  } else if (kind === 'hammer') {
    // Giant comic wooden/gold mallet
    ctx.strokeStyle = '#141418';
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(-12, 13);
    ctx.lineTo(7, -6);
    ctx.stroke();
    ctx.fillStyle = '#D97706';
    ctx.strokeStyle = '#141418';
    ctx.lineWidth = 2.6;
    ctx.save();
    ctx.translate(8, -8);
    ctx.rotate(-0.75);
    ctx.beginPath();
    ctx.roundRect(-12, -8, 24, 16, 3);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (kind === 'cannon') {
    // Chunky cartoon hand cannon
    ctx.fillStyle = '#141418';
    ctx.strokeStyle = '#141418';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-14, -5);
    ctx.lineTo(14, -8);
    ctx.lineTo(14, 8);
    ctx.lineTo(-14, 5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(10, -8, 4, 16);
    ctx.strokeStyle = '#FAF7F0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-8, -2);
    ctx.lineTo(6, -3);
    ctx.stroke();
  } else if (kind === 'whip') {
    // Coiled purple ink whip
    ctx.strokeStyle = '#9333EA';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-14, 10);
    ctx.bezierCurveTo(-2, -12, 8, 12, 16, -8);
    ctx.stroke();
    ctx.strokeStyle = '#141418';
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(-14, 10);
    ctx.lineTo(-9, 2);
    ctx.stroke();
  } else if (kind === 'shield') {
    // Sketched kite shield with blue accent
    ctx.fillStyle = '#E0F2FE';
    ctx.strokeStyle = '#0284C7';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(-10, -10);
    ctx.lineTo(10, -10);
    ctx.lineTo(10, 2);
    ctx.lineTo(0, 12);
    ctx.lineTo(-10, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#141418';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(0, 10);
    ctx.stroke();
  } else {
    // Grapple ink launcher & 3-prong claw
    ctx.strokeStyle = '#2563EB';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-14, 10);
    ctx.lineTo(8, -6);
    ctx.stroke();
    ctx.strokeStyle = '#141418';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(4, -12);
    ctx.lineTo(14, -10);
    ctx.lineTo(12, 1);
    ctx.moveTo(8, -6);
    ctx.lineTo(15, -11);
    ctx.stroke();
  }
  ctx.restore();
}

function drawWeaponPickup(ctx: CanvasRenderingContext2D, wp: WeaponPickup, time: number): void {
  const meta = WEAPON_META[wp.kind];
  const bobY = wp.grounded ? Math.sin(wp.bobPhase) * 4.5 : 0;
  ctx.save();
  ctx.translate(wp.x, wp.y + bobY);

  // Cute sketchy parachute canopy while floating down into the arena!
  if (!wp.grounded) {
    ctx.save();
    ctx.strokeStyle = '#141418';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-18, -28);
    ctx.lineTo(-4, -8);
    ctx.moveTo(18, -28);
    ctx.lineTo(4, -8);
    ctx.moveTo(0, -32);
    ctx.lineTo(0, -10);
    ctx.stroke();

    ctx.fillStyle = '#FAF7F0';
    ctx.strokeStyle = '#141418';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, -28, 20, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Accent stripe on chute
    ctx.fillStyle = meta.accent;
    ctx.beginPath();
    ctx.arc(0, -28, 19, Math.PI * 1.32, Math.PI * 1.68);
    ctx.lineTo(0, -28);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Pulsing sketch halo behind pickup so weapons are unmistakably readable!
  const pulse = 1 + Math.sin(time * 6 + wp.bobPhase) * 0.08;
  ctx.save();
  ctx.scale(pulse, pulse);
  ctx.fillStyle = '#FAF7F0';
  ctx.strokeStyle = meta.accent;
  ctx.lineWidth = 2.4;
  ctx.setLineDash([5, 3]);
  ctx.beginPath();
  ctx.arc(0, 0, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  drawWeaponIconCanvas(ctx, wp.kind, 0.92);

  // Compact floating weapon label
  ctx.font = '800 10px "Bricolage Grotesque", sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 3.2;
  ctx.strokeStyle = '#FAF7F0';
  ctx.strokeText(meta.shortName.toUpperCase(), 0, -25);
  ctx.fillStyle = meta.accent;
  ctx.fillText(meta.shortName.toUpperCase(), 0, -25);

  ctx.restore();
}

function drawWeaponProjectile(ctx: CanvasRenderingContext2D, proj: WeaponProjectile, time: number): void {
  ctx.save();
  if (proj.kind === 'cannonball') {
    ctx.translate(proj.x, proj.y);
    // Blazing cannonball trail
    const angle = Math.atan2(proj.vy, proj.vx);
    ctx.rotate(angle);
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.moveTo(-10, -6);
    ctx.lineTo(-24 - Math.sin(time * 40) * 4, 0);
    ctx.lineTo(-10, 6);
    ctx.closePath();
    ctx.fill();

    // Heavy ink cannonball
    ctx.fillStyle = '#141418';
    ctx.strokeStyle = '#FAF7F0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FAF7F0';
    ctx.beginPath();
    ctx.arc(3, -3, 2.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Taut hand-drawn ink grapple tether line + 3-prong anchor claw!
    ctx.strokeStyle = '#141418';
    ctx.lineWidth = 2.8;
    ctx.setLineDash([6, 3]);
    ctx.beginPath();
    ctx.moveTo(proj.originX, proj.originY);
    ctx.lineTo(proj.x, proj.y);
    ctx.stroke();
    ctx.setLineDash([]);

    const ang = Math.atan2(proj.y - proj.originY, proj.x - proj.originX);
    ctx.translate(proj.x, proj.y);
    ctx.rotate(ang);
    ctx.strokeStyle = '#2563EB';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-6, -8);
    ctx.lineTo(8, 0);
    ctx.lineTo(-6, 8);
    ctx.moveTo(-4, 0);
    ctx.lineTo(10, 0);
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
  wTheme: 'classic' | 'neon_night' | 'storm' | 'burnt_notebook' = 'classic',
): void {
  ctx.save();
  const isNeon = wTheme === 'neon_night';
  const isBurnt = wTheme === 'burnt_notebook';
  const isStorm = wTheme === 'storm';

  if (p.kind === 'solid' || p.kind === 'wall') {
    const fill = isNeon
      ? p.kind === 'wall'
        ? '#0F172A'
        : '#1E293B'
      : isBurnt
        ? p.kind === 'wall'
          ? '#D6BE96'
          : '#E1CCA9'
        : isStorm
          ? p.kind === 'wall'
            ? '#CBD5E1'
            : '#E2E8F0'
          : p.kind === 'wall'
            ? '#E4DFD3'
            : '#EAE5DA';
    const outline = isNeon ? '#38BDF8' : isBurnt ? '#451A03' : '#141418';
    drawSketchRect(ctx, p.x, p.y, p.w, p.h, seed, boilFrame, fill, outline);

    // Bold top ledge highlight
    ctx.strokeStyle = isNeon ? '#7DD3FC' : outline;
    ctx.lineWidth = isNeon ? 3.5 : 4;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y + 1.5);
    ctx.lineTo(p.x + p.w, p.y + 1.5);
    ctx.stroke();

    // Subtle rooftop windows inside tall Neon Night buildings
    if (isNeon && p.h >= 80 && p.w >= 60) {
      ctx.fillStyle = 'rgba(250, 204, 21, 0.24)';
      for (let wy = p.y + 24; wy < p.y + Math.min(p.h - 24, 240); wy += 32) {
        for (let wx = p.x + 18; wx < p.x + p.w - 22; wx += 44) {
          const lit = ((Math.floor(wx / 44) + Math.floor(wy / 32) + seed) % 3) !== 0;
          if (!lit) continue;
          ctx.fillStyle =
            (Math.floor(wx + wy) % 2 === 0)
              ? 'rgba(56, 189, 248, 0.28)'
              : 'rgba(250, 204, 21, 0.24)';
          ctx.fillRect(wx, wy, 12, 16);
        }
      }
    }

    // Hand-drawn diagonal graphite hatching inside blocks
    ctx.strokeStyle = isNeon
      ? 'rgba(56, 189, 248, 0.14)'
      : isBurnt
        ? 'rgba(69, 26, 3, 0.16)'
        : 'rgba(20, 20, 24, 0.14)';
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
    drawSketchRect(
      ctx,
      p.x,
      p.y,
      p.w,
      p.h,
      seed,
      boilFrame,
      isNeon ? '#334155' : '#FAF7F0',
      isNeon ? '#38BDF8' : '#141418',
    );
    // Dashed underside indicates jump-through
    ctx.strokeStyle = isNeon ? '#7DD3FC' : '#57534E';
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
  } else if (p.kind === 'destructible') {
    if (p.broken) {
      // Faint dashed timber outline showing where platform will respawn
      ctx.strokeStyle = 'rgba(180, 83, 9, 0.38)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.strokeRect(p.x, p.y, p.w, p.h);
      ctx.setLineDash([]);
      if (p.respawnTimer && p.respawnTimer > 0) {
        const ratio = Math.max(0, Math.min(1, 1 - p.respawnTimer / 6));
        ctx.fillStyle = 'rgba(217, 119, 6, 0.25)';
        ctx.fillRect(p.x, p.y + p.h - 4, p.w * ratio, 4);
      }
      ctx.restore();
      return;
    }
    const shakeX = p.shakeTimer && p.shakeTimer > 0 ? Math.sin(time * 90) * 3.5 : 0;
    const damaged = (p.hp ?? 2) < (p.maxHp ?? 2);
    const fill = damaged ? '#FBBF24' : '#FDE68A';
    drawSketchRect(ctx, p.x + shakeX, p.y, p.w, p.h, seed, boilFrame, fill, '#141418');
    // Wooden plank seam & nail dots
    ctx.strokeStyle = 'rgba(146, 64, 14, 0.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(p.x + shakeX + 4, p.y + p.h * 0.5);
    ctx.lineTo(p.x + shakeX + p.w - 4, p.y + p.h * 0.5);
    ctx.stroke();
    ctx.fillStyle = '#92400E';
    for (let nx = p.x + shakeX + 16; nx < p.x + shakeX + p.w - 10; nx += 48) {
      ctx.beginPath();
      ctx.arc(nx, p.y + 5, 1.8, 0, Math.PI * 2);
      ctx.arc(nx, p.y + p.h - 5, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    if (damaged) {
      // Bold fracture cracks when 1 hit away from shattering!
      const cx = p.x + shakeX + p.w * 0.5;
      ctx.strokeStyle = '#141418';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(cx - 18, p.y);
      ctx.lineTo(cx - 6, p.y + p.h * 0.55);
      ctx.lineTo(cx - 14, p.y + p.h);
      ctx.moveTo(cx + 12, p.y);
      ctx.lineTo(cx + 2, p.y + p.h * 0.5);
      ctx.lineTo(cx + 16, p.y + p.h);
      ctx.stroke();
    }
  } else if (p.kind === 'vault_box') {
    // Striped Vector parkour vault crate
    drawSketchRect(ctx, p.x, p.y, p.w, p.h, seed, boilFrame, '#FEF3C7', '#141418');
    ctx.fillStyle = '#2563EB';
    ctx.fillRect(p.x + 2, p.y + 2, p.w - 4, 7);
    ctx.strokeStyle = '#141418';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x + 6, p.y + p.h - 4);
    ctx.lineTo(p.x + p.w - 6, p.y + 12);
    ctx.stroke();
  } else if (p.kind === 'overhead_beam') {
    // Hazard crossbar suspended overhead with clear slide gap beneath
    drawSketchRect(ctx, p.x, p.y, p.w, p.h, seed, boilFrame, '#FEE2E2', '#141418');
    ctx.fillStyle = '#EA580C';
    for (let sx = p.x + 6; sx < p.x + p.w - 10; sx += 24) {
      ctx.fillRect(sx, p.y + p.h - 7, 12, 6);
    }
    // Support struts reaching up so it reads as hanging obstacle
    ctx.strokeStyle = 'rgba(20, 20, 24, 0.35)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(p.x + 12, p.y);
    ctx.lineTo(p.x + 12, p.y - 34);
    ctx.moveTo(p.x + p.w - 12, p.y);
    ctx.lineTo(p.x + p.w - 12, p.y - 34);
    ctx.stroke();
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
  // Stickman loaded inside a Human Cannon is hidden until blasted out!
  if (r.cannonId) return;
  const appearance = STICKMAN_APPEARANCES[r.colorIndex];
  const blinkSkip = r.invulnTimer > 0 && Math.floor(time * 22) % 2 === 0;
  if (blinkSkip) return;
  const bScale = r.bossScale ?? 1;

  // 1. Onion-skin articulated afterimages (dash, double-jump flips & combos)
  for (const img of r.afterimages) {
    ctx.save();
    ctx.globalAlpha = img.alpha * 0.42;
    ctx.translate(img.x, img.y);
    drawSimpleGhostStickman(ctx, img.facing, img.color, img.legPhase, img.pose);
    ctx.restore();
  }

  // 2. Ground contact shadow
  if (r.onGround && r.koTimer <= 0) {
    ctx.fillStyle = 'rgba(20, 20, 24, 0.18)';
    ctx.beginPath();
    ctx.ellipse(r.x, r.y + 1.5, r.sliding ? 24 : r.landTimer > 0 ? 19 : 15, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3. Flowing Verlet scarf / twin ribbons behind the body
  drawScarf(ctx, r, appearance.scarfColor, appearance.headbandStyle);

  // 4. Articulated Studio-Crafted Stickman Skeleton
  ctx.save();
  ctx.translate(r.x, r.y);

  // Double-jump / wall-jump somersault OR KO/slip tumble rotation
  let bodyRotation = r.spinAngle;
  if (r.flipTimer > 0 && r.spinAngle === 0) {
    const flipProgress = 1 - r.flipTimer / 0.36;
    bodyRotation = r.facing * flipProgress * Math.PI * 2;
  }
  if (bodyRotation !== 0) {
    ctx.translate(0, -30);
    ctx.rotate(bodyRotation);
    ctx.translate(0, 30);
  }

  // Subtle anxious wiggle when trapped in bear trap OR tense energy tremor when charging Shoryuken!
  if (r.rootTimer > 0 && r.koTimer <= 0) {
    ctx.translate(Math.sin(time * 52) * 2.2, 0);
  } else if (r.attackCharge > 0.25 && !r.attackKind) {
    const tremor = (r.attackCharge >= 1 ? 2.4 : 1.2) * Math.sin(time * 65);
    ctx.translate(tremor, 0);
  }

  // Rising Shoryuken Charge Energy Rings behind the stickman!
  if (r.attackCharge > 0 && !r.attackKind) {
    const ready = r.attackCharge >= 0.95;
    const pulse = 0.85 + Math.sin(time * (ready ? 28 : 16)) * 0.15;
    ctx.save();
    // Outer pulsing ink/amber energy ring
    ctx.strokeStyle = ready ? '#E11D48' : '#F59E0B';
    ctx.lineWidth = ready ? 3.5 : 2.5;
    ctx.globalAlpha = 0.35 + r.attackCharge * 0.55;
    ctx.beginPath();
    ctx.arc(0, -28, (18 + r.attackCharge * 18) * pulse, 0, Math.PI * 2);
    ctx.stroke();

    // Inner bright charge progress arc around the fighter
    ctx.strokeStyle = '#141418';
    ctx.lineWidth = 4.5;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.arc(0, -28, 30, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * r.attackCharge);
    ctx.stroke();

    ctx.strokeStyle = ready ? '#E11D48' : '#F59E0B';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, -28, 30, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * r.attackCharge);
    ctx.stroke();
    ctx.restore();
  }

  // Perfect Dodge golden shimmer ring!
  if (r.perfectDodgeBoostTimer > 0) {
    ctx.save();
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.72;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.arc(0, -30 * bScale, 28 * bScale, time * 10, time * 10 + Math.PI * 1.6);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // Active Parry golden guard arc!
  if (r.parryTimer > 0) {
    ctx.save();
    ctx.strokeStyle = '#F59E0B';
    ctx.fillStyle = 'rgba(245, 158, 11, 0.22)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(r.facing * 8, -30 * bScale, 28 * bScale, r.facing === 1 ? -1.1 : Math.PI - 1.1, r.facing === 1 ? 1.1 : Math.PI + 1.1);
    ctx.stroke();
    ctx.restore();
  }

  // Shield weapon passive blue guard aura
  if (r.shieldCharges > 0) {
    ctx.save();
    ctx.strokeStyle = '#0284C7';
    ctx.lineWidth = 2.4;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.arc(0, -30 * bScale, 32 * bScale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Ultimate Ready pulsing halo
  if (r.ultimateEnergy >= 100 && !r.eliminated && isArena) {
    ctx.save();
    const uPulse = 1 + Math.sin(time * 12) * 0.1;
    ctx.strokeStyle = '#9333EA';
    ctx.lineWidth = 2.6;
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.arc(0, -30 * bScale, 34 * bScale * uPulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.scale(r.squashX * bScale, r.squashY * bScale);

  const isHitFlash = r.hitFlashTimer > 0;
  const inkColor = isHitFlash ? '#FFFFFF' : appearance.bodyColor;
  const f = r.facing;
  const speedRatio = Math.min(1, Math.abs(r.vx) / 420);

  // Compute flexible Bezier torso (hip -> spineCtrl -> shoulder -> head) + 4 limb targets
  let hip: Vec2 = { x: 0, y: -27 };
  let shoulder: Vec2 = { x: f * (4 + speedRatio * 7), y: -47 };
  let spineBend = f * 2;
  let headTilt = 0;

  let footLTarget: Vec2 = { x: -8, y: 0 };
  let footRTarget: Vec2 = { x: 9, y: 0 };
  let footLAngle = 0;
  let footRAngle = 0;
  let handLTarget: Vec2 = { x: shoulder.x - f * 9, y: shoulder.y + 13 };
  let handRTarget: Vec2 = { x: shoulder.x + f * 14, y: shoulder.y + 8 };

  let activeStrikeLimb: 'handR' | 'handL' | 'footR' | null = null;
  let strikePower = 0;

  if (r.finished) {
    // 14. Victory celebration bounce with skyward pumping fists!
    const hop = Math.abs(Math.sin(time * 9 + r.colorIndex)) * 10;
    const wave = Math.sin(time * 14 + r.colorIndex) * 5;
    hip = { x: 0, y: -27 - hop };
    shoulder = { x: f * 2, y: -48 - hop };
    spineBend = -f * 4;
    footLTarget = { x: -f * 10, y: -hop * 0.5 };
    footRTarget = { x: f * 10, y: -hop * 0.5 };
    handRTarget = { x: shoulder.x + f * 14, y: shoulder.y - 20 + wave };
    handLTarget = { x: shoulder.x - f * 14, y: shoulder.y - 18 - wave };
  } else if (r.rollTimer > 0) {
    // Vector acrobatic landing tuck-roll!
    const rollAngle = (1 - r.rollTimer / 0.42) * Math.PI * 2 * f;
    ctx.translate(0, -18);
    ctx.rotate(rollAngle);
    ctx.translate(0, 18);
    hip = { x: 0, y: -16 };
    shoulder = { x: f * 6, y: -28 };
    spineBend = -f * 10;
    footRTarget = { x: f * 9, y: -8 };
    footLTarget = { x: -f * 6, y: -8 };
    handRTarget = { x: f * 10, y: -18 };
    handLTarget = { x: -f * 2, y: -18 };
  } else if (r.vaultTimer > 0) {
    // Vector one-hand kong/side vault pose!
    hip = { x: -f * 4, y: -28 };
    shoulder = { x: f * 12, y: -38 };
    spineBend = f * 4;
    headTilt = f * 0.22;
    footRTarget = { x: -f * 18, y: -24 };
    footLTarget = { x: -f * 10, y: -12 };
    handRTarget = { x: f * 10, y: -6 };
    handLTarget = { x: -f * 14, y: -44 };
  } else if (r.ledgeGrabTimer > 0) {
    // Vector ledge grab & mantle hoist!
    hip = { x: -f * 6, y: -20 };
    shoulder = { x: f * 6, y: -42 };
    spineBend = f * 5;
    footRTarget = { x: -f * 8, y: -4 };
    footLTarget = { x: -f * 14, y: -12 };
    handRTarget = { x: f * 14, y: -22 };
    handLTarget = { x: f * 6, y: -22 };
  } else if (r.wallRunTimer > 0) {
    // Vector diagonal vertical wall-run stride!
    const w = r.wallSlideDir || f;
    hip = { x: -w * 8, y: -28 };
    shoulder = { x: w * 4, y: -49 };
    spineBend = w * 6;
    footRTarget = { x: w * 14, y: -24 };
    footLTarget = { x: -w * 8, y: -6 };
    handRTarget = { x: w * 14, y: -58 };
    handLTarget = { x: -w * 10, y: -36 };
  } else if (r.sliding) {
    // 8. Low baseball / parkour power-slide
    hip = { x: -f * 4, y: -11 };
    shoulder = { x: -f * 18, y: -21 };
    spineBend = f * 5;
    headTilt = -f * 0.25;
    footRTarget = { x: f * 25, y: -3 };
    footLTarget = { x: f * 8, y: -1 };
    footRAngle = -f * 0.35;
    handLTarget = { x: -f * 23, y: -4 };
    handRTarget = { x: f * 6, y: -15 };
  } else if (r.dashTimer > 0) {
    // 9. Anime horizontal speed-dash (Naruto / Flash burst)
    hip = { x: -f * 8, y: -28 };
    shoulder = { x: f * 16, y: -41 };
    spineBend = f * 7;
    headTilt = f * 0.28;
    footRTarget = { x: -f * 25, y: -15 };
    footLTarget = { x: f * 10, y: -11 };
    footRAngle = f * 0.45;
    footLAngle = f * 0.35;
    handLTarget = { x: -f * 22, y: -30 };
    handRTarget = { x: -f * 14, y: -36 };
  } else if (r.stunTimer > 0 || r.koTimer > 0 || r.slipTimer > 0) {
    // 12. Dramatic folded hit-recoil & air tumble
    const flail = Math.sin(time * 28 + r.colorIndex) * 7;
    hip = { x: f * 3, y: -28 };
    shoulder = { x: -f * 12, y: -44 };
    spineBend = f * 10;
    headTilt = -f * 0.42;
    footLTarget = { x: f * 14, y: -10 + flail * 0.5 };
    footRTarget = { x: -f * 11, y: -3 - flail * 0.5 };
    handLTarget = { x: -f * 20, y: -56 + flail };
    handRTarget = { x: f * 17, y: -52 - flail };
  } else if (r.wallSlideDir !== 0) {
    // 7. Parkour wall-slide bracing against vertical ledge
    const w = r.wallSlideDir;
    hip = { x: -w * 4, y: -27 };
    shoulder = { x: -w * 2, y: -47 };
    spineBend = -w * 4;
    headTilt = -w * 0.18;
    footRTarget = { x: w * 11, y: -12 };
    footLTarget = { x: -w * 6, y: -2 };
    handRTarget = { x: w * 12, y: -56 };
    handLTarget = { x: -w * 14, y: -35 };
  } else if (r.flipTimer > 0 && !r.onGround) {
    // 4. Tucked parkour front-flip somersault!
    hip = { x: 0, y: -26 };
    shoulder = { x: f * 8, y: -40 };
    spineBend = -f * 9;
    footRTarget = { x: f * 8, y: -16 };
    footLTarget = { x: -f * 6, y: -15 };
    handRTarget = { x: f * 12, y: -24 };
    handLTarget = { x: f * 4, y: -24 };
  } else if (!r.onGround) {
    // 5. 3-Phase Airborne Parkour Pose (Rising Tuck / Apex Hang / Falling Brace)
    const rising = r.vy < -140;
    const falling = r.vy > 160;
    hip = { x: 0, y: -28 };
    shoulder = { x: f * (rising ? 7 : falling ? 3 : 9), y: rising ? -48 : -46 };
    spineBend = rising ? f * 4 : falling ? -f * 3 : f * 6;
    headTilt = rising ? -f * 0.1 : falling ? f * 0.12 : 0;
    if (rising) {
      footRTarget = { x: f * 12, y: -15 };
      footLTarget = { x: -f * 13, y: -5 };
      footRAngle = f * 0.35;
      handRTarget = { x: f * 17, y: -58 };
      handLTarget = { x: -f * 14, y: -36 };
    } else if (falling) {
      footRTarget = { x: f * 13, y: -3 };
      footLTarget = { x: -f * 11, y: -11 };
      handRTarget = { x: f * 19, y: -54 };
      handLTarget = { x: -f * 17, y: -56 };
    } else {
      // Apex vault hang
      footRTarget = { x: f * 14, y: -12 };
      footLTarget = { x: -f * 12, y: -10 };
      handRTarget = { x: f * 18, y: -44 };
      handLTarget = { x: -f * 16, y: -46 };
    }
  } else if (r.landTimer > 0) {
    // 6. Springy athletic landing crouch-absorption
    const t = r.landTimer / 0.14;
    hip = { x: -f * 2, y: -20 - (1 - t) * 6 };
    shoulder = { x: f * 10, y: -36 - (1 - t) * 9 };
    spineBend = f * 7;
    footRTarget = { x: f * 13, y: 0 };
    footLTarget = { x: -f * 12, y: 0 };
    handRTarget = { x: f * 16, y: -16 };
    handLTarget = { x: -f * 14, y: -22 };
  } else if (r.skidTimer > 0) {
    // 2. Hard braking heel-dig skid when reversing direction!
    hip = { x: -f * 5, y: -24 };
    shoulder = { x: -f * 13, y: -43 };
    spineBend = -f * 6;
    headTilt = -f * 0.16;
    footRTarget = { x: f * 16, y: 0 };
    footLTarget = { x: f * 4, y: 0 };
    footRAngle = -f * 0.3;
    handRTarget = { x: f * 15, y: -36 };
    handLTarget = { x: -f * 22, y: -38 };
  } else if (Math.abs(r.vx) > 25) {
    // 1. Crisp athletic Pivot / Alan-Becker sprint cycle!
    // Asymmetric contact-push vs high knee-drive / heel-kick swing (never a flat wheel!)
    const phase = r.runCycle;
    const doubleFreq = Math.sin(phase);
    const bob = doubleFreq * doubleFreq * 3.8; // Double-frequency hip bob: high at passing, low at contact
    hip = { x: 0, y: -27.5 - bob };
    // Upright-dynamic athletic lean (no flat hunch!)
    const leanX = f * (6 + speedRatio * 7.5);
    shoulder = { x: leanX, y: -46.8 - bob * 0.92 };
    spineBend = f * (2.5 + speedRatio * 2.5);
    headTilt = f * (0.06 + speedRatio * 0.09);

    const strideFoot = (ph: number): { pos: Vec2; angle: number } => {
      const s = ((ph % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      const half = Math.PI;
      if (s < half) {
        // Stance phase: crisp push-back flat across the ground
        const t = s / half; // 0 = front heel strike, 1 = rear toe-off
        const fx = f * (15.5 + speedRatio * 5.5 - t * (31 + speedRatio * 10));
        return { pos: { x: fx, y: 0 }, angle: t > 0.72 ? f * (t - 0.72) * 1.15 : t < 0.16 ? -f * 0.28 : 0 };
      } else {
        // Swing phase: snappy heel-kick behind hip -> high driving knee forward
        const t = (s - half) / half;
        const fx = f * (-15.5 - speedRatio * 4.5 + t * (31 + speedRatio * 10));
        const arc = Math.sin(t * Math.PI);
        const heelKickBias = t < 0.48 ? 1.2 : 0.85;
        const fy = -arc * (14.5 + speedRatio * 5.5) * heelKickBias;
        return { pos: { x: fx, y: fy }, angle: t < 0.55 ? f * 0.48 * arc : -f * 0.22 };
      }
    };

    const fR = strideFoot(phase);
    const fL = strideFoot(phase + Math.PI);
    footRTarget = fR.pos;
    footRAngle = fR.angle;
    footLTarget = fL.pos;
    footLAngle = fL.angle;

    // Bent-elbow boxer/sprinter arm pump strictly opposite the legs
    const armSwing = (ph: number): Vec2 => {
      const c = Math.cos(ph); // +1 forward drive, -1 rear elbow pump
      return {
        x: shoulder.x + f * (c * (13.5 + speedRatio * 4.5) + 1.5),
        y: shoulder.y + 8.5 - Math.max(0, c) * 6.5 - Math.max(0, -c) * 2.0,
      };
    };
    handRTarget = armSwing(phase + Math.PI);
    handLTarget = armSwing(phase);
  } else {
    // 3. Rhythmic Martial-Arts Guard Idle Stance
    const breath = Math.sin(time * 5.4 + r.colorIndex) * 2.1;
    const sway = Math.cos(time * 2.7 + r.colorIndex) * 1.4;
    hip = { x: sway * 0.5, y: -26 + breath * 0.45 };
    shoulder = { x: f * 4 + sway, y: -46 + breath };
    spineBend = f * 2.5;
    footLTarget = { x: -f * 11, y: 0 };
    footRTarget = { x: f * 12, y: 0 };
    // Raised martial-arts boxing/kung-fu guard fists!
    handRTarget = { x: shoulder.x + f * 17, y: shoulder.y + 1 + breath };
    handLTarget = { x: shoulder.x + f * 7, y: shoulder.y - 3 + breath * 0.8 };
  }

  // 11. Snappy ninja throw flick when deploying a trap or shuriken!
  if (r.throwTimer > 0 && !r.attackKind) {
    const t = Math.sin((r.throwTimer / 0.22) * Math.PI);
    shoulder.x += f * 5 * t;
    handRTarget = { x: shoulder.x + f * (16 + 18 * t), y: shoulder.y - 3 * t };
    handLTarget = { x: shoulder.x - f * 14, y: shoulder.y + 8 };
  }

  // 11b. Coiled Martial-Arts Shoryuken Charge Stance while holding Attack!
  if (r.attackCharge > 0 && !r.attackKind) {
    const c = r.attackCharge;
    hip.y += 5 * c;
    shoulder.x += f * (4 * c);
    shoulder.y += 7 * c;
    spineBend = f * (7 * c);
    headTilt = f * (0.18 * c);
    // Rear fist drawn low & cocked back tightly, front hand guarding
    handRTarget = { x: hip.x - f * (10 + 6 * c), y: hip.y + 2 };
    handLTarget = { x: shoulder.x + f * 15, y: shoulder.y + 2 };
  }

  // 10. Expressive 3-Phase Martial-Arts Attacks (Anticipation -> Snap Extension -> Follow-Through!)
  if (r.attackKind) {
    const prog = 1 - r.attackTimer / Math.max(0.01, r.attackDuration);
    const windup = prog < 0.2 ? prog / 0.2 : 0;
    const snap = prog < 0.2 ? 0 : Math.sin(Math.min(1, (prog - 0.15) * 1.35) * Math.PI);
    strikePower = snap;

    if (r.attackKind === 'jab') {
      shoulder.x += f * (8 * snap - 3 * windup);
      spineBend = f * (6 * snap);
      handRTarget = {
        x: shoulder.x + f * (12 - 7 * windup + 27 * snap),
        y: shoulder.y + 1 - 2 * snap,
      };
      handLTarget = { x: shoulder.x - f * 8, y: shoulder.y + 4 };
      activeStrikeLimb = 'handR';
    } else if (r.attackKind === 'cross') {
      // Full-torso hip-twisting power hook/cross!
      shoulder.x += f * (12 * snap - 6 * windup);
      spineBend = f * (9 * snap - 5 * windup);
      handLTarget = {
        x: shoulder.x + f * (10 - 11 * windup + 31 * snap),
        y: shoulder.y - 1,
      };
      handRTarget = { x: shoulder.x - f * 14, y: shoulder.y + 7 };
      activeStrikeLimb = 'handL';
    } else if (r.attackKind === 'uppercut') {
      // Rising Dragon-Punch Shoryuken!
      shoulder.x += f * 5 * snap;
      shoulder.y -= 7 * snap;
      spineBend = -f * 7 * snap;
      headTilt = -f * 0.28 * snap;
      handRTarget = { x: shoulder.x + f * (10 + 7 * snap), y: shoulder.y - 29 * snap };
      handLTarget = { x: shoulder.x - f * 12, y: shoulder.y + 12 };
      footRTarget = { x: f * 12, y: -15 * snap };
      activeStrikeLimb = 'handR';
    } else if (r.attackKind === 'spin_kick') {
      // Counter-balanced martial-arts high roundhouse kick!
      shoulder.x -= f * (11 * snap);
      shoulder.y += 3 * snap;
      spineBend = -f * 8 * snap;
      headTilt = -f * 0.22 * snap;
      footRTarget = { x: f * (10 + 32 * snap), y: -35 - 7 * snap };
      footRAngle = -f * 0.4;
      footLTarget = { x: -f * 5, y: 0 };
      handRTarget = { x: shoulder.x - f * 15, y: shoulder.y + 5 };
      handLTarget = { x: shoulder.x + f * 9, y: shoulder.y + 10 };
      activeStrikeLimb = 'footR';
    } else if (r.attackKind === 'flying_kick') {
      // Iconic Stick-Fight Bruce Lee flying dropkick!
      hip = { x: 0, y: -28 };
      shoulder = { x: -f * 13, y: -39 };
      spineBend = -f * 6;
      headTilt = -f * 0.22;
      footRTarget = { x: f * 34, y: -24 };
      footLTarget = { x: -f * 10, y: -16 };
      footRAngle = -f * 0.35;
      handRTarget = { x: -f * 23, y: -31 };
      handLTarget = { x: f * 9, y: -44 };
      activeStrikeLimb = 'footR';
    } else if (r.attackKind === 'slide_kick') {
      footRTarget = { x: f * 34, y: -8 };
      footRAngle = -f * 0.3;
      activeStrikeLimb = 'footR';
    } else if (r.attackKind === 'shoryuken') {
      // Iconic Stickman Rising Dragon-Punch Shoryuken!
      const rise = Math.min(1, prog * 2.4);
      hip = { x: 0, y: -29 };
      shoulder = { x: f * (6 * rise), y: -51 - 6 * rise };
      spineBend = -f * (9 * rise);
      headTilt = -f * (0.34 * rise);
      // Sky-piercing raised dragon fist!
      handRTarget = { x: shoulder.x + f * (7 + 4 * rise), y: shoulder.y - 34 * rise };
      // Rear counterbalance arm tucked down
      handLTarget = { x: shoulder.x - f * 14, y: shoulder.y + 15 };
      // Signature high-tucked front knee + extended trailing leg
      footRTarget = { x: f * 14, y: -22 * rise };
      footLTarget = { x: -f * 9, y: 4 };
      footRAngle = f * 0.4;
      activeStrikeLimb = 'handR';
      strikePower = Math.max(0.75, 1 - prog * 0.45);
    } else if (r.attackKind === 'combo_finisher') {
      // Dramatic leaping spinning crescent-kick Combo Finisher!
      const snapFin = Math.sin(Math.min(1, prog * 1.45) * Math.PI);
      hip = { x: f * 2, y: -32 };
      shoulder = { x: -f * (14 * snapFin), y: -44 };
      spineBend = -f * (10 * snapFin);
      headTilt = -f * (0.28 * snapFin);
      footRTarget = { x: f * (14 + 34 * snapFin), y: -38 - 6 * snapFin };
      footLTarget = { x: -f * 13, y: -14 };
      footRAngle = -f * 0.45;
      handRTarget = { x: shoulder.x - f * 18, y: shoulder.y + 4 };
      handLTarget = { x: shoulder.x + f * 14, y: shoulder.y - 6 };
      activeStrikeLimb = 'footR';
      strikePower = Math.max(0.8, snapFin);
    } else if (r.attackKind === 'katana_slash') {
      // Sweeping samurai ink slash
      const slash = Math.sin(Math.min(1, prog * 1.6) * Math.PI);
      shoulder = { x: f * (6 + 8 * slash), y: -45 };
      spineBend = f * (6 + 5 * slash);
      headTilt = f * 0.16;
      handRTarget = { x: shoulder.x + f * (18 + 16 * slash), y: shoulder.y - 12 + 26 * prog };
      handLTarget = { x: shoulder.x + f * (10 + 12 * slash), y: shoulder.y - 6 + 22 * prog };
      activeStrikeLimb = 'handR';
      strikePower = Math.max(0.75, slash);
    } else if (r.attackKind === 'hammer_slam') {
      // Overhead wind-up to crushing ground mallet slam!
      const swing = Math.min(1, prog * 2.1);
      shoulder = { x: f * (-6 + 18 * swing), y: -46 };
      spineBend = f * (-6 + 14 * swing);
      handRTarget = { x: shoulder.x + f * (-8 + 34 * swing), y: shoulder.y - 26 + 44 * swing };
      handLTarget = { x: shoulder.x + f * (-4 + 26 * swing), y: shoulder.y - 22 + 40 * swing };
      activeStrikeLimb = 'handR';
      strikePower = Math.max(0.85, swing);
    } else if (r.attackKind === 'cannon_shot') {
      // Braced two-handed cannon recoil stance
      shoulder = { x: -f * 8, y: -46 };
      spineBend = -f * 7;
      handRTarget = { x: shoulder.x + f * 20, y: shoulder.y + 2 };
      handLTarget = { x: shoulder.x + f * 12, y: shoulder.y + 6 };
    } else if (r.attackKind === 'grapple_shot') {
      // Extended forward arm firing ink hook
      shoulder = { x: f * 8, y: -46 };
      handRTarget = { x: shoulder.x + f * 26, y: shoulder.y - 2 };
      handLTarget = { x: shoulder.x - f * 12, y: shoulder.y + 10 };
    }
  }

  // Head anchored cleanly along spine tangent
  const spineCtrl: Vec2 = {
    x: (hip.x + shoulder.x) * 0.5 + spineBend,
    y: (hip.y + shoulder.y) * 0.5,
  };
  const headCenter: Vec2 = {
    x: shoulder.x + (shoulder.x - spineCtrl.x) * 0.28 + f * 1.5,
    y: shoulder.y - 11.2,
  };

  // Solve 2-bone IK: knees bend FORWARD (-f in Canvas +Y-down), elbows bend BACKWARD (+f)
  const kneeBend = (-f) as 1 | -1;
  const elbowBend = f as 1 | -1;
  const legR = solveTwoBoneIK(hip, footRTarget, 15, 15, kneeBend);
  const legL = solveTwoBoneIK(hip, footLTarget, 15, 15, kneeBend);
  const armR = solveTwoBoneIK(shoulder, handRTarget, 12.5, 12.5, elbowBend);
  const armL = solveTwoBoneIK(shoulder, handLTarget, 12.5, 12.5, elbowBend);

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Cosmetic Aura / Hero Cape behind stickman body!
  if (!isHitFlash && r.auraId !== 'none') {
    drawStickmanAura(ctx, r, shoulder, appearance, time);
  }

  // Helper to draw the full articulated skeleton in either halo-rim or ink pass
  const drawBodyPass = (strokeColor: string, extraWidth: number, isHalo: boolean) => {
    ctx.strokeStyle = strokeColor;

    // Back limbs (slightly recessed alpha/width for unmistakable 2D sprint depth!)
    if (!isHalo && !isHitFlash) {
      ctx.save();
      ctx.globalAlpha = 0.72;
    }
    drawTaperedLimb(ctx, hip, legL.mid, legL.end, 4.4 + extraWidth, 3.6 + extraWidth);
    drawFoot(ctx, legL.end, f, footLAngle, 3.4 + extraWidth);
    drawTaperedLimb(ctx, shoulder, armL.mid, armL.end, 4.0 + extraWidth, 3.3 + extraWidth);
    if (!isHalo) {
      drawFist(ctx, armL.end, strokeColor, activeStrikeLimb === 'handL' ? 3.2 + strikePower * 2.6 : 2.6);
      if (!isHitFlash) ctx.restore();
    }

    // Flexible Curved Spine + Neck
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 5.4 + extraWidth;
    ctx.beginPath();
    ctx.moveTo(hip.x, hip.y);
    ctx.quadraticCurveTo(spineCtrl.x, spineCtrl.y, shoulder.x, shoulder.y);
    ctx.lineTo(headCenter.x, headCenter.y + 6);
    ctx.stroke();

    // Front limbs (bolder for crisp 2D depth!)
    drawTaperedLimb(ctx, hip, legR.mid, legR.end, 5.2 + extraWidth, 4.2 + extraWidth);
    drawFoot(ctx, legR.end, f, footRAngle, 4.1 + extraWidth);
    drawTaperedLimb(ctx, shoulder, armR.mid, armR.end, 4.7 + extraWidth, 3.9 + extraWidth);
    if (!isHalo) {
      drawFist(ctx, armR.end, strokeColor, activeStrikeLimb === 'handR' ? 3.3 + strikePower * 2.8 : 3.0);
    }
  };

  // Pass 1: Crisp paper-white silhouette halo so overlapping Arena brawlers NEVER blur together!
  if (!isHitFlash) {
    ctx.save();
    ctx.globalAlpha = 0.85;
    drawBodyPass('#FAF7F0', 3.0, true);
    ctx.beginPath();
    ctx.arc(headCenter.x, headCenter.y, 11.4, 0, Math.PI * 2);
    ctx.fillStyle = '#FAF7F0';
    ctx.fill();
    ctx.restore();
  }

  // Equipped Jetpack + animated roaring flame plume behind the stickman's back!
  if (r.jetpackFuel > 0 && !isHitFlash) {
    drawEquippedJetpack(ctx, shoulder, hip, f, r.jetpackActive, r.jetpackFuel / Math.max(0.1, r.jetpackMaxFuel), time);
  }

  // Pass 2: Bold studio ink skeleton
  drawBodyPass(inkColor, 0, false);

  // Subtle cartoon impact pop flash on active striking fist or foot (plus blazing flame vortex for Shoryuken!)
  if (r.attackKind === 'shoryuken') {
    const fist = armR.end;
    const prog = 1 - r.attackTimer / Math.max(0.01, r.attackDuration);
    const auraAlpha = Math.max(0, 1 - prog * 0.85);
    ctx.save();
    ctx.globalAlpha = auraAlpha;
    // Blazing crimson & amber Shoryuken spiral ribbons around rising stickman!
    ctx.strokeStyle = '#E11D48';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    for (let s = 0; s <= 12; s++) {
      const st = s / 12;
      const sx = Math.sin(st * Math.PI * 3.2 + time * 32) * (16 - st * 8) * f;
      const sy = -4 - st * 78;
      if (s === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();

    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    for (let s = 0; s <= 12; s++) {
      const st = s / 12;
      const sx = -Math.sin(st * Math.PI * 3.2 + time * 32) * (13 - st * 6) * f;
      const sy = -8 - st * 74;
      if (s === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();

    // Glowing fiery fist aura
    ctx.fillStyle = '#F59E0B';
    ctx.strokeStyle = '#141418';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(fist.x, fist.y, 11 + Math.sin(time * 40) * 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(fist.x, fist.y, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (r.attackCharge > 0.15 && !r.attackKind) {
    // Glowing charging rear fist!
    const fist = armR.end;
    const ready = r.attackCharge >= 0.95;
    ctx.save();
    ctx.fillStyle = ready ? '#E11D48' : '#F59E0B';
    ctx.globalAlpha = 0.55 + r.attackCharge * 0.4;
    ctx.beginPath();
    ctx.arc(fist.x, fist.y, 5 + r.attackCharge * 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (r.attackKind === 'combo_finisher') {
    const foot = legR.end;
    ctx.save();
    ctx.globalAlpha = 0.85;
    ctx.strokeStyle = '#E11D48';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.arc(foot.x, foot.y, 11 + strikePower * 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#F59E0B';
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.arc(foot.x, foot.y, 5.5 + strikePower * 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (activeStrikeLimb && strikePower > 0.55) {
    const pt =
      activeStrikeLimb === 'handR' ? armR.end : activeStrikeLimb === 'handL' ? armL.end : legR.end;
    ctx.save();
    ctx.globalAlpha = 0.72 * strikePower;
    ctx.strokeStyle = appearance.scarfColor;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 6 + strikePower * 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Subtle pulsing ink-fury arcs when riding a 3+ consecutive hit combo!
  if (r.comboCount >= 3 && r.koTimer <= 0 && !isHitFlash) {
    const pulse = 0.5 + 0.5 * Math.sin(time * 16 + r.colorIndex);
    const auraColor = r.comboCount >= 5 ? '#E11D48' : '#F59E0B';
    ctx.save();
    ctx.strokeStyle = auraColor;
    ctx.globalAlpha = 0.34 + pulse * 0.24;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, -32, 26 + pulse * 4, time * 5, time * 5 + Math.PI * 0.65);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -32, 26 + pulse * 4, time * 5 + Math.PI, time * 5 + Math.PI * 1.65);
    ctx.stroke();
    ctx.restore();
  }

  // Pass 2b: Render Equipped Stick Fight Weapon right in the stickman's striking hand!
  if ((r.heldWeapon || r.attackKind === 'katana_slash' || r.attackKind === 'hammer_slam' || r.attackKind === 'cannon_shot' || r.attackKind === 'grapple_shot') && !isHitFlash) {
    const activeWpn =
      r.heldWeapon ??
      (r.attackKind === 'katana_slash'
        ? 'katana'
        : r.attackKind === 'hammer_slam'
          ? 'hammer'
          : r.attackKind === 'cannon_shot'
            ? 'cannon'
            : 'grapple');
    drawEquippedWeapon(ctx, r, armR.end, activeWpn);
  }

  // Pass 3: Iconic Head, Distinct Headgear Style, Unlockable Cosmetic Hat & Expressive Face!
  ctx.save();
  ctx.translate(headCenter.x, headCenter.y);
  ctx.rotate(headTilt);

  // Anime spiky hair crest behind/above head for 'spiky' style (when no large helmet hat hides it)
  if (appearance.headbandStyle === 'spiky' && r.hatId !== 'samurai' && r.hatId !== 'cowboy' && !isHitFlash) {
    ctx.fillStyle = inkColor;
    ctx.beginPath();
    ctx.moveTo(-6 * f, -7);
    ctx.lineTo(-11 * f, -14);
    ctx.lineTo(-3 * f, -10);
    ctx.lineTo(-2 * f, -17);
    ctx.lineTo(3 * f, -10);
    ctx.lineTo(9 * f, -14);
    ctx.lineTo(6 * f, -7);
    ctx.closePath();
    ctx.fill();
  }

  // Head silhouette (solid or hollow Animator vs Animation style)
  ctx.beginPath();
  ctx.arc(0, 0, 9.8, 0, Math.PI * 2);
  if (appearance.headStyle === 'solid' || isHitFlash) {
    ctx.fillStyle = inkColor;
    ctx.fill();
  } else {
    ctx.fillStyle = '#FAF7F0';
    ctx.fill();
    ctx.lineWidth = 3.8;
    ctx.strokeStyle = inkColor;
    ctx.stroke();
  }

  // Expressive Eyes & Animated Comic Mouth!
  if (!isHitFlash) {
    drawStickmanEyes(ctx, r, appearance, time);
  }

  // Signature Headband / Unlockable Cosmetic Hat!
  if (!isHitFlash) {
    drawStickmanCosmeticHat(ctx, r, appearance, time);
  }
  ctx.restore();

  // Double-jump somersault circular motion swoosh arc!
  if (r.flipTimer > 0 && !r.onGround) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.65, r.flipTimer * 2.2);
    ctx.strokeStyle = appearance.scarfColor;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, -30, 22, -Math.PI * 0.8, Math.PI * 0.35);
    ctx.stroke();
    ctx.restore();
  }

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

  // 6. Clean floating player tag (compact, non-pill) & dash cooldown arc / Arena HP bar
  if (r.koTimer <= 0) {
    ctx.save();
    ctx.font = r.isBoss
      ? '800 13px "Bricolage Grotesque", sans-serif'
      : r.isHuman
        ? '700 12px "Plus Jakarta Sans", sans-serif'
        : '600 11px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#FAF7F0';
    const tagY = r.y - 74 * bScale;
    const labelText = r.isBoss ? `★ ${r.name}` : r.name;
    ctx.strokeText(labelText, r.x, tagY);
    ctx.fillStyle = r.isBoss ? '#DC2626' : appearance.accentColor;
    ctx.fillText(labelText, r.x, tagY);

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

    // Arena / Survival / Boss overhead HP bar & stock pips
    if (isArena) {
      const hpRatio = Math.max(0, r.hp / Math.max(1, r.maxHp));
      const barW = r.isBoss ? 76 : 36;
      const barH = r.isBoss ? 7 : 4;
      const barY = tagY + 4;
      ctx.fillStyle = '#FAF7F0';
      ctx.fillRect(r.x - barW / 2 - 1, barY - 1, barW + 2, barH + 2);
      ctx.fillStyle = r.isBoss ? '#DC2626' : hpRatio > 0.35 ? appearance.accentColor : '#DC2626';
      ctx.fillRect(r.x - barW / 2, barY, barW * hpRatio, barH);
      ctx.strokeStyle = '#141418';
      ctx.lineWidth = r.isBoss ? 1.8 : 1.2;
      ctx.strokeRect(r.x - barW / 2 - 1, barY - 1, barW + 2, barH + 2);

      // Stock dots (skip for single-life survival enemies)
      if (!r.isBoss && r.stocks > 1) {
        for (let s = 0; s < 3; s++) {
          ctx.beginPath();
          ctx.arc(r.x - 8 + s * 8, barY + 10, 2.4, 0, Math.PI * 2);
          ctx.fillStyle = s < r.stocks ? appearance.accentColor : 'rgba(20,20,24,0.18)';
          ctx.fill();
        }
      }
    } else if (r.isHuman && r.dashCooldown > 0) {
      // Subtle gaze-routed dash recharge bar directly under player tag
      const ratio = Math.max(0, 1 - r.dashCooldown / 1.85);
      ctx.fillStyle = 'rgba(20, 20, 24, 0.22)';
      ctx.fillRect(r.x - 14, tagY + 5, 28, 3);
      ctx.fillStyle = appearance.accentColor;
      ctx.fillRect(r.x - 14, tagY + 5, 28 * ratio, 3);
    }

    // Tactical Exhausted indicator (blue sweat drop & pulsing warning)
    if (r.exhaustedTimer > 0) {
      ctx.fillStyle = '#38BDF8';
      ctx.strokeStyle = '#141418';
      ctx.lineWidth = 1.4;
      const sx = r.x + r.facing * 16;
      const sy = r.y - 58 * bScale + Math.sin(time * 16) * 2.5;
      ctx.beginPath();
      ctx.moveTo(sx, sy - 6);
      ctx.quadraticCurveTo(sx + 4.5, sy + 1, sx, sy + 5);
      ctx.quadraticCurveTo(sx - 4.5, sy + 1, sx, sy - 6);
      ctx.fill();
      ctx.stroke();
    }

    // Comic Emote Speech Bubble above stickman!
    if (r.activeEmote && r.emoteTimer > 0) {
      const bubble = EMOTE_BUBBLES[r.activeEmote];
      const by = tagY - 34;
      const pop = Math.min(1, (2.4 - r.emoteTimer) * 7 + 0.45);
      ctx.save();
      ctx.translate(r.x, by);
      ctx.scale(pop, pop);
      ctx.fillStyle = '#FAF7F0';
      ctx.strokeStyle = '#141418';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(-24, -14, 48, 22, 6);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-4, 8);
      ctx.lineTo(0, 14);
      ctx.lineTo(5, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.font = '800 11px "Bricolage Grotesque", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = bubble.color;
      ctx.fillText(bubble.badge, 0, -2.5);
      ctx.restore();
    }

    ctx.restore();
  }
}

function drawKoFinisherBursts(ctx: CanvasRenderingContext2D, sim: GameSimulation): void {
  for (const f of sim.koFinisherBursts) {
    const t = 1 - f.life / f.maxLife;
    const alpha = Math.max(0, 1 - t);
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.globalAlpha = alpha;

    if (f.kind === 'ink_burst') {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + t * 0.6;
        const dist = 16 + t * 72;
        ctx.fillStyle = i % 2 === 0 ? '#141418' : f.color;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * dist, Math.sin(a) * dist, (1 - t) * 11, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (f.kind === 'lightning_ko') {
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 4;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a + 0.2) * (28 + t * 35), Math.sin(a + 0.2) * (28 + t * 35));
        ctx.lineTo(Math.cos(a) * (48 + t * 70), Math.sin(a) * (48 + t * 70));
        ctx.stroke();
      }
    } else if (f.kind === 'confetti') {
      const palette = ['#E11D48', '#2563EB', '#F59E0B', '#10B981', '#8B5CF6'];
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 + i * 0.3;
        const r = 12 + t * (65 + (i % 3) * 18);
        ctx.save();
        ctx.translate(Math.cos(a) * r, Math.sin(a) * r + t * t * 36);
        ctx.rotate(t * 9 + i);
        ctx.fillStyle = palette[i % palette.length];
        ctx.fillRect(-5, -3, 10, 6);
        ctx.restore();
      }
    } else if (f.kind === 'comic_boom') {
      const scale = 0.65 + t * 0.9;
      ctx.scale(scale, scale);
      ctx.fillStyle = '#F59E0B';
      ctx.strokeStyle = '#141418';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const rad = i % 2 === 0 ? 52 : 28;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.font = '800 20px "Bricolage Grotesque", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#141418';
      ctx.fillText('BOOM!', 0, 1);
    } else if (f.kind === 'portal') {
      ctx.strokeStyle = '#7C3AED';
      ctx.lineWidth = 5 * (1 - t * 0.5);
      ctx.beginPath();
      ctx.arc(0, 0, 14 + t * 68, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, 8 + t * 44, t * 8, t * 8 + Math.PI * 1.4);
      ctx.stroke();
    } else {
      // Classic ink ring wave
      ctx.strokeStyle = f.color;
      ctx.lineWidth = 4 * (1 - t);
      ctx.beginPath();
      ctx.arc(0, 0, 18 + t * 56, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawLightningStrikes(ctx: CanvasRenderingContext2D, sim: GameSimulation): void {
  for (const bolt of sim.lightningStrikes) {
    ctx.save();
    if (!bolt.struck) {
      const pulse = 0.35 + Math.abs(Math.sin(sim.elapsedTime * 18)) * 0.45;
      ctx.fillStyle = `rgba(250, 204, 21, ${pulse * 0.28})`;
      ctx.fillRect(bolt.x - 24, -180, 48, 860);
      ctx.strokeStyle = `rgba(234, 179, 8, ${pulse})`;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(bolt.x, -180);
      ctx.lineTo(bolt.x, 660);
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      const alpha = Math.min(1, bolt.strikeTimer / 0.22);
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(bolt.x, -220);
      let cx = bolt.x;
      for (let y = -160; y <= 620; y += 56) {
        cx = bolt.x + Math.sin(y * 0.13 + sim.elapsedTime * 40) * 20;
        ctx.lineTo(cx, y);
      }
      ctx.stroke();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 4;
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawStickmanEyes(
  ctx: CanvasRenderingContext2D,
  r: RacerState,
  appearance: (typeof STICKMAN_APPEARANCES)[number],
  time: number,
): void {
  const f = r.facing;
  const eyeColor = r.isChaser ? '#EF4444' : appearance.headStyle === 'solid' ? '#FAF7F0' : appearance.bodyColor;
  const ex1 = f * 2.2;
  const ex2 = f * 6.4;
  const ey = 0.6;

  ctx.strokeStyle = eyeColor;
  ctx.fillStyle = eyeColor;
  ctx.lineWidth = 1.7;
  ctx.lineCap = 'round';

  if (r.stunTimer > 0 || r.koTimer > 0 || r.slipTimer > 0) {
    // Comical animated dizzy X X eyes!
    const drawX = (cx: number, cy: number) => {
      ctx.beginPath();
      ctx.moveTo(cx - 2, cy - 2);
      ctx.lineTo(cx + 2, cy + 2);
      ctx.moveTo(cx + 2, cy - 2);
      ctx.lineTo(cx - 2, cy + 2);
      ctx.stroke();
    };
    drawX(ex1, ey);
    drawX(ex2, ey);
    // Shocked open 'O' mouth when launched or dazed
    ctx.beginPath();
    ctx.arc(f * 4.2, ey + 4.4, 2.1, 0, Math.PI * 2);
    ctx.stroke();
  } else if (r.finished) {
    // Happy victory ^ ^ eyes + triumphant grin!
    const drawArc = (cx: number, cy: number) => {
      ctx.beginPath();
      ctx.moveTo(cx - 2, cy + 1);
      ctx.quadraticCurveTo(cx, cy - 2.4, cx + 2, cy + 1);
      ctx.stroke();
    };
    drawArc(ex1, ey);
    drawArc(ex2, ey);
    ctx.beginPath();
    ctx.arc(f * 4.2, ey + 3.2, 2.4, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();
  } else if (r.attackKind || r.dashTimer > 0 || r.attackCharge > 0.2) {
    // Fierce angled anime combat eyes + intense battle grit mouth!
    ctx.beginPath();
    ctx.moveTo(ex1 - f * 1.5, ey - 1.8);
    ctx.lineTo(ex1 + f * 1.8, ey + 0.6);
    ctx.moveTo(ex2 - f * 1.4, ey - 0.8);
    ctx.lineTo(ex2 + f * 1.5, ey + 0.8);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(f * 2.4, ey + 4.2);
    ctx.lineTo(f * 6.2, ey + 3.5);
    ctx.stroke();
  } else {
    // Confident alert stickman eyes with periodic natural blink + cocky combo smirk
    const blinking = Math.sin(time * 1.6 + r.colorIndex * 2.1) > 0.96;
    if (blinking) {
      ctx.beginPath();
      ctx.moveTo(ex1 - 1.5, ey);
      ctx.lineTo(ex1 + 1.5, ey);
      ctx.moveTo(ex2 - 1.4, ey);
      ctx.lineTo(ex2 + 1.4, ey);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.ellipse(ex1, ey, 1.35, 1.9, 0, 0, Math.PI * 2);
      ctx.ellipse(ex2, ey, 1.2, 1.8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (r.comboCount >= 2 || r.heldWeapon) {
      ctx.beginPath();
      ctx.moveTo(f * 2.5, ey + 4.1);
      ctx.quadraticCurveTo(f * 4.8, ey + 5.4, f * 6.4, ey + 3.3);
      ctx.stroke();
    }
  }
}

function drawStickmanAura(
  ctx: CanvasRenderingContext2D,
  r: RacerState,
  shoulder: Vec2,
  appearance: (typeof STICKMAN_APPEARANCES)[number],
  time: number,
): void {
  const f = r.facing;
  ctx.save();
  if (r.auraId === 'cape') {
    const wave1 = Math.sin(time * 14 + r.colorIndex) * 5;
    const wave2 = Math.cos(time * 11 + r.colorIndex) * 6;
    const speedBillow = Math.min(24, Math.abs(r.vx) * 0.055);
    ctx.fillStyle = appearance.scarfColor;
    ctx.strokeStyle = '#141418';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(shoulder.x - f * 2, shoulder.y);
    ctx.quadraticCurveTo(
      shoulder.x - f * (14 + speedBillow * 0.5),
      shoulder.y + 12 + wave1 * 0.5,
      shoulder.x - f * (22 + speedBillow),
      shoulder.y + 30 + wave2,
    );
    ctx.lineTo(shoulder.x - f * (10 + speedBillow * 0.55), shoulder.y + 34 + wave1);
    ctx.quadraticCurveTo(
      shoulder.x - f * 6,
      shoulder.y + 16,
      shoulder.x + f * 1,
      shoulder.y + 3,
    );
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (r.auraId === 'ink_aura') {
    ctx.strokeStyle = '#141418';
    ctx.fillStyle = '#141418';
    for (let i = 0; i < 4; i++) {
      const ang = time * 4.5 + (i * Math.PI) / 2;
      const ox = Math.cos(ang) * 20;
      const oy = -32 + Math.sin(ang * 1.3) * 18;
      ctx.globalAlpha = 0.25 + 0.2 * Math.sin(time * 8 + i);
      ctx.beginPath();
      ctx.arc(ox, oy, 3.8 + (i % 2) * 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, -32, 24 + Math.sin(time * 10) * 2.5, time * 3, time * 3 + Math.PI * 1.15);
    ctx.stroke();
  } else if (r.auraId === 'electric') {
    ctx.strokeStyle = '#2563EB';
    ctx.lineWidth = 2.2;
    ctx.globalAlpha = 0.78;
    for (let b = 0; b < 3; b++) {
      const seed = Math.floor(time * 18) + b * 7;
      const startA = ((seed * 1.7) % (Math.PI * 2));
      const x0 = Math.cos(startA) * 14;
      const y0 = -32 + Math.sin(startA) * 20;
      const x1 = x0 + Math.cos(startA + 0.5) * 10;
      const y1 = y0 + Math.sin(startA + 0.5) * 9;
      const x2 = x1 + Math.cos(startA - 0.6) * 11;
      const y2 = y1 + Math.sin(startA - 0.6) * 10;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
  } else if (r.auraId === 'plasma') {
    ctx.globalAlpha = 0.72;
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = '#06B6D4';
    ctx.beginPath();
    ctx.arc(0, -32, 24 + Math.sin(time * 9) * 3, time * 5, time * 5 + Math.PI * 1.25);
    ctx.stroke();
    ctx.strokeStyle = '#EC4899';
    ctx.beginPath();
    ctx.arc(0, -32, 19 + Math.cos(time * 9) * 2.5, -time * 6, -time * 6 + Math.PI * 1.15);
    ctx.stroke();
    for (let i = 0; i < 3; i++) {
      const a = time * 6.5 + (i * Math.PI * 2) / 3;
      ctx.fillStyle = i % 2 === 0 ? '#06B6D4' : '#EC4899';
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 24, -32 + Math.sin(a) * 18, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (r.auraId === 'rainbow') {
    const colors = ['#E11D48', '#F59E0B', '#16A34A', '#2563EB', '#9333EA'];
    ctx.globalAlpha = 0.7;
    for (let i = 0; i < colors.length; i++) {
      const wave = Math.sin(time * 12 + i * 0.9) * 4;
      ctx.strokeStyle = colors[i];
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(shoulder.x - f * 4, shoulder.y + i * 5 - 4);
      ctx.quadraticCurveTo(
        shoulder.x - f * (18 + i * 2),
        shoulder.y + i * 5 + wave,
        shoulder.x - f * (30 + Math.min(18, Math.abs(r.vx) * 0.04)),
        shoulder.y + i * 5 + 4 - wave,
      );
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawStickmanCosmeticHat(
  ctx: CanvasRenderingContext2D,
  r: RacerState,
  appearance: (typeof STICKMAN_APPEARANCES)[number],
  time: number,
): void {
  const f = r.facing;
  if (r.hatId === 'none') return;

  if (r.hatId === 'ninja') {
    ctx.strokeStyle = appearance.scarfColor;
    ctx.fillStyle = appearance.scarfColor;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-9.2, -3.6);
    ctx.quadraticCurveTo(0, -5.2, 9.2, -3.2);
    ctx.stroke();
    const knotX = -f * 9.5;
    ctx.beginPath();
    ctx.arc(knotX, -3.4, 2.5, 0, Math.PI * 2);
    ctx.fill();
    const flutter = Math.sin(time * 22 + r.colorIndex) * 2.8;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(knotX, -3.4);
    ctx.lineTo(knotX - f * 10, -6 + flutter);
    ctx.moveTo(knotX, -3.0);
    ctx.lineTo(knotX - f * 8, 1.5 - flutter * 0.7);
    ctx.stroke();
    return;
  }

  if (r.hatId === 'crown') {
    ctx.fillStyle = '#F59E0B';
    ctx.strokeStyle = '#141418';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-7.5, -7.5);
    ctx.lineTo(-9, -16);
    ctx.lineTo(-3.5, -11.5);
    ctx.lineTo(0, -18);
    ctx.lineTo(3.5, -11.5);
    ctx.lineTo(9, -16);
    ctx.lineTo(7.5, -7.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    return;
  }

  if (r.hatId === 'cowboy') {
    ctx.fillStyle = '#B45309';
    ctx.strokeStyle = '#141418';
    ctx.lineWidth = 2.1;
    // Wide curved brim
    ctx.beginPath();
    ctx.moveTo(-14, -7.5);
    ctx.quadraticCurveTo(0, -5, 14, -7.5);
    ctx.quadraticCurveTo(0, -9.5, -14, -7.5);
    ctx.fill();
    ctx.stroke();
    // Hat crown
    ctx.beginPath();
    ctx.moveTo(-7.5, -7.5);
    ctx.lineTo(-5.5, -15.5);
    ctx.quadraticCurveTo(0, -13.5, 5.5, -15.5);
    ctx.lineTo(7.5, -7.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    return;
  }

  if (r.hatId === 'samurai') {
    // Classic red/ink Kabuto helmet + golden V-crest
    ctx.fillStyle = '#DC2626';
    ctx.strokeStyle = '#141418';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -4, 10.6, Math.PI * 1.05, Math.PI * 1.95);
    ctx.lineTo(12, -3);
    ctx.lineTo(-12, -3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Golden crescent horns crest
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(f * 3, -9);
    ctx.lineTo(f * 10, -17);
    ctx.moveTo(f * 3, -9);
    ctx.lineTo(-f * 4, -17);
    ctx.stroke();
    return;
  }

  if (r.hatId === 'horns') {
    ctx.fillStyle = '#7C3AED';
    ctx.strokeStyle = '#141418';
    ctx.lineWidth = 2;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 4.5, -7.5);
      ctx.quadraticCurveTo(side * 10, -12, side * 8.5, -18.5);
      ctx.quadraticCurveTo(side * 5, -13.5, side * 1.5, -8.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    return;
  }

  if (r.hatId === 'wizard') {
    // Tall pointed sketchbook mage hat with gold band & star
    ctx.fillStyle = '#2563EB';
    ctx.strokeStyle = '#141418';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, -7.5, 13.5, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-8, -8);
    ctx.quadraticCurveTo(-f * 3, -18, -f * 7, -26);
    ctx.quadraticCurveTo(f * 3, -18, 8, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.arc(f * 1, -14, 2.3, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (r.hatId === 'astronaut') {
    // Bubble helmet dome with glossy amber-gold visor
    ctx.fillStyle = 'rgba(224, 242, 254, 0.45)';
    ctx.strokeStyle = '#141418';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, -0.5, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.ellipse(f * 4.2, -0.5, 6.2, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FAF7F0';
    ctx.beginPath();
    ctx.ellipse(f * 2.8, -2.5, 2.1, 1.3, -0.3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function getWeaponSkinPalette(skin: WeaponSkinId): { primary: string; accent: string; stroke: string } {
  switch (skin) {
    case 'gold':
      return { primary: '#FDE047', accent: '#D97706', stroke: '#141418' };
    case 'neon':
      return { primary: '#22D3EE', accent: '#EC4899', stroke: '#0F172A' };
    case 'fire':
      return { primary: '#FB923C', accent: '#DC2626', stroke: '#141418' };
    case 'ice':
      return { primary: '#BAE6FD', accent: '#0284C7', stroke: '#0F172A' };
    default:
      return { primary: '#FAF7F0', accent: '#E11D48', stroke: '#141418' };
  }
}

function drawEquippedWeapon(
  ctx: CanvasRenderingContext2D,
  r: RacerState,
  handPos: Vec2,
  kind: WeaponPickup['kind'],
): void {
  const f = r.facing;
  const pal = getWeaponSkinPalette(r.weaponSkin ?? 'classic');
  ctx.save();
  ctx.translate(handPos.x, handPos.y);
  ctx.scale(f, 1);

  if (r.attackKind === 'katana_slash') {
    const prog = 1 - r.attackTimer / Math.max(0.01, r.attackDuration);
    ctx.rotate(-1.2 + prog * 2.4);
  } else if (r.attackKind === 'hammer_slam') {
    const prog = 1 - r.attackTimer / Math.max(0.01, r.attackDuration);
    ctx.rotate(-1.8 + Math.min(1, prog * 2.1) * 2.5);
  } else if (kind === 'katana') {
    ctx.rotate(-0.35);
  } else if (kind === 'hammer') {
    ctx.rotate(-0.55);
  }

  if (kind === 'katana') {
    ctx.strokeStyle = pal.stroke;
    ctx.lineWidth = 2.4;
    ctx.fillStyle = pal.primary;
    ctx.beginPath();
    ctx.moveTo(0, -2);
    ctx.quadraticCurveTo(18, -5, 34, -8);
    ctx.lineTo(31, -2);
    ctx.quadraticCurveTo(16, 1, 0, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-7, 0);
    ctx.lineTo(1, 0);
    ctx.stroke();
  } else if (kind === 'hammer') {
    ctx.strokeStyle = pal.stroke;
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(-4, 4);
    ctx.lineTo(24, -10);
    ctx.stroke();
    ctx.save();
    ctx.translate(24, -10);
    ctx.rotate(-0.45);
    ctx.fillStyle = r.weaponSkin === 'classic' ? '#D97706' : pal.primary;
    ctx.strokeStyle = pal.stroke;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect(-10, -14, 20, 28, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = pal.accent;
    ctx.fillRect(-10, -3, 20, 6);
    ctx.restore();
  } else if (kind === 'cannon') {
    ctx.fillStyle = r.weaponSkin === 'classic' ? '#141418' : pal.accent;
    ctx.strokeStyle = pal.stroke;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6, -5);
    ctx.lineTo(22, -8);
    ctx.lineTo(22, 8);
    ctx.lineTo(-6, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = r.weaponSkin === 'classic' ? '#F59E0B' : pal.primary;
    ctx.fillRect(17, -8, 5, 16);
  } else {
    ctx.strokeStyle = r.weaponSkin === 'classic' ? '#2563EB' : pal.accent;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-4, 2);
    ctx.lineTo(18, -2);
    ctx.stroke();
    ctx.strokeStyle = pal.stroke;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(14, -7);
    ctx.lineTo(22, -2);
    ctx.lineTo(14, 4);
    ctx.stroke();
  }
  ctx.restore();
}

function drawTaperedLimb(
  ctx: CanvasRenderingContext2D,
  a: Vec2,
  b: Vec2,
  c: Vec2,
  upperW: number,
  lowerW: number,
): void {
  ctx.lineWidth = upperW;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();

  ctx.lineWidth = lowerW;
  ctx.beginPath();
  ctx.moveTo(b.x, b.y);
  ctx.lineTo(c.x, c.y);
  ctx.stroke();
}

function drawFoot(
  ctx: CanvasRenderingContext2D,
  ankle: Vec2,
  facing: 1 | -1,
  angle: number,
  width: number,
): void {
  const len = 6.2;
  const tx = ankle.x + Math.cos(angle) * facing * len;
  const ty = ankle.y + Math.sin(angle) * len;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(ankle.x, ankle.y);
  ctx.lineTo(tx, ty);
  ctx.stroke();
}

function drawFist(ctx: CanvasRenderingContext2D, pos: Vec2, color: string, radius: number): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, radius, 0, Math.PI * 2);
  ctx.fill();
}

function drawScarf(
  ctx: CanvasRenderingContext2D,
  r: RacerState,
  color: string,
  style: 'scarf' | 'tails' | 'spiky' | 'bandana',
): void {
  if (r.scarf.length < 2) return;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Primary flowing Verlet ribbon
  for (let i = 0; i < r.scarf.length - 1; i++) {
    ctx.lineWidth = Math.max(1.6, (style === 'scarf' ? 4.8 : 3.8) - i * 0.55);
    ctx.beginPath();
    ctx.moveTo(r.scarf[i].x, r.scarf[i].y);
    ctx.lineTo(r.scarf[i + 1].x, r.scarf[i + 1].y);
    ctx.stroke();
  }

  // Secondary twin tail for 'tails' and 'scarf' styles
  if (style === 'tails' || style === 'scarf') {
    ctx.globalAlpha = 0.82;
    for (let i = 0; i < r.scarf.length - 2; i++) {
      ctx.lineWidth = Math.max(1.2, 3.0 - i * 0.45);
      ctx.beginPath();
      ctx.moveTo(r.scarf[i].x, r.scarf[i].y + 3 + i * 1.1);
      ctx.lineTo(r.scarf[i + 1].x, r.scarf[i + 1].y + 4 + i * 1.3);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawSimpleGhostStickman(
  ctx: CanvasRenderingContext2D,
  facing: 1 | -1,
  color: string,
  phase: number,
  pose: string,
): void {
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (pose === 'dash') {
    ctx.beginPath();
    ctx.moveTo(-facing * 8, -28);
    ctx.quadraticCurveTo(facing * 5, -36, facing * 16, -41);
    ctx.moveTo(-facing * 8, -28);
    ctx.lineTo(-facing * 24, -15);
    ctx.moveTo(-facing * 8, -28);
    ctx.lineTo(facing * 10, -11);
    ctx.moveTo(facing * 16, -41);
    ctx.lineTo(-facing * 18, -32);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(facing * 20, -49, 8.5, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  ctx.beginPath();
  ctx.moveTo(0, -25);
  ctx.quadraticCurveTo(facing * 6, -35, facing * 10, -44);
  ctx.moveTo(0, -25);
  ctx.lineTo(facing * Math.cos(phase) * 16, 0);
  ctx.moveTo(0, -25);
  ctx.lineTo(-facing * Math.cos(phase) * 16, 0);
  ctx.moveTo(facing * 10, -44);
  ctx.lineTo(facing * 22, -36);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(facing * 12, -53, 8.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawImpactBursts(
  ctx: CanvasRenderingContext2D,
  sim: GameSimulation,
  viewLeft: number,
  viewRight: number,
): void {
  for (let i = 0; i < sim.impactBursts.length; i++) {
    const b = sim.impactBursts[i];
    if (b.x < viewLeft - 90 || b.x > viewRight + 90) continue;
    const t = Math.max(0, b.life / b.maxLife); // 1 -> 0
    const grow = 1 - t;

    ctx.save();
    ctx.translate(b.x, b.y);

    // 1. Crisp expanding shockwave ring (localized cleanly to the hit zone!)
    const ringR = (b.heavy ? 18 : 12) + grow * (b.heavy ? 48 : 28);
    ctx.globalAlpha = t * 0.88;
    ctx.strokeStyle = '#141418';
    ctx.lineWidth = (b.heavy ? 4.2 : 2.8) * t;
    ctx.beginPath();
    ctx.arc(0, 0, ringR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = b.color;
    ctx.lineWidth = (b.heavy ? 2.4 : 1.6) * t;
    ctx.beginPath();
    ctx.arc(0, 0, ringR * 0.72, 0, Math.PI * 2);
    ctx.stroke();

    // 2. Punchy spiky manga starburst right at contact point (compact: max 56px radius!)
    if (t > 0.25) {
      const spikes = b.heavy ? 10 : 7;
      const outerR = (b.heavy ? 46 : 28) * (0.65 + grow * 0.6);
      const innerR = outerR * 0.28;
      ctx.rotate(b.angle);
      ctx.globalAlpha = Math.min(1, t * 1.35);

      ctx.beginPath();
      for (let k = 0; k < spikes * 2; k++) {
        const rad = k % 2 === 0 ? outerR * (k % 4 === 0 ? 1.15 : 0.85) : innerR;
        const a = (k * Math.PI) / spikes;
        if (k === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fillStyle = t > 0.72 ? '#FFFFFF' : b.color;
      ctx.fill();
      ctx.strokeStyle = '#141418';
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }

    ctx.restore();
  }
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
      // Hand-drawn comic paper-dust cloud puff (main puff + secondary offset lobe)
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 1.65;
      ctx.fillStyle = 'rgba(250, 247, 240, 0.82)';
      ctx.beginPath();
      ctx.arc(0, 0, p.size, 0, Math.PI * 2);
      ctx.arc(p.size * 0.55, -p.size * 0.25, p.size * 0.62, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (p.kind === 'ring') {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 3.2 * t;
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
    } else if (p.kind === 'ink_drop') {
      // Velocity-stretched fountain-pen teardrop splatter!
      const speed = Math.hypot(p.vx, p.vy);
      const stretch = Math.min(2.8, 1.25 + speed / 260);
      const r = p.size * (0.65 + 0.35 * t);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(r * stretch, 0);
      ctx.quadraticCurveTo(0, r * 0.85, -r * (stretch * 1.15), 0);
      ctx.quadraticCurveTo(0, -r * 0.85, r * stretch, 0);
      ctx.closePath();
      ctx.fill();
    } else if (p.kind === 'ink') {
      // Organic ink blot droplet
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size * 1.25, p.size * 0.8, 0, 0, Math.PI * 2);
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
    const y = (i * 97 + time * 420) % height;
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
  // Punchy peripheral anime impact frame: keeps the center arena 100% clear & readable!
  const intensity = Math.min(1, sim.impactFlashTimer / 0.048);
  const cx = width * 0.5;
  const cy = height * 0.5;
  const innerClearRadius = Math.min(width, height) * 0.44;
  const outerRadius = Math.hypot(cx, cy) + 20;

  ctx.save();
  // Crisp outer vignette border pulse (never obscures center fighters!)
  ctx.strokeStyle = `rgba(225, 29, 72, ${0.42 * intensity})`;
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, width - 8, height - 8);

  // Delicate outer-rim anime action needles pointing inward without entering the fight zone
  ctx.strokeStyle = `rgba(20, 20, 24, ${0.32 * intensity})`;
  ctx.lineWidth = 2.2;
  const rays = 14;
  for (let i = 0; i < rays; i++) {
    const a = (Math.PI * 2 * i) / rays + 0.14;
    const r0 = innerClearRadius + (i % 3) * 18;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * outerRadius, cy + Math.sin(a) * outerRadius);
    ctx.stroke();
  }
  ctx.restore();
}

function drawEquippedJetpack(
  ctx: CanvasRenderingContext2D,
  shoulder: Vec2,
  hip: Vec2,
  facing: 1 | -1,
  active: boolean,
  fuelRatio: number,
  time: number,
): void {
  const bx = (shoulder.x + hip.x) * 0.5 - facing * 12;
  const by = (shoulder.y + hip.y) * 0.5;
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(facing * 0.14);

  // Flame plume when thrusting!
  if (active) {
    const flicker = 16 + Math.sin(time * 55) * 6 + Math.random() * 6;
    ctx.fillStyle = '#F97316';
    ctx.beginPath();
    ctx.moveTo(-6, 10);
    ctx.lineTo(6, 10);
    ctx.lineTo(0, 10 + flicker);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.moveTo(-3.5, 10);
    ctx.lineTo(3.5, 10);
    ctx.lineTo(0, 10 + flicker * 0.62);
    ctx.closePath();
    ctx.fill();
  }

  // Twin-thruster pack shell
  ctx.fillStyle = '#DC2626';
  ctx.strokeStyle = '#141418';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.roundRect(-7, -11, 14, 21, 4);
  ctx.fill();
  ctx.stroke();

  // Fuel window stripe
  ctx.fillStyle = '#FAF7F0';
  ctx.fillRect(-3, -7, 6, 12);
  ctx.fillStyle = fuelRatio > 0.35 ? '#38BDF8' : '#F59E0B';
  const fh = Math.max(0, 12 * Math.min(1, fuelRatio));
  ctx.fillRect(-3, 5 - fh, 6, fh);
  ctx.strokeRect(-3, -7, 6, 12);

  // Exhaust nozzle
  ctx.fillStyle = '#141418';
  ctx.fillRect(-5, 9, 10, 4);
  ctx.restore();
}

function drawGrapplePoints(
  ctx: CanvasRenderingContext2D,
  sim: GameSimulation,
  viewLeft: number,
  viewRight: number,
  time: number,
): void {
  const pts: GrapplePoint[] | undefined = sim.track.grapplePoints;
  if (!pts || pts.length === 0) return;

  const primary = sim.getPrimaryRacer();
  const nearest = !primary.onGround && !primary.eliminated ? sim.findNearestGrapplePoint(primary) : null;

  for (const gp of pts) {
    if (gp.x < viewLeft - 60 || gp.x > viewRight + 60) continue;
    const isLocked = nearest?.id === gp.id;
    const pulse = 0.5 + 0.5 * Math.sin(time * 6 + gp.x * 0.02);

    ctx.save();
    if (isLocked) {
      // Crisp dashed target line showing the player can hit JUMP to grapple!
      ctx.setLineDash([7, 6]);
      ctx.strokeStyle = 'rgba(37, 99, 235, 0.72)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(primary.x, primary.y - 34);
      ctx.lineTo(gp.x, gp.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Outer pulsing ring
    ctx.strokeStyle = isLocked ? '#2563EB' : 'rgba(37, 99, 235, 0.52)';
    ctx.lineWidth = isLocked ? 3.2 : 2;
    ctx.beginPath();
    ctx.arc(gp.x, gp.y, (isLocked ? 21 : 16) + pulse * 4, 0, Math.PI * 2);
    ctx.stroke();

    // Solid anchor ring
    ctx.fillStyle = isLocked ? '#DBEAFE' : '#FAF7F0';
    ctx.strokeStyle = '#141418';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(gp.x, gp.y, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Center hook dot
    ctx.fillStyle = isLocked ? '#E11D48' : '#2563EB';
    ctx.beginPath();
    ctx.arc(gp.x, gp.y, 4.5, 0, Math.PI * 2);
    ctx.fill();

    if (isLocked) {
      ctx.font = '800 10px "Bricolage Grotesque", sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = '#FAF7F0';
      ctx.strokeText('SAUT!', gp.x, gp.y - 26);
      ctx.fillStyle = '#2563EB';
      ctx.fillText('SAUT!', gp.x, gp.y - 26);
    }
    ctx.restore();
  }
}

function drawJetpackPickups(
  ctx: CanvasRenderingContext2D,
  sim: GameSimulation,
  viewLeft: number,
  viewRight: number,
  time: number,
): void {
  const list: JetpackPickup[] | undefined = sim.track.jetpacks;
  if (!list || list.length === 0) return;

  for (const jp of list) {
    if (jp.respawnTimer > 0 || jp.x < viewLeft - 50 || jp.x > viewRight + 50) continue;
    const bob = Math.sin(time * 4.2 + jp.x * 0.03) * 6;
    ctx.save();
    ctx.translate(jp.x, jp.y + bob);

    // Subtle amber halo
    ctx.fillStyle = 'rgba(245, 158, 11, 0.22)';
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.65)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Twin rocket body
    ctx.fillStyle = '#DC2626';
    ctx.strokeStyle = '#141418';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(-12, -13, 10, 24, 4);
    ctx.roundRect(2, -13, 10, 24, 4);
    ctx.fill();
    ctx.stroke();

    // Nose cones
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.roundRect(-7, -8, 14, 10, 2);
    ctx.fill();
    ctx.stroke();

    // Small label
    ctx.font = '800 9px "Bricolage Grotesque", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#FAF7F0';
    ctx.strokeText('JETPACK', 0, -20);
    ctx.fillStyle = '#141418';
    ctx.fillText('JETPACK', 0, -20);
    ctx.restore();
  }
}

function drawWorldProps(
  ctx: CanvasRenderingContext2D,
  sim: GameSimulation,
  viewLeft: number,
  viewRight: number,
  time: number,
  boilFrame: number,
): void {
  const props: WorldProp[] | undefined = sim.track.props;
  if (!props || props.length === 0) return;

  for (const prop of props) {
    const pw = prop.w ?? 80;
    if (prop.x + pw < viewLeft - 80 || prop.x - pw > viewRight + 80) continue;
    const scale = prop.scale ?? 1;
    const jitter = boilOffset(prop.x * 0.05, boilFrame, 0.5);

    ctx.save();
    switch (prop.kind) {
      case 'tunnel_bg': {
        const w = prop.w ?? 720;
        const h = prop.h ?? 180;
        ctx.fillStyle = 'rgba(20, 20, 24, 0.10)';
        ctx.fillRect(prop.x, prop.y, w, h);
        ctx.strokeStyle = 'rgba(20, 20, 24, 0.25)';
        ctx.lineWidth = 2;
        ctx.strokeRect(prop.x, prop.y, w, h);
        // Cross-hatching / brick sketch ribs
        ctx.strokeStyle = 'rgba(20, 20, 24, 0.09)';
        ctx.lineWidth = 1.4;
        for (let bx = prop.x + 60; bx < prop.x + w; bx += 80) {
          ctx.beginPath();
          ctx.moveTo(bx, prop.y);
          ctx.lineTo(bx, prop.y + h);
          ctx.stroke();
        }
        break;
      }
      case 'tree': {
        ctx.translate(prop.x, prop.y);
        ctx.scale(scale, scale);
        ctx.strokeStyle = '#141418';
        ctx.lineWidth = 3;
        ctx.fillStyle = '#E7E0D2';
        ctx.beginPath();
        ctx.moveTo(-5, 0);
        ctx.lineTo(-3, -48);
        ctx.lineTo(3, -48);
        ctx.lineTo(5, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = 'rgba(22, 163, 74, 0.22)';
        ctx.beginPath();
        ctx.arc(0 + jitter, -62, 26, 0, Math.PI * 2);
        ctx.arc(-18, -50, 17, 0, Math.PI * 2);
        ctx.arc(18, -50, 17, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(20, 20, 24, 0.55)';
        ctx.lineWidth = 2;
        ctx.stroke();
        break;
      }
      case 'gear': {
        const rad = 28 * scale;
        ctx.translate(prop.x, prop.y);
        ctx.rotate(time * (prop.x % 2 === 0 ? 0.8 : -0.7));
        ctx.strokeStyle = 'rgba(20, 20, 24, 0.35)';
        ctx.fillStyle = 'rgba(217, 119, 6, 0.14)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        for (let i = 0; i < 16; i++) {
          const a = (i * Math.PI) / 8;
          const rr = i % 2 === 0 ? rad : rad * 0.74;
          if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
          else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, rad * 0.3, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }
      case 'crane': {
        ctx.translate(prop.x, prop.y);
        ctx.scale(scale, scale);
        ctx.strokeStyle = 'rgba(20, 20, 24, 0.28)';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -190);
        ctx.lineTo(140, -190);
        ctx.moveTo(0, -160);
        ctx.lineTo(48, -190);
        ctx.moveTo(118, -190);
        ctx.lineTo(118, -110 + Math.sin(time * 1.4) * 14);
        ctx.stroke();
        // Diagonal lattice
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-10, 0);
        ctx.lineTo(-10, -190);
        for (let y = 0; y > -180; y -= 28) {
          ctx.moveTo(-10, y);
          ctx.lineTo(0, y - 28);
        }
        ctx.stroke();
        break;
      }
      case 'arch': {
        ctx.translate(prop.x, prop.y);
        ctx.strokeStyle = 'rgba(20, 20, 24, 0.42)';
        ctx.fillStyle = 'rgba(250, 247, 240, 0.45)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-48, 0);
        ctx.lineTo(-48, -96);
        ctx.arc(0, -96, 48, Math.PI, 0, false);
        ctx.lineTo(48, 0);
        ctx.stroke();
        break;
      }
      case 'banner': {
        ctx.translate(prop.x, prop.y);
        ctx.strokeStyle = '#141418';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -76);
        ctx.stroke();
        const wave = Math.sin(time * 5 + prop.x * 0.04) * 4;
        ctx.fillStyle = prop.color ?? '#E11D48';
        ctx.beginPath();
        ctx.moveTo(0, -74);
        ctx.lineTo(38, -66 + wave);
        ctx.lineTo(0, -52);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      }
      case 'lamp':
      case 'lantern': {
        ctx.translate(prop.x, prop.y);
        ctx.strokeStyle = '#141418';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, prop.kind === 'lamp' ? -52 : 18);
        ctx.stroke();
        const ly = prop.kind === 'lamp' ? -56 : 22;
        const glow = 0.25 + 0.08 * Math.sin(time * 6 + prop.x);
        ctx.fillStyle = `rgba(251, 191, 36, ${glow})`;
        ctx.beginPath();
        ctx.arc(0, ly, 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = prop.kind === 'lantern' ? '#EF4444' : '#FEF08A';
        ctx.strokeStyle = '#141418';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, ly, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        break;
      }
      case 'pipe_in':
      case 'pipe_out': {
        ctx.translate(prop.x, prop.y);
        ctx.fillStyle = '#059669';
        ctx.strokeStyle = '#141418';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.roundRect(-24, -18, 48, 18, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#047857';
        ctx.fillRect(-19, -8, 38, 8);
        ctx.font = '800 9px "Bricolage Grotesque", sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3.2;
        ctx.strokeStyle = '#FAF7F0';
        const pipeLbl = prop.kind === 'pipe_in' ? 'TUNNEL ↓' : 'SORTIE ↑';
        ctx.strokeText(pipeLbl, 0, -26);
        ctx.fillStyle = '#047857';
        ctx.fillText(pipeLbl, 0, -26);
        break;
      }
      case 'crate_stack': {
        ctx.translate(prop.x, prop.y);
        ctx.fillStyle = '#D6CBB8';
        ctx.strokeStyle = '#141418';
        ctx.lineWidth = 2;
        ctx.fillRect(-20, -22, 22, 22);
        ctx.strokeRect(-20, -22, 22, 22);
        ctx.fillRect(2, -18, 18, 18);
        ctx.strokeRect(2, -18, 18, 18);
        ctx.fillRect(-12, -40, 20, 18);
        ctx.strokeRect(-12, -40, 20, 18);
        break;
      }
      case 'sign_up':
      case 'sign_down':
      case 'sign_right':
      case 'sign_boost': {
        const glyph =
          prop.label ??
          (prop.kind === 'sign_up'
            ? '↑'
            : prop.kind === 'sign_down'
              ? '↓'
              : prop.kind === 'sign_boost'
                ? '>>>'
                : '→');
        ctx.translate(prop.x, prop.y);
        ctx.font = '800 10px "Bricolage Grotesque", sans-serif';
        const signW = Math.max(46, Math.ceil(ctx.measureText(glyph).width) + 16);
        ctx.strokeStyle = '#141418';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -34);
        ctx.stroke();
        ctx.fillStyle = prop.kind === 'sign_boost' ? '#FDE68A' : '#FAF7F0';
        ctx.beginPath();
        ctx.roundRect(-signW * 0.5, -56, signW, 22, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = prop.kind === 'sign_boost' ? '#D97706' : '#141418';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(glyph, 0, -45);
        break;
      }
    }
    ctx.restore();
  }
}

function drawZiplines(
  ctx: CanvasRenderingContext2D,
  sim: GameSimulation,
  viewLeft: number,
  viewRight: number,
  time: number,
): void {
  const zips: Zipline[] | undefined = sim.track.ziplines;
  if (!zips || zips.length === 0) return;

  for (const z of zips) {
    const minX = Math.min(z.x1, z.x2);
    const maxX = Math.max(z.x1, z.x2);
    if (maxX < viewLeft - 40 || minX > viewRight + 40) continue;

    ctx.save();
    // Anchor posts
    ctx.fillStyle = '#141418';
    ctx.strokeStyle = '#141418';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(z.x1, z.y1, 7, 0, Math.PI * 2);
    ctx.arc(z.x2, z.y2, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.arc(z.x1, z.y1, 3.2, 0, Math.PI * 2);
    ctx.arc(z.x2, z.y2, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Taut steel sketchbook cable
    ctx.strokeStyle = '#141418';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(z.x1, z.y1);
    ctx.lineTo(z.x2, z.y2);
    ctx.stroke();
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([10, 10]);
    ctx.lineDashOffset = -(time * 48);
    ctx.beginPath();
    ctx.moveTo(z.x1, z.y1);
    ctx.lineTo(z.x2, z.y2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Active rider pulley & spark glow
    for (const r of sim.racers) {
      if (r.ziplineId === z.id) {
        const px = z.x1 + (z.x2 - z.x1) * r.ziplineT;
        const py = z.y1 + (z.y2 - z.y1) * r.ziplineT;
        ctx.fillStyle = '#F59E0B';
        ctx.strokeStyle = '#141418';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(px, py, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(px, py + 6);
        ctx.lineTo(r.x, r.y - 46);
        ctx.stroke();
      }
    }

    // Subtle start label
    ctx.font = '800 9px "Bricolage Grotesque", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#FAF7F0';
    ctx.strokeText('TYROLIENNE', z.x1 + 26, z.y1 - 14);
    ctx.fillStyle = '#B45309';
    ctx.fillText('TYROLIENNE', z.x1 + 26, z.y1 - 14);
    ctx.restore();
  }
}

function drawHumanCannons(
  ctx: CanvasRenderingContext2D,
  sim: GameSimulation,
  viewLeft: number,
  viewRight: number,
  time: number,
): void {
  const cannons: HumanCannon[] | undefined = sim.track.cannons;
  if (!cannons || cannons.length === 0) return;

  for (const c of cannons) {
    if (c.x < viewLeft - 60 || c.x > viewRight + 60) continue;
    const loaded = sim.racers.some((r) => r.cannonId === c.id);

    ctx.save();
    ctx.translate(c.x, c.y);

    // Direction telegraph dotted trajectory arrow
    const dx = Math.cos(c.angle);
    const dy = Math.sin(c.angle);
    ctx.strokeStyle = loaded ? '#E11D48' : 'rgba(20, 20, 24, 0.3)';
    ctx.lineWidth = loaded ? 2.8 : 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(dx * 34, dy * 34);
    ctx.lineTo(dx * 92, dy * 92);
    ctx.stroke();
    ctx.setLineDash([]);

    // Rotating circus barrel
    ctx.save();
    const recoil = loaded ? 1 + Math.sin(time * 42) * 0.08 : 1;
    ctx.rotate(c.angle);
    ctx.scale(recoil, 2 - recoil);
    ctx.fillStyle = '#1F2937';
    ctx.strokeStyle = '#141418';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(-22, -14);
    ctx.lineTo(26, -18);
    ctx.lineTo(26, 18);
    ctx.lineTo(-22, 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Red & Gold bands
    ctx.fillStyle = '#E11D48';
    ctx.fillRect(-10, -14, 10, 28);
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(19, -18, 7, 36);
    ctx.strokeRect(19, -18, 7, 36);

    // Sparkling rear fuse
    ctx.strokeStyle = '#141418';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-22, 0);
    ctx.lineTo(-31, -4);
    ctx.stroke();
    ctx.fillStyle = loaded ? '#E11D48' : '#F59E0B';
    ctx.beginPath();
    ctx.arc(-32, -4, loaded ? 5.5 : 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Wooden carriage wheel
    ctx.fillStyle = '#B45309';
    ctx.strokeStyle = '#141418';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(-4, 14, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FDE68A';
    ctx.beginPath();
    ctx.arc(-4, 14, 4, 0, Math.PI * 2);
    ctx.fill();

    // Label
    ctx.font = '800 9px "Bricolage Grotesque", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#FAF7F0';
    ctx.strokeText(loaded ? 'FEU!!' : 'CANON', 0, -28);
    ctx.fillStyle = loaded ? '#E11D48' : '#141418';
    ctx.fillText(loaded ? 'FEU!!' : 'CANON', 0, -28);
    ctx.restore();
  }
}

function drawRagdolls(
  ctx: CanvasRenderingContext2D,
  sim: GameSimulation,
  viewLeft: number,
  viewRight: number,
): void {
  const bodies: RagdollBody[] = sim.ragdolls;
  if (!bodies || bodies.length === 0) return;

  for (const rb of bodies) {
    const hip = rb.nodes[2];
    if (!hip || hip.x < viewLeft - 120 || hip.x > viewRight + 120) continue;
    const alpha = Math.max(0, Math.min(1, rb.life / 0.65));

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // White halo pass for legibility
    ctx.strokeStyle = '#FAF7F0';
    ctx.lineWidth = 7.4 * rb.scale;
    ctx.beginPath();
    for (const s of rb.sticks) {
      const a = rb.nodes[s.a];
      const b = rb.nodes[s.b];
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    }
    ctx.stroke();

    // Crisp ink limbs
    ctx.strokeStyle = rb.bodyColor;
    ctx.lineWidth = 4.4 * rb.scale;
    ctx.beginPath();
    for (const s of rb.sticks) {
      const a = rb.nodes[s.a];
      const b = rb.nodes[s.b];
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    }
    ctx.stroke();

    // Head circle with dizzy X eyes
    const head = rb.nodes[0];
    ctx.beginPath();
    ctx.arc(head.x, head.y, 9.2 * rb.scale, 0, Math.PI * 2);
    if (rb.headStyle === 'solid') {
      ctx.fillStyle = rb.bodyColor;
      ctx.fill();
    } else {
      ctx.fillStyle = '#FAF7F0';
      ctx.fill();
      ctx.lineWidth = 3.2 * rb.scale;
      ctx.strokeStyle = rb.bodyColor;
      ctx.stroke();
    }
    // Scarf accent knot at shoulder
    const shoulder = rb.nodes[1];
    ctx.fillStyle = rb.scarfColor;
    ctx.beginPath();
    ctx.arc(shoulder.x, shoulder.y, 4 * rb.scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawOffscreenIndicators(
  ctx: CanvasRenderingContext2D,
  sim: GameSimulation,
  width: number,
  height: number,
  effectiveZoom: number,
): void {
  const primary = sim.getPrimaryRacer();
  const margin = 26;
  const topMargin = 78;
  const bottomMargin = 86;

  const worldToScreen = (wx: number, wy: number) => ({
    sx: width * 0.5 + (wx - sim.cameraX) * effectiveZoom,
    sy: height * 0.52 + (wy - sim.cameraY) * effectiveZoom,
  });

  // 1. Off-screen rival / Boss arrows
  for (const r of sim.racers) {
    if (r.id === primary.id || r.eliminated) continue;
    const { sx, sy } = worldToScreen(r.x, r.y - 30);
    if (sx >= 16 && sx <= width - 16 && sy >= 50 && sy <= height - 50) continue;

    const cx = Math.max(margin, Math.min(width - margin, sx));
    const cy = Math.max(topMargin, Math.min(height - bottomMargin, sy));
    const angle = Math.atan2(sy - cy, sx - cx);
    const app = STICKMAN_APPEARANCES[r.colorIndex % STICKMAN_APPEARANCES.length];

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.fillStyle = r.isBoss ? '#DC2626' : app.accentColor;
    ctx.strokeStyle = '#141418';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(-8, -8);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-8, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.font = '800 9px "Bricolage Grotesque", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#FAF7F0';
    const lbl = r.isBoss ? 'BOSS' : r.name.slice(0, 7);
    ctx.strokeText(lbl, cx, cy + 16);
    ctx.fillStyle = r.isBoss ? '#DC2626' : '#141418';
    ctx.fillText(lbl, cx, cy + 16);
    ctx.restore();
  }

  // 2. Subtle POI hints for nearby off-screen Jetpacks or Cannons in Race mode
  if (sim.matchType === 'race') {
    const pois: Array<{ x: number; y: number; label: string; color: string }> = [];
    for (const jp of sim.track.jetpacks ?? []) {
      if (jp.respawnTimer <= 0 && jp.x > primary.x + 120 && jp.x < primary.x + 920) {
        pois.push({ x: jp.x, y: jp.y, label: 'JETPACK ↑', color: '#D97706' });
      }
    }
    for (const c of sim.track.cannons ?? []) {
      if (c.x > primary.x + 120 && c.x < primary.x + 920) {
        pois.push({ x: c.x, y: c.y, label: 'CANON', color: '#E11D48' });
      }
    }
    for (const poi of pois.slice(0, 2)) {
      const { sx, sy } = worldToScreen(poi.x, poi.y);
      if (sx >= 24 && sx <= width - 24 && sy >= 64 && sy <= height - 64) continue;
      const cx = Math.max(46, Math.min(width - 46, sx));
      const cy = Math.max(topMargin, Math.min(height - bottomMargin, sy));
      ctx.save();
      ctx.font = '800 9px "Bricolage Grotesque", sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#FAF7F0';
      ctx.strokeText(poi.label, cx, cy);
      ctx.fillStyle = poi.color;
      ctx.fillText(poi.label, cx, cy);
      ctx.restore();
    }
  }
}

