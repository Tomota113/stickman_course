import type { Platform, RagdollBody, RagdollNode, RagdollStick } from './types';

let nextRagdollId = 1;

/**
 * Spawns a 7-joint Verlet Stickman Ragdoll (head, shoulder, hip, 2 hands, 2 feet)
 * that flops, spins, and bounces hilariously across sketchbook platforms on K.O.!
 */
export function spawnRagdoll(
  x: number,
  y: number,
  vx: number,
  vy: number,
  bodyColor: string,
  scarfColor: string,
  headStyle: 'hollow' | 'solid',
  scale = 1,
): RagdollBody {
  const s = scale;
  // Base positions relative to feet (x, y)
  const rawOffsets: Array<[number, number]> = [
    [0, -56 * s], // 0: head
    [0, -44 * s], // 1: shoulder
    [0, -24 * s], // 2: hip
    [-16 * s, -36 * s], // 3: handL
    [16 * s, -36 * s], // 4: handR
    [-10 * s, 0], // 5: footL
    [10 * s, 0], // 6: footR
  ];

  const dt0 = 1 / 60;
  // Add dramatic angular spin impulse so limbs windmill authentically
  const spin = (vx >= 0 ? 1 : -1) * 10;
  const nodes: RagdollNode[] = rawOffsets.map(([ox, oy], idx) => {
    const px = x + ox;
    const py = y + oy;
    const leverY = oy + 28 * s;
    const ivx = vx + leverY * spin * 0.22 + (idx % 2 === 0 ? 35 : -35);
    const ivy = vy - ox * spin * 0.18 - 40;
    return {
      x: px,
      y: py,
      oldX: px - ivx * dt0,
      oldY: py - ivy * dt0,
    };
  });

  const sticks: RagdollStick[] = [
    { a: 0, b: 1, length: 12 * s }, // neck
    { a: 1, b: 2, length: 20 * s }, // spine
    { a: 1, b: 3, length: 19 * s }, // left arm
    { a: 1, b: 4, length: 19 * s }, // right arm
    { a: 2, b: 5, length: 24 * s }, // left leg
    { a: 2, b: 6, length: 24 * s }, // right leg
    { a: 0, b: 2, length: 31 * s }, // soft posture brace
  ];

  return {
    id: nextRagdollId++,
    nodes,
    sticks,
    bodyColor,
    scarfColor,
    headStyle,
    scale: s,
    life: 2.6,
    maxLife: 2.6,
  };
}

/**
 * Integrates Verlet joints, solves stick distance constraints, and bounces off platforms.
 */
export function stepRagdoll(body: RagdollBody, dt: number, platforms: Platform[]): void {
  body.life -= dt;
  const gravity = 1520 * dt * dt;
  const damping = 0.992;

  for (const n of body.nodes) {
    const vx = (n.x - n.oldX) * damping;
    const vy = (n.y - n.oldY) * damping;
    n.oldX = n.x;
    n.oldY = n.y;
    n.x += vx;
    n.y += vy + gravity;
  }

  // Constraint relaxation + platform bounce (3 iterations for crisp stick rigidity)
  for (let iter = 0; iter < 3; iter++) {
    for (const st of body.sticks) {
      const na = body.nodes[st.a];
      const nb = body.nodes[st.b];
      const dx = nb.x - na.x;
      const dy = nb.y - na.y;
      const dist = Math.hypot(dx, dy) || 0.001;
      const diff = (st.length - dist) / dist;
      const ox = dx * diff * 0.5;
      const oy = dy * diff * 0.5;
      na.x -= ox;
      na.y -= oy;
      nb.x += ox;
      nb.y += oy;
    }

    for (const n of body.nodes) {
      for (const p of platforms) {
        if (p.broken || p.kind === 'hazard' || p.kind === 'boost') continue;
        if (n.x >= p.x && n.x <= p.x + p.w) {
          if (n.oldY <= p.y + 8 && n.y >= p.y && n.y <= p.y + Math.max(24, p.h)) {
            const vx = n.x - n.oldX;
            const vy = n.y - n.oldY;
            n.y = p.y;
            n.oldY = p.y + vy * 0.42; // Bouncy cartoon floor rebound!
            n.oldX = n.x - vx * 0.78;
          }
        }
      }
    }
  }
}
