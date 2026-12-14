export type ParticleKind = 'dust' | 'spark' | 'ring' | 'ink' | 'star';

export interface Particle {
  active: boolean;
  kind: ParticleKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  rotation: number;
  vRot: number;
  gravity: number;
}

const POOL_CAPACITY = 260;

export class ParticlePool {
  public readonly items: Particle[];
  private cursor = 0;

  constructor() {
    this.items = new Array<Particle>(POOL_CAPACITY);
    for (let i = 0; i < POOL_CAPACITY; i++) {
      this.items[i] = {
        active: false,
        kind: 'dust',
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        size: 4,
        life: 0,
        maxLife: 0.4,
        color: '#141418',
        rotation: 0,
        vRot: 0,
        gravity: 0,
      };
    }
  }

  public clear(): void {
    for (let i = 0; i < POOL_CAPACITY; i++) {
      this.items[i].active = false;
    }
  }

  public spawn(
    kind: ParticleKind,
    x: number,
    y: number,
    vx: number,
    vy: number,
    size: number,
    maxLife: number,
    color: string,
    gravity = 0,
  ): void {
    const p = this.items[this.cursor];
    this.cursor = (this.cursor + 1) % POOL_CAPACITY;
    p.active = true;
    p.kind = kind;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.size = size;
    p.life = maxLife;
    p.maxLife = maxLife;
    p.color = color;
    p.rotation = Math.random() * Math.PI * 2;
    p.vRot = (Math.random() - 0.5) * 10;
    p.gravity = gravity;
  }

  public emitDust(x: number, y: number, count: number, dirX = 0): void {
    for (let i = 0; i < count; i++) {
      const vx = dirX * (60 + Math.random() * 90) + (Math.random() - 0.5) * 110;
      const vy = -25 - Math.random() * 85;
      this.spawn('dust', x + (Math.random() - 0.5) * 12, y, vx, vy, 5 + Math.random() * 6, 0.26 + Math.random() * 0.16, '#8C8578', -40);
    }
  }

  public emitHitBurst(x: number, y: number, color: string, heavy: boolean): void {
    this.spawn('ring', x, y, 0, 0, heavy ? 16 : 10, heavy ? 0.26 : 0.18, color, 0);
    const count = heavy ? 18 : 9;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const speed = (heavy ? 220 : 140) + Math.random() * (heavy ? 320 : 180);
      this.spawn(
        i % 3 === 0 ? 'star' : 'spark',
        x,
        y,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed,
        heavy ? 6 + Math.random() * 5 : 4 + Math.random() * 3,
        0.22 + Math.random() * 0.2,
        i % 2 === 0 ? color : '#141418',
        heavy ? 320 : 180,
      );
    }
  }

  public emitExplosion(x: number, y: number): void {
    this.spawn('ring', x, y, 0, 0, 26, 0.34, '#E11D48', 0);
    this.spawn('ring', x, y, 0, 0, 14, 0.24, '#141418', 0);
    for (let i = 0; i < 24; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 120 + Math.random() * 440;
      this.spawn(
        i % 4 === 0 ? 'star' : i % 2 === 0 ? 'ink' : 'spark',
        x,
        y,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed - 80,
        5 + Math.random() * 8,
        0.3 + Math.random() * 0.28,
        i % 3 === 0 ? '#F59E0B' : i % 3 === 1 ? '#E11D48' : '#141418',
        620,
      );
    }
  }

  public emitInkSplash(x: number, y: number, color: string): void {
    for (let i = 0; i < 14; i++) {
      const angle = -Math.PI * Math.random();
      const speed = 90 + Math.random() * 240;
      this.spawn('ink', x, y, Math.cos(angle) * speed, Math.sin(angle) * speed, 4 + Math.random() * 5, 0.32 + Math.random() * 0.2, color, 720);
    }
  }

  public update(dt: number): void {
    for (let i = 0; i < POOL_CAPACITY; i++) {
      const p = this.items[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rotation += p.vRot * dt;
      if (p.kind === 'dust') {
        p.vx *= 0.92;
        p.vy *= 0.92;
        p.size += 14 * dt;
      } else if (p.kind === 'ring') {
        p.size += 260 * dt;
      }
    }
  }
}
