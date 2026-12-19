export type ParticleKind = 'dust' | 'spark' | 'ring' | 'ink' | 'ink_drop' | 'star';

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

const POOL_CAPACITY = 360;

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

  public countActive(kind?: ParticleKind): number {
    let n = 0;
    for (let i = 0; i < POOL_CAPACITY; i++) {
      const p = this.items[i];
      if (p.active && (!kind || p.kind === kind)) n++;
    }
    return n;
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

  /**
   * Expressive notebook-animation jump, double-jump, wall-jump & landing dust + ink flicks.
   */
  public emitJumpDust(
    x: number,
    y: number,
    variant: 'ground' | 'double' | 'wall' | 'land',
    dirX = 0,
    inkColor = '#141418',
    strength = 1,
  ): void {
    const s = Math.max(0.7, Math.min(1.8, strength));

    if (variant === 'ground') {
      // Twin lateral paper-dust plumes kicking outward from takeoff feet
      for (let side = -1; side <= 1; side += 2) {
        for (let i = 0; i < 3; i++) {
          const vx = side * (65 + Math.random() * 95) + dirX * 35;
          const vy = -18 - Math.random() * 55;
          this.spawn(
            'dust',
            x + side * (4 + Math.random() * 8),
            y - 2,
            vx,
            vy,
            (5 + Math.random() * 4.5) * s,
            0.28 + Math.random() * 0.14,
            '#8C8578',
            -35,
          );
        }
      }
      // Crisp fountain-pen ink droplets flicking off takeoff
      for (let i = 0; i < 4; i++) {
        const vx = (Math.random() - 0.5) * 170 + dirX * 50;
        const vy = -70 - Math.random() * 110;
        this.spawn(
          'ink_drop',
          x + (Math.random() - 0.5) * 12,
          y - 3,
          vx,
          vy,
          2.6 + Math.random() * 2.2,
          0.26 + Math.random() * 0.14,
          i % 2 === 0 ? '#141418' : inkColor,
          680,
        );
      }
      return;
    }

    if (variant === 'double') {
      // Air-step shock ring + swirling dust puffs + ink flicks
      this.spawn('ring', x, y - 4, 0, 12, 8, 0.2, inkColor, 0);
      for (let i = 0; i < 6; i++) {
        const angle = (Math.PI * 2 * i) / 6 + (Math.random() - 0.5) * 0.3;
        const speed = 75 + Math.random() * 75;
        this.spawn(
          'dust',
          x + Math.cos(angle) * 6,
          y - 4,
          Math.cos(angle) * speed,
          Math.sin(angle) * speed * 0.45 + 25,
          4.5 + Math.random() * 4,
          0.24 + Math.random() * 0.12,
          '#8C8578',
          -20,
        );
      }
      for (let i = 0; i < 5; i++) {
        const vx = (Math.random() - 0.5) * 210;
        const vy = 40 + Math.random() * 120;
        this.spawn(
          'ink_drop',
          x + (Math.random() - 0.5) * 14,
          y - 4,
          vx,
          vy,
          2.5 + Math.random() * 2.2,
          0.28 + Math.random() * 0.14,
          i % 2 === 0 ? inkColor : '#141418',
          560,
        );
      }
      return;
    }

    if (variant === 'wall') {
      // Directional dust & ink scrape bursting away from the wall
      const pushDir = dirX || 1;
      for (let i = 0; i < 6; i++) {
        const vx = pushDir * (70 + Math.random() * 140);
        const vy = -90 + (Math.random() - 0.5) * 140;
        this.spawn(
          'dust',
          x - pushDir * 6,
          y - 22 + (Math.random() - 0.5) * 16,
          vx,
          vy,
          4.5 + Math.random() * 4.5,
          0.25 + Math.random() * 0.14,
          '#8C8578',
          -20,
        );
      }
      for (let i = 0; i < 5; i++) {
        const vx = pushDir * (110 + Math.random() * 170);
        const vy = -110 + (Math.random() - 0.5) * 150;
        this.spawn(
          'ink_drop',
          x - pushDir * 6,
          y - 24 + (Math.random() - 0.5) * 12,
          vx,
          vy,
          2.6 + Math.random() * 2.4,
          0.28 + Math.random() * 0.14,
          i % 2 === 0 ? '#141418' : inkColor,
          640,
        );
      }
      return;
    }

    // Hard / standard landing impact dust + ink bounce
    const dustPerSide = s > 1.25 ? 4 : 3;
    for (let side = -1; side <= 1; side += 2) {
      for (let i = 0; i < dustPerSide; i++) {
        const vx = side * (85 + Math.random() * 135) * s;
        const vy = (-16 - Math.random() * 58) * s;
        this.spawn(
          'dust',
          x + side * (5 + Math.random() * 8),
          y - 2,
          vx,
          vy,
          (5.2 + Math.random() * 4.8) * s,
          0.28 + Math.random() * 0.18,
          '#8C8578',
          -30,
        );
      }
    }
    const inkCount = s > 1.25 ? 6 : 3;
    for (let i = 0; i < inkCount; i++) {
      const vx = (Math.random() - 0.5) * 230 * s;
      const vy = (-80 - Math.random() * 145) * s;
      this.spawn(
        'ink_drop',
        x + (Math.random() - 0.5) * 14,
        y - 2,
        vx,
        vy,
        (2.4 + Math.random() * 2.4) * Math.min(1.3, s),
        0.28 + Math.random() * 0.16,
        i % 2 === 0 ? '#141418' : inkColor,
        740,
      );
    }
    if (s > 1.3) {
      this.spawn('ring', x, y - 2, 0, 0, 9, 0.2, '#8C8578', 0);
    }
  }

  /**
   * Directional ink-splatter & dust shockwave for heavy melee hits, finishers, Shoryuken & bombs.
   */
  public emitHeavyInkImpact(
    x: number,
    y: number,
    accentColor: string,
    inkColor = '#141418',
    dirX = 0,
    intensity = 1,
  ): void {
    const scale = Math.max(0.85, Math.min(1.65, intensity));
    // Double expanding shockwave ring
    this.spawn('ring', x, y, 0, 0, 14 * scale, 0.26, accentColor, 0);
    this.spawn('ring', x, y, 0, 0, 8 * scale, 0.2, '#141418', 0);

    // Directional fountain-pen ink droplets spraying in the knockback cone + radial splashes
    const inkDrops = Math.round(14 * scale);
    for (let i = 0; i < inkDrops; i++) {
      const spread =
        dirX !== 0 && i < inkDrops * 0.72
          ? (dirX > 0 ? 0 : Math.PI) + (Math.random() - 0.5) * 1.45
          : Math.random() * Math.PI * 2;
      const speed = (170 + Math.random() * 340) * scale;
      this.spawn(
        'ink_drop',
        x + (Math.random() - 0.5) * 10,
        y + (Math.random() - 0.5) * 10,
        Math.cos(spread) * speed,
        Math.sin(spread) * speed - 75,
        (3.2 + Math.random() * 4.2) * Math.min(1.3, scale),
        0.3 + Math.random() * 0.24,
        i % 3 === 0 ? accentColor : inkColor,
        760,
      );
    }

    // Billowing shockwave dust puffs around the heavy impact point
    const dustCount = Math.round(7 * scale);
    for (let i = 0; i < dustCount; i++) {
      const a = (Math.PI * 2 * i) / dustCount + (Math.random() - 0.5) * 0.4;
      const speed = (65 + Math.random() * 130) * scale;
      this.spawn(
        'dust',
        x + Math.cos(a) * 8,
        y + Math.sin(a) * 8,
        Math.cos(a) * speed + dirX * 65,
        Math.sin(a) * speed - 25,
        (5.5 + Math.random() * 5.5) * Math.min(1.35, scale),
        0.3 + Math.random() * 0.2,
        '#8C8578',
        -25,
      );
    }
  }

  public emitHitBurst(x: number, y: number, color: string, heavy: boolean): void {
    this.spawn('ring', x, y, 0, 0, heavy ? 16 : 10, heavy ? 0.26 : 0.18, color, 0);
    const count = heavy ? 16 : 9;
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
    const flecks = heavy ? 6 : 4;
    for (let i = 0; i < flecks; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 110 + Math.random() * 190;
      this.spawn(
        'ink_drop',
        x,
        y,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed - 40,
        2.6 + Math.random() * 2.4,
        0.24 + Math.random() * 0.16,
        i % 2 === 0 ? '#141418' : color,
        660,
      );
    }
  }

  public emitExplosion(x: number, y: number): void {
    this.spawn('ring', x, y, 0, 0, 26, 0.34, '#E11D48', 0);
    this.spawn('ring', x, y, 0, 0, 14, 0.24, '#141418', 0);
    for (let i = 0; i < 22; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 120 + Math.random() * 440;
      this.spawn(
        i % 4 === 0 ? 'star' : i % 2 === 0 ? 'ink_drop' : 'spark',
        x,
        y,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed - 80,
        5 + Math.random() * 7,
        0.3 + Math.random() * 0.28,
        i % 3 === 0 ? '#F59E0B' : i % 3 === 1 ? '#E11D48' : '#141418',
        640,
      );
    }
    for (let i = 0; i < 10; i++) {
      const a = (Math.PI * 2 * i) / 10 + (Math.random() - 0.5) * 0.3;
      const speed = 70 + Math.random() * 150;
      this.spawn(
        'dust',
        x + Math.cos(a) * 10,
        y + Math.sin(a) * 10,
        Math.cos(a) * speed,
        Math.sin(a) * speed - 40,
        7 + Math.random() * 7,
        0.38 + Math.random() * 0.22,
        '#8C8578',
        -35,
      );
    }
  }

  public emitInkSplash(x: number, y: number, color: string): void {
    for (let i = 0; i < 16; i++) {
      const angle = -Math.PI * Math.random();
      const speed = 100 + Math.random() * 260;
      this.spawn(
        i % 2 === 0 ? 'ink_drop' : 'ink',
        x,
        y,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed,
        3.8 + Math.random() * 4.8,
        0.32 + Math.random() * 0.22,
        i % 3 === 0 ? '#141418' : color,
        720,
      );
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
      if (p.kind === 'ink_drop') {
        p.rotation = Math.atan2(p.vy, p.vx);
        p.vx *= 0.985;
      } else {
        p.rotation += p.vRot * dt;
      }
      if (p.kind === 'dust') {
        p.vx *= 0.91;
        p.vy *= 0.91;
        p.size += 16 * dt;
      } else if (p.kind === 'ring') {
        p.size += 265 * dt;
      }
    }
  }
}
