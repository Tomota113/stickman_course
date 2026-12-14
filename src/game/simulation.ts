import { ATTACK_SPECS, PHYSICS, STICKMAN_APPEARANCES, TRAP_POOL } from './constants';
import { ParticlePool } from './particles';
import { buildTrack } from './tracks';
import type {
  ActiveTrap,
  AIArchetype,
  AttackKind,
  CombatCallout,
  GameMode,
  InputState,
  LobbyPlayer,
  MatchType,
  NetworkRacerSync,
  Platform,
  RacerState,
  RaceSummary,
  SmearArc,
  TrackDefinition,
  TrackId,
  TrapKind,
} from './types';

export interface SimulationCallbacks {
  onSound?: (
    kind:
      | 'jump'
      | 'double_jump'
      | 'dash'
      | 'swing'
      | 'hit_light'
      | 'hit_heavy'
      | 'trap_place'
      | 'spring'
      | 'snap'
      | 'explosion'
      | 'pickup'
      | 'countdown'
      | 'go'
      | 'victory',
  ) => void;
  onNetworkHit?: (payload: {
    targetId: string;
    attackerId: string;
    vx: number;
    vy: number;
    stun: number;
    damage: number;
    heavy: boolean;
    callout: string;
  }) => void;
  onNetworkTrapSpawn?: (trap: ActiveTrap) => void;
  onNetworkTrapTrigger?: (trapId: string, victimId: string) => void;
  onNetworkFinish?: (finishTime: number) => void;
  onRaceFinished?: (summary: RaceSummary) => void;
}

export interface SimulationConfig {
  mode: GameMode;
  matchType?: MatchType;
  trackId: TrackId;
  demoMode?: boolean;
  localPlayerId?: string;
  localPlayerName?: string;
  localColorIndex?: number;
  onlinePlayers?: LobbyPlayer[];
  fillWithBots?: boolean;
  callbacks?: SimulationCallbacks;
}

export function createEmptyInput(): InputState {
  return {
    left: false,
    right: false,
    up: false,
    down: false,
    jumpPressed: false,
    jumpHeld: false,
    attackPressed: false,
    trapPressed: false,
    dashPressed: false,
  };
}

function createScarfNodes(x: number, y: number) {
  return Array.from({ length: 6 }, (_, i) => ({ x: x - i * 6, y: y - 40 }));
}

function createRacer(opts: {
  id: string;
  name: string;
  colorIndex: number;
  isHuman: boolean;
  isRemote: boolean;
  controlSlot: 0 | 1 | -1;
  aiArchetype: AIArchetype | null;
  x: number;
  y: number;
  facing?: 1 | -1;
  startingTrap: TrapKind;
}): RacerState {
  return {
    id: opts.id,
    name: opts.name,
    colorIndex: opts.colorIndex % STICKMAN_APPEARANCES.length,
    isHuman: opts.isHuman,
    isRemote: opts.isRemote,
    controlSlot: opts.controlSlot,
    aiArchetype: opts.aiArchetype,

    x: opts.x,
    y: opts.y,
    vx: 0,
    vy: 0,
    facing: opts.facing ?? 1,

    onGround: true,
    wallSlideDir: 0,
    coyoteTimer: PHYSICS.COYOTE_TIME,
    jumpBufferTimer: 0,
    jumpsRemaining: 2,

    sliding: false,
    slideTimer: 0,

    dashTimer: 0,
    dashCooldown: 0,
    dashDirX: opts.facing ?? 1,

    attackKind: null,
    attackTimer: 0,
    attackDuration: 0,
    attackHitIds: [],
    comboStep: 0,
    comboResetTimer: 0,
    attackCooldown: 0,
    attackBufferTimer: 0,

    heldTrap: opts.startingTrap,
    trapRegenTimer: 0,

    stunTimer: 0,
    slipTimer: 0,
    rootTimer: 0,
    invulnTimer: 0,
    hitFlashTimer: 0,
    koTimer: 0,
    respawnX: opts.x,
    respawnY: opts.y,

    hp: 100,
    maxHp: 100,
    stocks: 3,
    eliminated: false,
    kosScored: 0,
    lastHitById: null,
    lastHitTimer: 0,

    runCycle: 0,
    squashX: 1,
    squashY: 1,
    spinAngle: 0,
    scarf: createScarfNodes(opts.x, opts.y),
    afterimages: [],

    finished: false,
    finishTime: null,
    rank: 1,
    hitsLanded: 0,
    trapsHit: 0,
    kosTaken: 0,
  };
}

export function chooseAttackKind(racer: RacerState, input: InputState): AttackKind {
  if (!racer.onGround) return 'flying_kick';
  if (racer.sliding) return 'slide_kick';
  if (input.up) return 'uppercut';
  if (racer.comboStep === 0) return 'jab';
  if (racer.comboStep === 1) return 'cross';
  return 'spin_kick';
}

export function computeRankings(
  racers: RacerState[],
  trackLength: number,
  matchType: MatchType = 'race',
): RacerState[] {
  if (matchType === 'arena') {
    return [...racers].sort((a, b) => {
      if (a.eliminated !== b.eliminated) return a.eliminated ? 1 : -1;
      if (a.stocks !== b.stocks) return b.stocks - a.stocks;
      if (a.kosScored !== b.kosScored) return b.kosScored - a.kosScored;
      if (a.hp !== b.hp) return b.hp - a.hp;
      return b.hitsLanded - a.hitsLanded;
    });
  }
  return [...racers].sort((a, b) => {
    if (a.finished && b.finished) {
      return (a.finishTime ?? 9999) - (b.finishTime ?? 9999);
    }
    if (a.finished) return -1;
    if (b.finished) return 1;
    const progA = Math.max(0, a.x / trackLength);
    const progB = Math.max(0, b.x / trackLength);
    return progB - progA;
  });
}

export class GameSimulation {
  public readonly mode: GameMode;
  public readonly matchType: MatchType;
  public readonly demoMode: boolean;
  public track: TrackDefinition;
  public racers: RacerState[] = [];
  public traps: ActiveTrap[] = [];
  public callouts: CombatCallout[] = [];
  public smears: SmearArc[] = [];
  public particles: ParticlePool;

  public elapsedTime = 0;
  public raceTime = 0;
  public arenaTimeLimit = 90;
  public countdownTimer = 2.6;
  public lastCountdownInt = 4;
  public raceStarted = false;
  public raceEnded = false;

  public hitstopTimer = 0;
  public impactFlashTimer = 0;
  public impactFocusX = 0;
  public impactFocusY = 0;
  public trauma = 0;

  public cameraX = 0;
  public cameraY = 240;
  public cameraZoom = 1;

  private callbacks: SimulationCallbacks;
  private nextCalloutId = 1;
  private nextTrapSeq = 1;
  private finishGraceTimer = 0;
  private remoteTargets = new Map<string, NetworkRacerSync>();

  constructor(config: SimulationConfig) {
    this.mode = config.mode;
    this.demoMode = Boolean(config.demoMode);
    this.callbacks = config.callbacks ?? {};
    this.track = buildTrack(config.trackId);
    this.matchType = config.matchType ?? (this.track.isArena ? 'arena' : 'race');
    this.particles = new ParticlePool();

    if (this.demoMode) {
      this.countdownTimer = 0;
      this.raceStarted = true;
    }

    this.setupRacers(config);
    if (this.matchType === 'arena' && this.track.arenaBounds) {
      this.cameraX = (this.track.arenaBounds.minX + this.track.arenaBounds.maxX) * 0.5;
      this.cameraY = 290;
      this.cameraZoom = 0.92;
    } else {
      this.cameraX = this.track.spawnX + 180;
      this.cameraY = this.track.spawnY - 40;
    }
  }

  private getSpawnPoint(slotIndex: number): { x: number; y: number; facing: 1 | -1 } {
    if (this.matchType === 'arena' && this.track.arenaSpawns && this.track.arenaSpawns.length > 0) {
      const sp = this.track.arenaSpawns[slotIndex % this.track.arenaSpawns.length];
      const centerX = this.track.arenaBounds
        ? (this.track.arenaBounds.minX + this.track.arenaBounds.maxX) * 0.5
        : 550;
      return { x: sp.x, y: sp.y, facing: sp.x < centerX ? 1 : -1 };
    }
    return {
      x: this.track.spawnX + slotIndex * 36,
      y: this.track.spawnY,
      facing: 1,
    };
  }

  private setupRacers(config: SimulationConfig): void {

    if (this.demoMode) {
      const botNames = ['Encre', 'Rouge', 'Cobalt', 'Émeraude'];
      const archetypes: AIArchetype[] = ['sprinteur', 'bagarreur', 'piegeur', 'bagarreur'];
      for (let i = 0; i < 4; i++) {
        const sp = this.getSpawnPoint(i);
        this.racers.push(
          createRacer({
            id: `demo_${i}`,
            name: botNames[i],
            colorIndex: i,
            isHuman: false,
            isRemote: false,
            controlSlot: -1,
            aiArchetype: archetypes[i],
            x: sp.x,
            y: sp.y,
            facing: sp.facing,
            startingTrap: TRAP_POOL[i % TRAP_POOL.length],
          }),
        );
      }
      return;
    }

    if (this.mode === 'online' && config.onlinePlayers && config.onlinePlayers.length > 0) {
      config.onlinePlayers.forEach((p, idx) => {
        const isLocal = p.id === config.localPlayerId;
        const sp = this.getSpawnPoint(idx);
        this.racers.push(
          createRacer({
            id: p.id,
            name: p.name,
            colorIndex: p.colorIndex,
            isHuman: true,
            isRemote: !isLocal,
            controlSlot: isLocal ? 0 : -1,
            aiArchetype: null,
            x: sp.x,
            y: sp.y,
            facing: sp.facing,
            startingTrap: TRAP_POOL[idx % TRAP_POOL.length],
          }),
        );
      });

      if (config.fillWithBots !== false) {
        const usedColors = new Set(this.racers.map((r) => r.colorIndex));
        const archetypes: AIArchetype[] = ['sprinteur', 'bagarreur', 'piegeur'];
        const botLabels = ['Bot Chrono', 'Bot Bagarre', 'Bot Piège'];
        let botIdx = 0;
        while (this.racers.length < 4) {
          let color = 0;
          while (usedColors.has(color) && color < 5) color++;
          usedColors.add(color);
          const sp = this.getSpawnPoint(this.racers.length);
          this.racers.push(
            createRacer({
              id: `bot_${botIdx}`,
              name: botLabels[botIdx % botLabels.length],
              colorIndex: color % 5,
              isHuman: false,
              isRemote: false,
              controlSlot: -1,
              aiArchetype: archetypes[botIdx % archetypes.length],
              x: sp.x,
              y: sp.y,
              facing: sp.facing,
              startingTrap: TRAP_POOL[(botIdx + 1) % TRAP_POOL.length],
            }),
          );
          botIdx++;
        }
      }
      return;
    }

    if (this.mode === 'local2p') {
      const p1Color = config.localColorIndex ?? 0;
      const p2Color = (p1Color + 1) % 5;
      const sp0 = this.getSpawnPoint(0);
      const sp1 = this.getSpawnPoint(1);
      this.racers.push(
        createRacer({
          id: 'p1',
          name: config.localPlayerName || 'Joueur 1',
          colorIndex: p1Color,
          isHuman: true,
          isRemote: false,
          controlSlot: 0,
          aiArchetype: null,
          x: sp0.x,
          y: sp0.y,
          facing: sp0.facing,
          startingTrap: this.matchType === 'arena' ? 'shuriken' : 'bomb',
        }),
      );
      this.racers.push(
        createRacer({
          id: 'p2',
          name: 'Joueur 2',
          colorIndex: p2Color,
          isHuman: true,
          isRemote: false,
          controlSlot: 1,
          aiArchetype: null,
          x: sp1.x,
          y: sp1.y,
          facing: sp1.facing,
          startingTrap: this.matchType === 'arena' ? 'bomb' : 'bear_trap',
        }),
      );
      const botArchetypes: AIArchetype[] = ['bagarreur', 'piegeur'];
      const botNames = ['Cobalt IA', 'Émeraude IA'];
      for (let i = 0; i < 2; i++) {
        const sp = this.getSpawnPoint(i + 2);
        this.racers.push(
          createRacer({
            id: `bot_${i}`,
            name: botNames[i],
            colorIndex: (p1Color + 2 + i) % 5,
            isHuman: false,
            isRemote: false,
            controlSlot: -1,
            aiArchetype: botArchetypes[i],
            x: sp.x,
            y: sp.y,
            facing: sp.facing,
            startingTrap: TRAP_POOL[(i + 2) % TRAP_POOL.length],
          }),
        );
      }
      return;
    }

    // Default Solo vs 3 distinct AI archetypes
    const playerColor = config.localColorIndex ?? 0;
    const sp0 = this.getSpawnPoint(0);
    this.racers.push(
      createRacer({
        id: config.localPlayerId || 'p1',
        name: config.localPlayerName || 'Toi',
        colorIndex: playerColor,
        isHuman: true,
        isRemote: false,
        controlSlot: 0,
        aiArchetype: null,
        x: sp0.x,
        y: sp0.y,
        facing: sp0.facing,
        startingTrap: this.matchType === 'arena' ? 'shuriken' : 'bomb',
      }),
    );

    const aiRoster: Array<{ name: string; archetype: AIArchetype; trap: TrapKind }> = [
      { name: 'Éclair', archetype: 'sprinteur', trap: this.matchType === 'arena' ? 'shuriken' : 'spring' },
      { name: 'Cogneur', archetype: 'bagarreur', trap: 'bomb' },
      { name: 'Finaud', archetype: 'piegeur', trap: 'bear_trap' },
    ];

    aiRoster.forEach((bot, i) => {
      const sp = this.getSpawnPoint(i + 1);
      this.racers.push(
        createRacer({
          id: `bot_${i}`,
          name: bot.name,
          colorIndex: (playerColor + 1 + i) % 5,
          isHuman: false,
          isRemote: false,
          controlSlot: -1,
          aiArchetype: bot.archetype,
          x: sp.x,
          y: sp.y,
          facing: sp.facing,
          startingTrap: bot.trap,
        }),
      );
    });
  }

  public getPrimaryRacer(): RacerState {
    return this.racers.find((r) => r.controlSlot === 0) ?? this.racers[0];
  }

  public applyRemoteState(fromId: string, state: NetworkRacerSync): void {
    this.remoteTargets.set(fromId, state);
  }

  public applyNetworkHit(payload: {
    targetId: string;
    attackerId: string;
    vx: number;
    vy: number;
    stun: number;
    damage: number;
    heavy: boolean;
    callout: string;
  }): void {
    const target = this.racers.find((r) => r.id === payload.targetId);
    const attacker = this.racers.find((r) => r.id === payload.attackerId);
    if (!target || target.invulnTimer > 0 || target.eliminated) return;

    target.vx = payload.vx;
    target.vy = payload.vy;
    target.stunTimer = Math.max(target.stunTimer, payload.stun);
    target.hitFlashTimer = 0.08;
    target.onGround = false;
    target.attackKind = null;
    target.lastHitById = payload.attackerId;
    target.lastHitTimer = 4.0;
    if (attacker) attacker.hitsLanded += 1;

    if (this.matchType === 'arena') {
      target.hp = Math.max(0, target.hp - (payload.damage || 16));
      if (target.hp <= 0) {
        this.triggerKO(target, 'K.O.!');
      }
    }

    this.triggerImpactJuice(target.x, target.y - 30, payload.heavy, payload.callout, '#E11D48');
  }

  public addNetworkTrap(trap: ActiveTrap): void {
    if (this.traps.some((t) => t.id === trap.id)) return;
    this.traps.push({ ...trap });
    this.callbacks.onSound?.('trap_place');
  }

  public applyNetworkTrapTrigger(trapId: string, victimId: string): void {
    const trap = this.traps.find((t) => t.id === trapId);
    const victim = this.racers.find((r) => r.id === victimId);
    if (!trap || trap.triggered) return;
    this.resolveTrapEffect(trap, victim ?? null, false);
  }

  public applyNetworkFinish(playerId: string, finishTime: number): void {
    const racer = this.racers.find((r) => r.id === playerId);
    if (racer && !racer.finished) {
      racer.finished = true;
      racer.finishTime = finishTime;
    }
  }

  public exportLocalSync(): NetworkRacerSync | null {
    const me = this.racers.find((r) => r.controlSlot === 0);
    if (!me) return null;
    return {
      id: me.id,
      x: me.x,
      y: me.y,
      vx: me.vx,
      vy: me.vy,
      facing: me.facing,
      onGround: me.onGround,
      sliding: me.sliding,
      dashTimer: me.dashTimer,
      attackKind: me.attackKind,
      attackTimer: me.attackTimer,
      attackDuration: me.attackDuration,
      stunTimer: me.stunTimer,
      slipTimer: me.slipTimer,
      rootTimer: me.rootTimer,
      koTimer: me.koTimer,
      hp: me.hp,
      stocks: me.stocks,
      eliminated: me.eliminated,
      kosScored: me.kosScored,
      heldTrap: me.heldTrap,
      runCycle: me.runCycle,
      finished: me.finished,
      finishTime: me.finishTime,
      hitsLanded: me.hitsLanded,
      trapsHit: me.trapsHit,
    };
  }

  public step(rawDt: number, playerInputs: [InputState, InputState]): void {
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    this.elapsedTime += dt;

    // Visual effects always tick in real dt even during hitstop
    this.trauma = Math.max(0, this.trauma - dt * 2.4);
    this.impactFlashTimer = Math.max(0, this.impactFlashTimer - dt);
    this.particles.update(dt);
    this.updateCalloutsAndSmears(dt);

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.updateCamera(dt);
      return;
    }

    // Countdown before race starts
    if (!this.raceStarted) {
      this.countdownTimer -= dt;
      const ceilVal = Math.ceil(this.countdownTimer);
      if (ceilVal < this.lastCountdownInt && ceilVal > 0) {
        this.lastCountdownInt = ceilVal;
        this.callbacks.onSound?.('countdown');
      }
      if (this.countdownTimer <= 0) {
        this.raceStarted = true;
        this.countdownTimer = 0;
        this.callbacks.onSound?.('go');
        const goX =
          this.matchType === 'arena' && this.track.arenaBounds
            ? (this.track.arenaBounds.minX + this.track.arenaBounds.maxX) * 0.5
            : this.track.spawnX + 120;
        const goY = this.matchType === 'arena' ? 220 : this.track.spawnY - 90;
        this.spawnCallout(this.matchType === 'arena' ? 'BAGARRE!!' : 'GO!!', goX, goY, '#E11D48', 1.45);
      }
      this.updatePlatforms(dt);
      for (const r of this.racers) {
        this.updateScarf(r, dt);
      }
      this.updateCamera(dt);
      return;
    }

    if (!this.raceEnded) {
      this.raceTime += dt;
    }

    this.updatePlatforms(dt);
    this.updateCrates(dt);

    // Step each racer
    for (const racer of this.racers) {
      if (racer.eliminated && racer.koTimer <= 0) continue;

      if (racer.isRemote) {
        this.interpolateRemoteRacer(racer, dt);
        this.updateScarf(racer, dt);
        continue;
      }

      const input =
        racer.controlSlot === 0
          ? playerInputs[0]
          : racer.controlSlot === 1
            ? playerInputs[1]
            : this.computeAIInput(racer);

      this.stepRacer(racer, input, dt);
      this.updateScarf(racer, dt);
    }

    // Resolve melee combat hits
    this.resolveCombatHits();

    // Update & resolve traps
    this.updateTraps(dt);

    // Update rankings
    const ordered = computeRankings(this.racers, this.track.length, this.matchType);
    ordered.forEach((r, idx) => {
      r.rank = idx + 1;
    });

    // Demo loop resets smoothly
    if (this.demoMode) {
      if (this.matchType === 'arena') {
        const alive = this.racers.filter((r) => !r.eliminated);
        if (alive.length <= 1) {
          for (let i = 0; i < this.racers.length; i++) {
            const r = this.racers[i];
            const sp = this.getSpawnPoint(i);
            r.x = sp.x;
            r.y = sp.y;
            r.vx = 0;
            r.vy = 0;
            r.facing = sp.facing;
            r.hp = r.maxHp;
            r.stocks = 3;
            r.eliminated = false;
            r.koTimer = 0;
            r.scarf = createScarfNodes(r.x, r.y);
          }
          this.traps = [];
        }
      } else {
        const leader = ordered[0];
        if (leader && leader.x > this.track.length - 180) {
          for (let i = 0; i < this.racers.length; i++) {
            const r = this.racers[i];
            const sp = this.getSpawnPoint(i);
            r.x = sp.x;
            r.y = sp.y;
            r.vx = 0;
            r.vy = 0;
            r.finished = false;
            r.finishTime = null;
            r.scarf = createScarfNodes(r.x, r.y);
          }
          this.traps = [];
        }
      }
      this.updateCamera(dt);
      return;
    }

    // Check end condition
    if (!this.raceEnded) {
      if (this.matchType === 'arena') {
        const alive = this.racers.filter((r) => !r.eliminated);
        const timeUp = this.raceTime >= this.arenaTimeLimit;
        if (alive.length <= 1 || timeUp) {
          this.finishGraceTimer += dt;
          if (this.finishGraceTimer >= 0.7 || timeUp) {
            this.finalizeRace();
          }
        }
      } else {
        const humans = this.racers.filter((r) => r.isHuman && !r.isRemote);
        const allLocalHumansFinished = humans.length > 0 && humans.every((h) => h.finished);
        const anyFinished = this.racers.some((r) => r.finished);

        if (allLocalHumansFinished) {
          this.finishGraceTimer += dt;
          if (this.finishGraceTimer >= 0.65) {
            this.finalizeRace();
          }
        } else if (anyFinished) {
          // Give trailing humans 8 seconds after a bot/rival finishes before closing
          this.finishGraceTimer += dt;
          if (this.finishGraceTimer >= 8.0) {
            this.finalizeRace();
          }
        }
      }
    }

    this.updateCamera(dt);
  }

  private finalizeRace(): void {
    if (this.raceEnded) return;
    this.raceEnded = true;
    const ordered = computeRankings(this.racers, this.track.length, this.matchType);
    ordered.forEach((r, i) => {
      r.rank = i + 1;
    });
    const summary: RaceSummary = {
      trackId: this.track.id,
      mode: this.mode,
      matchType: this.matchType,
      duration: this.raceTime,
      winnerId: ordered[0]?.id ?? '',
      rankings: ordered.map((r) => ({
        id: r.id,
        name: r.name,
        colorIndex: r.colorIndex,
        isHuman: r.isHuman,
        rank: r.rank,
        finishTime: r.finishTime,
        progress: Math.min(1, Math.max(0, r.x / this.track.length)),
        hitsLanded: r.hitsLanded,
        trapsHit: r.trapsHit,
        kosScored: r.kosScored,
        stocks: r.stocks,
      })),
      isNewRecord: false,
      bestTime: null,
    };
    this.callbacks.onSound?.('victory');
    this.callbacks.onRaceFinished?.(summary);
  }

  private updatePlatforms(_dt: number): void {
    for (const p of this.track.platforms) {
      if (!p.moveAxis || !p.moveAmp || !p.moveSpeed) continue;
      const offset = Math.sin(this.elapsedTime * p.moveSpeed + (p.movePhase ?? 0)) * p.moveAmp;
      if (p.moveAxis === 'x') {
        p.x = p.baseX + offset;
      } else {
        p.y = p.baseY + offset;
      }
    }
  }

  private updateCrates(dt: number): void {
    for (const c of this.track.crates) {
      if (c.respawnTimer > 0) {
        c.respawnTimer = Math.max(0, c.respawnTimer - dt);
        continue;
      }
      for (const r of this.racers) {
        if (r.koTimer > 0 || r.eliminated) continue;
        const dx = r.x - c.x;
        const dy = r.y - 28 - c.y;
        if (dx * dx + dy * dy < 34 * 34) {
          c.respawnTimer = this.matchType === 'arena' ? 4.5 : 6.5;
          const nextTrap = TRAP_POOL[Math.floor((this.elapsedTime * 17 + r.x) % TRAP_POOL.length)];
          r.heldTrap = nextTrap;
          r.trapRegenTimer = 0;
          this.particles.emitHitBurst(c.x, c.y, '#F59E0B', false);
          if (r.isHuman && !r.isRemote) {
            this.callbacks.onSound?.('pickup');
          }
          break;
        }
      }
    }
  }

  private interpolateRemoteRacer(racer: RacerState, dt: number): void {
    const target = this.remoteTargets.get(racer.id);
    if (!target) return;
    const lerpFactor = Math.min(1, dt * 16);
    racer.x += (target.x - racer.x) * lerpFactor;
    racer.y += (target.y - racer.y) * lerpFactor;
    racer.vx = target.vx;
    racer.vy = target.vy;
    racer.facing = target.facing;
    racer.onGround = target.onGround;
    racer.sliding = target.sliding;
    racer.dashTimer = target.dashTimer;
    racer.attackKind = target.attackKind;
    racer.attackTimer = target.attackTimer;
    racer.attackDuration = target.attackDuration;
    racer.stunTimer = target.stunTimer;
    racer.slipTimer = target.slipTimer;
    racer.rootTimer = target.rootTimer;
    racer.koTimer = target.koTimer;
    racer.hp = target.hp;
    racer.stocks = target.stocks;
    racer.eliminated = target.eliminated;
    racer.kosScored = target.kosScored;
    racer.heldTrap = target.heldTrap;
    racer.runCycle = target.runCycle;
    racer.finished = target.finished;
    racer.finishTime = target.finishTime;
    racer.hitsLanded = target.hitsLanded;
    racer.trapsHit = target.trapsHit;
    racer.hitFlashTimer = Math.max(0, racer.hitFlashTimer - dt);
  }

  private stepRacer(r: RacerState, input: InputState, dt: number): void {
    // Decrement timers
    r.coyoteTimer = Math.max(0, r.coyoteTimer - dt);
    r.jumpBufferTimer = Math.max(0, r.jumpBufferTimer - dt);
    r.attackBufferTimer = Math.max(0, r.attackBufferTimer - dt);
    r.dashCooldown = Math.max(0, r.dashCooldown - dt);
    r.attackCooldown = Math.max(0, r.attackCooldown - dt);
    r.comboResetTimer = Math.max(0, r.comboResetTimer - dt);
    r.invulnTimer = Math.max(0, r.invulnTimer - dt);
    r.hitFlashTimer = Math.max(0, r.hitFlashTimer - dt);
    r.stunTimer = Math.max(0, r.stunTimer - dt);
    r.slipTimer = Math.max(0, r.slipTimer - dt);
    r.rootTimer = Math.max(0, r.rootTimer - dt);
    r.lastHitTimer = Math.max(0, r.lastHitTimer - dt);
    if (r.lastHitTimer <= 0) r.lastHitById = null;

    // Damp squash and stretch back toward 1
    r.squashX += (1 - r.squashX) * Math.min(1, dt * 14);
    r.squashY += (1 - r.squashY) * Math.min(1, dt * 14);

    // Update afterimages
    for (let i = r.afterimages.length - 1; i >= 0; i--) {
      r.afterimages[i].alpha -= dt * 4.5;
      if (r.afterimages[i].alpha <= 0) r.afterimages.splice(i, 1);
    }

    // Regenerate a trap slowly if player has none
    if (!r.heldTrap && !r.finished && !r.eliminated) {
      r.trapRegenTimer += dt;
      const regenTarget = this.matchType === 'arena' ? PHYSICS.TRAP_REGEN_TIME * 0.72 : PHYSICS.TRAP_REGEN_TIME;
      if (r.trapRegenTimer >= regenTarget) {
        r.trapRegenTimer = 0;
        r.heldTrap = TRAP_POOL[Math.floor((this.elapsedTime * 11 + r.colorIndex) % TRAP_POOL.length)];
      }
    }

    // Handle KO tumble & respawn transition
    if (r.koTimer > 0) {
      r.koTimer -= dt;
      r.vy += PHYSICS.GRAVITY * dt;
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      r.spinAngle += dt * 14;
      if (r.koTimer <= 0) {
        if (this.matchType === 'arena' && r.eliminated) {
          r.koTimer = 0;
          return;
        }
        if (this.matchType === 'arena' && this.track.arenaSpawns && this.track.arenaSpawns.length > 0) {
          const sp = this.track.arenaSpawns[Math.floor((this.elapsedTime * 7 + r.colorIndex) % this.track.arenaSpawns.length)];
          r.x = sp.x;
          r.y = sp.y - 36;
          r.hp = r.maxHp;
        } else {
          r.x = r.respawnX;
          r.y = r.respawnY;
        }
        r.vx = 0;
        r.vy = -120;
        r.stunTimer = 0;
        r.slipTimer = 0;
        r.rootTimer = 0;
        r.spinAngle = 0;
        r.invulnTimer = this.matchType === 'arena' ? 1.6 : 1.25;
        this.particles.emitDust(r.x, r.y, 8, 0);
      }
      return;
    }

    if (r.comboResetTimer <= 0) {
      r.comboStep = 0;
    }

    // Input buffers
    if (input.jumpPressed) r.jumpBufferTimer = PHYSICS.JUMP_BUFFER;
    if (input.attackPressed) r.attackBufferTimer = PHYSICS.ATTACK_BUFFER;

    // If finished, coast gently and celebrate
    if (r.finished) {
      r.vx *= Math.pow(0.05, dt);
      r.vy = Math.min(PHYSICS.MAX_FALL, r.vy + PHYSICS.GRAVITY * dt);
      this.moveAndCollide(r, dt, false);
      return;
    }

    const canControl = r.stunTimer <= 0 && r.rootTimer <= 0 && r.slipTimer <= 0;

    // Trap deployment
    if (canControl && input.trapPressed && r.heldTrap) {
      this.deployTrap(r, r.heldTrap);
      r.heldTrap = null;
      r.trapRegenTimer = 0;
    }

    // Dash trigger
    if (canControl && input.dashPressed && r.dashCooldown <= 0 && r.dashTimer <= 0) {
      const dir = input.right ? 1 : input.left ? -1 : r.facing;
      r.facing = dir;
      r.dashDirX = dir;
      r.dashTimer = PHYSICS.DASH_DURATION;
      r.dashCooldown = PHYSICS.DASH_COOLDOWN;
      r.vx = dir * PHYSICS.DASH_SPEED;
      r.vy = 0;
      r.squashX = 1.32;
      r.squashY = 0.72;
      this.particles.emitDust(r.x, r.y - 12, 6, -dir);
      if (r.isHuman) this.callbacks.onSound?.('dash');
    }

    // Attack trigger
    if (canControl && r.attackBufferTimer > 0 && !r.attackKind && r.attackCooldown <= 0) {
      const kind = chooseAttackKind(r, input);
      const spec = ATTACK_SPECS[kind];
      r.attackKind = kind;
      r.attackDuration = spec.duration;
      r.attackTimer = spec.duration;
      r.attackHitIds = [];
      r.attackBufferTimer = 0;
      r.attackCooldown = spec.cooldown;

      if (kind === 'jab' || kind === 'cross' || kind === 'spin_kick') {
        r.comboStep = (r.comboStep + 1) % 3;
        r.comboResetTimer = 0.75;
      }

      // Forward lunge impulse for snappy martial-arts animation feel
      if (kind === 'flying_kick') {
        r.vx = r.facing * Math.max(Math.abs(r.vx), 460);
        r.vy = Math.min(r.vy, -120);
      } else if (kind === 'uppercut') {
        r.vy = -340;
        r.onGround = false;
      } else if (kind === 'spin_kick') {
        r.vx += r.facing * 170;
      } else {
        r.vx += r.facing * 95;
      }

      // Create signature Flash-animation crescent smear arc
      const appearance = STICKMAN_APPEARANCES[r.colorIndex];
      const baseAngle = r.facing === 1 ? -0.9 : Math.PI - 0.9;
      this.smears.push({
        x: r.x + r.facing * 16,
        y: r.y - 30,
        radius: spec.heavy ? 48 : 36,
        startAngle: baseAngle,
        endAngle: baseAngle + (r.facing === 1 ? 1.9 : -1.9),
        color: spec.heavy ? appearance.scarfColor : appearance.bodyColor,
        life: 0.14,
        maxLife: 0.14,
        thickness: spec.heavy ? 9 : 6,
      });

      if (r.isHuman) this.callbacks.onSound?.('swing');
    }

    // Update active attack
    if (r.attackKind) {
      r.attackTimer -= dt;
      if (r.attackTimer <= 0) {
        r.attackKind = null;
        r.attackTimer = 0;
      }
    }

    // Sliding trigger
    if (canControl && r.onGround && input.down && Math.abs(r.vx) > 150 && !r.sliding && r.dashTimer <= 0) {
      r.sliding = true;
      r.slideTimer = PHYSICS.SLIDE_DURATION;
      r.vx = Math.sign(r.vx) * Math.max(Math.abs(r.vx), PHYSICS.SLIDE_SPEED);
      r.squashX = 1.28;
      r.squashY = 0.68;
      this.particles.emitDust(r.x, r.y, 4, -Math.sign(r.vx));
    }

    if (r.sliding) {
      r.slideTimer -= dt;
      if (r.slideTimer <= 0 || !r.onGround) {
        r.sliding = false;
      }
    }

    // Movement integration
    if (r.dashTimer > 0) {
      r.dashTimer -= dt;
      r.vx = r.dashDirX * PHYSICS.DASH_SPEED;
      r.vy = 0;
      if (Math.floor(this.elapsedTime * 60) % 2 === 0) {
        this.pushAfterimage(r);
      }
    } else if (r.rootTimer > 0) {
      r.vx = 0;
      r.vy = Math.min(PHYSICS.MAX_FALL, r.vy + PHYSICS.GRAVITY * dt);
    } else if (r.slipTimer > 0) {
      // Uncontrollable banana/ink spin slide
      r.spinAngle += dt * 16 * r.facing;
      r.vx *= Math.pow(0.65, dt);
      r.vy = Math.min(PHYSICS.MAX_FALL, r.vy + PHYSICS.GRAVITY * dt);
    } else if (r.stunTimer > 0) {
      r.spinAngle += dt * 11 * Math.sign(r.vx || 1);
      r.vx *= Math.pow(0.45, dt);
      r.vy = Math.min(PHYSICS.MAX_FALL, r.vy + PHYSICS.GRAVITY * dt);
    } else {
      r.spinAngle = 0;
      const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      if (moveDir !== 0) {
        r.facing = moveDir as 1 | -1;
        const accel = r.onGround ? PHYSICS.RUN_ACCEL : PHYSICS.AIR_ACCEL;
        if (!r.sliding) {
          r.vx += moveDir * accel * dt;
          if (Math.abs(r.vx) > PHYSICS.RUN_MAX_SPEED && Math.sign(r.vx) === moveDir) {
            // Preserve momentum smoothly when boosted above max speed
            r.vx += (moveDir * PHYSICS.RUN_MAX_SPEED - r.vx) * Math.min(1, dt * 3.5);
          }
        }
      } else {
        const friction = r.onGround ? (r.sliding ? 620 : PHYSICS.GROUND_FRICTION) : PHYSICS.AIR_DRAG;
        if (Math.abs(r.vx) <= friction * dt) {
          r.vx = 0;
        } else {
          r.vx -= Math.sign(r.vx) * friction * dt;
        }
      }

      // Jump execution (ground/coyote, wall-jump, or double-jump)
      if (r.jumpBufferTimer > 0) {
        if (r.coyoteTimer > 0) {
          r.vy = -PHYSICS.JUMP_SPEED;
          r.onGround = false;
          r.coyoteTimer = 0;
          r.jumpBufferTimer = 0;
          r.jumpsRemaining = 1;
          r.sliding = false;
          r.squashX = 0.82;
          r.squashY = 1.22;
          this.particles.emitDust(r.x, r.y, 5, -r.facing);
          if (r.isHuman) this.callbacks.onSound?.('jump');
        } else if (r.wallSlideDir !== 0) {
          r.vx = -r.wallSlideDir * PHYSICS.WALL_JUMP_X;
          r.vy = -PHYSICS.WALL_JUMP_Y;
          r.facing = (-r.wallSlideDir) as 1 | -1;
          r.wallSlideDir = 0;
          r.jumpBufferTimer = 0;
          r.jumpsRemaining = 1;
          r.squashX = 0.8;
          r.squashY = 1.22;
          this.particles.emitDust(r.x, r.y - 24, 6, r.facing);
          if (r.isHuman) this.callbacks.onSound?.('jump');
        } else if (r.jumpsRemaining > 0) {
          r.vy = -PHYSICS.DOUBLE_JUMP_SPEED;
          r.jumpsRemaining -= 1;
          r.jumpBufferTimer = 0;
          r.sliding = false;
          r.squashX = 0.84;
          r.squashY = 1.18;
          this.particles.emitDust(r.x, r.y, 6, 0);
          this.pushAfterimage(r);
          if (r.isHuman) this.callbacks.onSound?.('double_jump');
        }
      }

      // Variable jump height cut when jump released early while ascending
      if (!input.jumpHeld && r.vy < -220) {
        r.vy *= 0.84;
      }

      // Apply gravity (clamped on wall slide)
      r.vy += PHYSICS.GRAVITY * dt;
      if (r.wallSlideDir !== 0 && r.vy > PHYSICS.WALL_SLIDE_MAX_FALL) {
        r.vy = PHYSICS.WALL_SLIDE_MAX_FALL;
      } else if (r.vy > PHYSICS.MAX_FALL) {
        r.vy = PHYSICS.MAX_FALL;
      }
    }

    const wasOnGround = r.onGround;
    const dropThrough = input.down && input.jumpPressed;
    this.moveAndCollide(r, dt, dropThrough);

    // Landing squash & dust
    if (!wasOnGround && r.onGround) {
      r.squashX = 1.24;
      r.squashY = 0.78;
      this.particles.emitDust(r.x, r.y, 5, 0);
    }

    // Distance-synced run cycle (no skating!)
    if (r.onGround && Math.abs(r.vx) > 20 && !r.sliding) {
      r.runCycle += Math.abs(r.vx) * dt * 0.042;
    }

    // Update checkpoints (race mode)
    if (this.matchType === 'race') {
      for (const cp of this.track.checkpoints) {
        if (r.x >= cp.x && cp.x > r.respawnX) {
          r.respawnX = cp.x;
          r.respawnY = cp.y;
        }
      }
    }

    // Pit / Ring-out KO check
    const bounds = this.track.arenaBounds;
    if (
      this.matchType === 'arena' &&
      bounds &&
      (r.x < bounds.minX - 160 || r.x > bounds.maxX + 160 || r.y > this.track.deathY)
    ) {
      this.triggerKO(r, 'ÉJECTÉ!');
    } else if (r.y > this.track.deathY) {
      this.triggerKO(r, 'CHUTE!');
    }

    // Finish line check (race mode only)
    if (this.matchType === 'race' && !r.finished && r.x >= this.track.length) {
      r.finished = true;
      r.finishTime = this.raceTime;
      this.spawnCallout('ARRIVÉE!', r.x, r.y - 78, '#059669', 1.3);
      this.particles.emitHitBurst(r.x, r.y - 36, '#059669', true);
      if (r.controlSlot === 0 && this.mode === 'online') {
        this.callbacks.onNetworkFinish?.(this.raceTime);
      }
    }
  }

  private moveAndCollide(r: RacerState, dt: number, dropThrough: boolean): void {
    const halfW = PHYSICS.PLAYER_WIDTH / 2;
    const height = r.sliding ? PHYSICS.PLAYER_SLIDE_HEIGHT : PHYSICS.PLAYER_HEIGHT;

    // Horizontal move
    r.x += r.vx * dt;
    r.wallSlideDir = 0;

    for (const p of this.track.platforms) {
      if (p.kind === 'oneway' || p.kind === 'boost' || p.kind === 'bounce' || p.kind === 'hazard') continue;
      if (r.y > p.y + 4 && r.y - height < p.y + p.h - 4) {
        if (r.x + halfW > p.x && r.x - halfW < p.x + p.w) {
          if (r.vx > 0) {
            r.x = p.x - halfW;
            r.vx = 0;
            if (!r.onGround) r.wallSlideDir = 1;
          } else if (r.vx < 0) {
            r.x = p.x + p.w + halfW;
            r.vx = 0;
            if (!r.onGround) r.wallSlideDir = -1;
          }
        }
      }
    }

    // Vertical move
    const prevY = r.y;
    r.y += r.vy * dt;
    r.onGround = false;

    for (const p of this.track.platforms) {
      if (r.x + halfW <= p.x + 2 || r.x - halfW >= p.x + p.w - 2) continue;

      if (p.kind === 'hazard') {
        if (r.y > p.y + 2 && r.y - height < p.y + p.h && r.invulnTimer <= 0) {
          this.triggerKO(r, 'AÏE!');
          return;
        }
        continue;
      }

      if (p.kind === 'boost') {
        if (r.y >= p.y - 4 && r.y <= p.y + p.h + 10) {
          r.vx = Math.max(r.vx, 680);
          r.squashX = 1.28;
          r.squashY = 0.78;
          this.particles.emitDust(r.x, r.y, 4, -1);
          this.pushAfterimage(r);
        }
        continue;
      }

      if (p.kind === 'bounce') {
        if (r.vy >= 0 && prevY <= p.y + 16 && r.y >= p.y) {
          r.y = p.y;
          r.vy = -820;
          r.onGround = false;
          r.jumpsRemaining = 1;
          r.squashX = 0.74;
          r.squashY = 1.34;
          this.particles.emitHitBurst(r.x, p.y, '#2563EB', false);
          if (r.isHuman) this.callbacks.onSound?.('spring');
        }
        continue;
      }

      if (p.kind === 'oneway') {
        if (!dropThrough && r.vy >= 0 && prevY <= p.y + 12 && r.y >= p.y) {
          r.y = p.y;
          r.vy = 0;
          r.onGround = true;
          r.coyoteTimer = PHYSICS.COYOTE_TIME;
          r.jumpsRemaining = 2;
        }
        continue;
      }

      // Solid or wall top/bottom collision
      if (r.vy >= 0 && prevY <= p.y + 16 && r.y >= p.y) {
        r.y = p.y;
        r.vy = 0;
        r.onGround = true;
        r.coyoteTimer = PHYSICS.COYOTE_TIME;
        r.jumpsRemaining = 2;
      } else if (r.vy < 0 && prevY - height >= p.y + p.h - 16 && r.y - height <= p.y + p.h) {
        r.y = p.y + p.h + height;
        r.vy = 0;
      }
    }
  }

  private resolveCombatHits(): void {
    for (const attacker of this.racers) {
      if (!attacker.attackKind || attacker.koTimer > 0 || attacker.eliminated || attacker.isRemote) continue;
      const spec = ATTACK_SPECS[attacker.attackKind];
      const elapsed = attacker.attackDuration - attacker.attackTimer;
      if (elapsed < spec.activeStart || elapsed > spec.activeEnd) continue;

      const hitCenterX = attacker.x + attacker.facing * (spec.reachX * 0.55);
      const hitCenterY = attacker.y - 30;

      for (const target of this.racers) {
        if (target.id === attacker.id || target.koTimer > 0 || target.eliminated || target.invulnTimer > 0) continue;
        if (attacker.attackHitIds.includes(target.id)) continue;

        const dx = Math.abs(target.x - hitCenterX);
        const dy = Math.abs(target.y - 28 - hitCenterY);
        if (dx <= spec.reachX * 0.65 && dy <= spec.reachY) {
          attacker.attackHitIds.push(target.id);
          attacker.hitsLanded += 1;

          // Stick Fight style knockback scales up as HP drops in Arena mode!
          const kbScale =
            this.matchType === 'arena'
              ? 1 + (1 - Math.max(0, target.hp - spec.damage) / target.maxHp) * 0.68
              : 1;
          const knockVx = attacker.facing * spec.knockX * kbScale;
          const knockVy = spec.knockY * (this.matchType === 'arena' ? 1.08 : 1);

          if (!target.isRemote) {
            target.vx = knockVx;
            target.vy = knockVy;
            target.stunTimer = spec.stun;
            target.hitFlashTimer = 0.08;
            target.onGround = false;
            target.attackKind = null;
            target.sliding = false;
            target.squashX = 0.72;
            target.squashY = 1.3;
            target.lastHitById = attacker.id;
            target.lastHitTimer = 4.0;

            if (this.matchType === 'arena') {
              target.hp = Math.max(0, target.hp - spec.damage);
              if (target.hp <= 0) {
                this.triggerKO(target, 'K.O.!');
              }
            }
          }

          const impactX = (attacker.x + target.x) * 0.5;
          const impactY = target.y - 32;
          const color = STICKMAN_APPEARANCES[attacker.colorIndex].accentColor;
          this.triggerImpactJuice(impactX, impactY, spec.heavy, spec.callout, color);

          if (this.mode === 'online' && attacker.controlSlot === 0) {
            this.callbacks.onNetworkHit?.({
              targetId: target.id,
              attackerId: attacker.id,
              vx: knockVx,
              vy: knockVy,
              stun: spec.stun,
              damage: spec.damage,
              heavy: spec.heavy,
              callout: spec.callout,
            });
          }
        }
      }
    }
  }

  public deployTrap(owner: RacerState, kind: TrapKind): ActiveTrap {
    const id = `${owner.id}_t_${this.nextTrapSeq++}`;
    let vx = 0;
    let vy = 0;
    let x = owner.x - owner.facing * 24;
    let y = owner.y - 6;

    if (kind === 'shuriken') {
      // High-velocity flat ink shuriken straight ahead!
      x = owner.x + owner.facing * 22;
      y = owner.y - 32;
      vx = owner.facing * 760;
      vy = 0;
    } else if (kind === 'bomb') {
      // Throw bomb forward in a snappy parabolic arc!
      x = owner.x + owner.facing * 20;
      y = owner.y - 34;
      vx = owner.facing * (410 + Math.max(0, owner.vx * owner.facing) * 0.45);
      vy = -340;
    } else if (kind === 'spring') {
      x = owner.x - owner.facing * 18;
      y = owner.y - 4;
      vx = -owner.facing * 60;
      vy = -80;
    } else {
      // Bear trap & ink slick drop directly behind or slightly ahead
      x = owner.x - owner.facing * 22;
      y = owner.y - 4;
      vx = -owner.facing * 45;
      vy = -60;
    }

    const trap: ActiveTrap = {
      id,
      kind,
      ownerId: owner.id,
      x,
      y,
      vx,
      vy,
      grounded: false,
      armTimer: kind === 'shuriken' ? 0.03 : kind === 'bomb' ? 0.15 : 0.28,
      fuseTimer: kind === 'bomb' ? 1.05 : 0,
      lifeTimer: kind === 'shuriken' ? 1.4 : kind === 'bomb' ? 2.5 : 14,
      triggered: false,
      triggerAnim: 0,
    };

    this.traps.push(trap);
    if (owner.isHuman && !owner.isRemote) {
      this.callbacks.onSound?.(kind === 'shuriken' ? 'swing' : 'trap_place');
      if (this.mode === 'online' && owner.controlSlot === 0) {
        this.callbacks.onNetworkTrapSpawn?.(trap);
      }
    }
    return trap;
  }

  private updateTraps(dt: number): void {
    for (let i = this.traps.length - 1; i >= 0; i--) {
      const t = this.traps[i];
      t.lifeTimer -= dt;
      t.armTimer = Math.max(0, t.armTimer - dt);

      if (t.triggered) {
        t.triggerAnim += dt;
        if (t.triggerAnim > 0.55) {
          this.traps.splice(i, 1);
        }
        continue;
      }

      if (t.lifeTimer <= 0) {
        this.traps.splice(i, 1);
        continue;
      }

      // Physics for thrown traps
      if (t.kind === 'shuriken') {
        t.x += t.vx * dt;
        // Stop shuriken if it hits a solid wall
        let hitWall = false;
        for (const p of this.track.platforms) {
          if (p.kind !== 'solid' && p.kind !== 'wall') continue;
          if (t.x >= p.x && t.x <= p.x + p.w && t.y >= p.y && t.y <= p.y + p.h) {
            hitWall = true;
            break;
          }
        }
        if (hitWall) {
          this.particles.emitDust(t.x, t.y, 4, -Math.sign(t.vx));
          this.traps.splice(i, 1);
          continue;
        }
      } else if (!t.grounded) {
        t.vy += PHYSICS.GRAVITY * 0.78 * dt;
        const prevY = t.y;
        t.x += t.vx * dt;
        t.y += t.vy * dt;

        for (const p of this.track.platforms) {
          if (p.kind === 'boost' || p.kind === 'hazard') continue;
          if (t.x >= p.x && t.x <= p.x + p.w && t.vy >= 0 && prevY <= p.y + 12 && t.y >= p.y) {
            t.y = p.y;
            if (t.kind === 'bomb' && Math.abs(t.vy) > 160) {
              t.vy = -t.vy * 0.42;
              t.vx *= 0.62;
            } else {
              t.vy = 0;
              t.vx = 0;
              t.grounded = true;
            }
          }
        }
      }

      // Bomb ticking fuse detonation
      if (t.kind === 'bomb') {
        t.fuseTimer -= dt;
        if (t.fuseTimer <= 0) {
          this.resolveTrapEffect(t, null, true);
          continue;
        }
      }

      // Racer collision with armed traps
      if (t.armTimer > 0) continue;
      for (const r of this.racers) {
        if (r.koTimer > 0 || r.eliminated || r.invulnTimer > 0) continue;
        // Owner doesn't immediately step on own bear trap, ink slick, or shuriken
        if (r.id === t.ownerId && (t.kind === 'bear_trap' || t.kind === 'ink_slick' || t.kind === 'shuriken')) continue;

        const hitDist = t.kind === 'bomb' ? 30 : t.kind === 'shuriken' ? 24 : 28;
        const dx = Math.abs(r.x - t.x);
        const dy = Math.abs(r.y - (t.kind === 'shuriken' ? 28 : 16) - t.y);
        if (dx < hitDist && dy < 30) {
          this.resolveTrapEffect(t, r, true);
          break;
        }
      }
    }
  }

  private resolveTrapEffect(trap: ActiveTrap, victim: RacerState | null, emitNetwork: boolean): void {
    if (trap.triggered) return;
    trap.triggered = true;
    trap.triggerAnim = 0;

    const owner = this.racers.find((r) => r.id === trap.ownerId);

    if (trap.kind === 'bomb') {
      this.particles.emitExplosion(trap.x, trap.y - 10);
      this.triggerImpactJuice(trap.x, trap.y - 12, true, 'BOUM!', '#EA580C');
      this.callbacks.onSound?.('explosion');
      for (const r of this.racers) {
        if (r.koTimer > 0 || r.eliminated || r.invulnTimer > 0 || r.isRemote) continue;
        const dx = r.x - trap.x;
        const dy = r.y - 26 - trap.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 135) {
          const dir = dx >= 0 ? 1 : -1;
          r.vx = dir * 560;
          r.vy = -480;
          r.stunTimer = 0.72;
          r.hitFlashTimer = 0.1;
          r.onGround = false;
          if (owner && owner.id !== r.id) {
            owner.trapsHit += 1;
            r.lastHitById = owner.id;
            r.lastHitTimer = 4.0;
          }
          if (this.matchType === 'arena') {
            r.hp = Math.max(0, r.hp - 28);
            if (r.hp <= 0) this.triggerKO(r, 'K.O.!');
          }
        }
      }
    } else if (victim) {
      if (owner && owner.id !== victim.id) {
        owner.trapsHit += 1;
        victim.lastHitById = owner.id;
        victim.lastHitTimer = 4.0;
      }

      if (trap.kind === 'shuriken') {
        const dir = Math.sign(trap.vx) || 1;
        victim.vx = dir * 420;
        victim.vy = -240;
        victim.stunTimer = 0.34;
        victim.hitFlashTimer = 0.08;
        victim.onGround = false;
        this.triggerImpactJuice(trap.x, trap.y, false, 'ZING!', '#E11D48');
        if (this.matchType === 'arena') {
          victim.hp = Math.max(0, victim.hp - 18);
          if (victim.hp <= 0) this.triggerKO(victim, 'K.O.!');
        }
      } else if (trap.kind === 'bear_trap') {
        victim.vx = 0;
        victim.rootTimer = 1.2;
        victim.hitFlashTimer = 0.08;
        this.particles.emitHitBurst(trap.x, trap.y - 8, '#B91C1C', false);
        this.spawnCallout('CRAC!', trap.x, trap.y - 54, '#B91C1C', 1.2);
        this.callbacks.onSound?.('snap');
        this.trauma = Math.min(1, this.trauma + 0.35);
        if (this.matchType === 'arena') {
          victim.hp = Math.max(0, victim.hp - 16);
          if (victim.hp <= 0) this.triggerKO(victim, 'K.O.!');
        }
      } else if (trap.kind === 'spring') {
        victim.vy = -790;
        victim.vx = -victim.facing * 260;
        victim.onGround = false;
        victim.jumpsRemaining = 1;
        victim.squashX = 0.72;
        victim.squashY = 1.38;
        this.particles.emitHitBurst(trap.x, trap.y - 8, '#2563EB', false);
        this.spawnCallout('BOING!', trap.x, trap.y - 56, '#2563EB', 1.15);
        this.callbacks.onSound?.('spring');
      } else if (trap.kind === 'ink_slick') {
        victim.slipTimer = 0.9;
        victim.vx = victim.facing * 360;
        victim.vy = -180;
        this.particles.emitInkSplash(trap.x, trap.y, '#141418');
        this.spawnCallout('GLISSE!', trap.x, trap.y - 52, '#141418', 1.1);
        this.callbacks.onSound?.('hit_light');
      }
    }

    if (emitNetwork && this.mode === 'online' && victim) {
      this.callbacks.onNetworkTrapTrigger?.(trap.id, victim.id);
    }
  }

  private triggerKO(r: RacerState, label: string): void {
    if (r.koTimer > 0 || r.eliminated) return;
    r.koTimer = 0.55;
    r.kosTaken += 1;
    r.vx = -r.facing * 180;
    r.vy = -420;
    r.attackKind = null;

    if (this.matchType === 'arena') {
      if (r.lastHitById && r.lastHitTimer > 0 && r.lastHitById !== r.id) {
        const killer = this.racers.find((k) => k.id === r.lastHitById);
        if (killer) killer.kosScored += 1;
      }
      r.stocks = Math.max(0, r.stocks - 1);
      if (r.stocks <= 0) {
        r.eliminated = true;
      }
      this.impactFlashTimer = 0.06;
      this.impactFocusX = r.x;
      this.impactFocusY = Math.min(r.y - 24, this.track.deathY - 60);
      this.hitstopTimer = 0.05;
    }

    this.particles.emitInkSplash(r.x, Math.min(r.y, this.track.deathY - 40), STICKMAN_APPEARANCES[r.colorIndex].bodyColor);
    this.spawnCallout(label, r.x, Math.min(r.y - 40, this.track.deathY - 90), '#E11D48', 1.35);
    this.trauma = Math.min(1, this.trauma + 0.5);
    if (r.isHuman && !r.isRemote) {
      this.callbacks.onSound?.('hit_heavy');
    }
  }

  private triggerImpactJuice(x: number, y: number, heavy: boolean, callout: string, color: string): void {
    this.particles.emitHitBurst(x, y, color, heavy);
    this.spawnCallout(callout, x, y - 34, color, heavy ? 1.35 : 1.0);
    if (heavy) {
      this.hitstopTimer = 0.055;
      this.impactFlashTimer = 0.055;
      this.impactFocusX = x;
      this.impactFocusY = y;
      this.trauma = Math.min(1, this.trauma + 0.58);
      this.callbacks.onSound?.('hit_heavy');
    } else {
      this.hitstopTimer = 0.024;
      this.trauma = Math.min(1, this.trauma + 0.24);
      this.callbacks.onSound?.('hit_light');
    }
  }

  private spawnCallout(text: string, x: number, y: number, color: string, scale = 1): void {
    this.callouts.push({
      id: this.nextCalloutId++,
      text,
      x,
      y,
      vy: -65,
      color,
      life: 0.65,
      maxLife: 0.65,
      scale,
      rotation: (Math.random() - 0.5) * 0.28,
    });
  }

  private pushAfterimage(r: RacerState): void {
    r.afterimages.push({
      x: r.x,
      y: r.y,
      facing: r.facing,
      pose: r.attackKind ?? (r.dashTimer > 0 ? 'dash' : 'jump'),
      alpha: 0.42,
      color: STICKMAN_APPEARANCES[r.colorIndex].accentColor,
      armAngle: r.dashTimer > 0 ? 0.2 : -0.6,
      legPhase: r.runCycle,
    });
    if (r.afterimages.length > 5) r.afterimages.shift();
  }

  private updateCalloutsAndSmears(dt: number): void {
    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.life -= dt;
      c.y += c.vy * dt;
      c.vy *= 0.92;
      if (c.life <= 0) this.callouts.splice(i, 1);
    }
    for (let i = this.smears.length - 1; i >= 0; i--) {
      const s = this.smears[i];
      s.life -= dt;
      if (s.life <= 0) this.smears.splice(i, 1);
    }
  }

  private updateScarf(r: RacerState, dt: number): void {
    const neckX = r.x + (r.sliding ? r.facing * 8 : r.facing * 2);
    const neckY = r.y - (r.sliding ? 22 : 40);
    r.scarf[0].x = neckX;
    r.scarf[0].y = neckY;

    const windX = -r.facing * 120 - r.vx * 0.22;
    const flutter = Math.sin(this.elapsedTime * 18 + r.colorIndex * 2) * 35;

    for (let i = 1; i < r.scarf.length; i++) {
      const prev = r.scarf[i - 1];
      const curr = r.scarf[i];
      curr.x += windX * dt;
      curr.y += (flutter * (i / r.scarf.length) + 40) * dt;
      const dx = curr.x - prev.x;
      const dy = curr.y - prev.y;
      const dist = Math.hypot(dx, dy) || 1;
      const segLen = 6.5;
      curr.x = prev.x + (dx / dist) * segLen;
      curr.y = prev.y + (dy / dist) * segLen;
    }
  }

  public computeAIInput(r: RacerState): InputState {
    if (this.matchType === 'arena') {
      return this.computeArenaAIInput(r);
    }

    const input = createEmptyInput();
    input.right = true;
    input.jumpHeld = true;

    const archetype = r.aiArchetype ?? 'sprinteur';

    // Look ahead for gaps, walls, low slide beams, and hazards
    const probeX = r.x + 68;
    let groundAhead = false;
    let wallAhead = false;
    let lowBeamAhead = false;
    let hazardAhead = false;

    for (const p of this.track.platforms) {
      if (p.kind === 'hazard' && probeX > p.x - 36 && r.x < p.x + p.w + 10 && Math.abs(r.y - p.y) < 40) {
        hazardAhead = true;
      }
      if (p.kind === 'wall' && p.x > r.x && p.x - r.x < 75 && r.y - 30 > p.y && r.y - 30 < p.y + p.h) {
        wallAhead = true;
      }
      if (
        p.kind === 'solid' &&
        p.h <= 50 &&
        p.x > r.x - 10 &&
        p.x - r.x < 90 &&
        p.y + p.h < r.y - 24 &&
        p.y + p.h > r.y - 68
      ) {
        lowBeamAhead = true;
      }
      if ((p.kind === 'solid' || p.kind === 'oneway' || p.kind === 'bounce') && probeX >= p.x && probeX <= p.x + p.w && p.y >= r.y - 20 && p.y <= r.y + 160) {
        groundAhead = true;
      }
    }

    if (lowBeamAhead && r.onGround) {
      input.down = true;
    }

    if ((!groundAhead && r.onGround) || hazardAhead || wallAhead) {
      input.jumpPressed = true;
    }

    if (r.wallSlideDir !== 0) {
      input.jumpPressed = true;
      if (r.wallSlideDir === 1) {
        input.left = true;
        input.right = false;
      }
    }

    if (!r.onGround && r.vy > 190 && r.jumpsRemaining > 0 && !groundAhead) {
      input.jumpPressed = true;
    }

    // Find closest rival
    let nearestRival: RacerState | null = null;
    let nearestDist = Infinity;
    for (const other of this.racers) {
      if (other.id === r.id || other.koTimer > 0) continue;
      const d = Math.hypot(other.x - r.x, other.y - r.y);
      if (d < nearestDist) {
        nearestDist = d;
        nearestRival = other;
      }
    }

    // 3 Distinct Archetype Policies:
    if (archetype === 'sprinteur') {
      // Aggressive dasher & upper-route jumper
      if (r.dashCooldown <= 0 && r.onGround && groundAhead && !hazardAhead) {
        input.dashPressed = true;
      }
      if (nearestRival && nearestDist < 58 && nearestRival.x > r.x - 10) {
        input.attackPressed = true;
      }
      if (r.heldTrap && nearestRival && nearestDist < 190 && nearestRival.x < r.x) {
        input.trapPressed = true;
      }
    } else if (archetype === 'bagarreur') {
      // Brawler: actively hunts nearby opponents for flying kicks & uppercuts
      if (nearestRival && nearestDist < 150) {
        if (nearestRival.x < r.x - 18 && nearestDist < 88) {
          input.left = true;
          input.right = false;
        }
        if (nearestDist < 76) {
          if (nearestRival.y < r.y - 22) input.up = true;
          input.attackPressed = true;
        } else if (r.dashCooldown <= 0 && nearestRival.x > r.x + 40) {
          input.dashPressed = true;
        }
      }
      if (
        (r.heldTrap === 'bomb' || r.heldTrap === 'shuriken') &&
        nearestRival &&
        nearestRival.x > r.x + 80 &&
        nearestRival.x < r.x + 320
      ) {
        input.trapPressed = true;
      }
    } else {
      // Piégeur (Trapper): seeks trap crates, drops bear traps & ink slicks, lobs bombs ahead
      for (const c of this.track.crates) {
        if (c.respawnTimer <= 0 && c.x > r.x && c.x - r.x < 110 && c.y < r.y - 40 && r.onGround) {
          input.jumpPressed = true;
        }
      }
      if (r.heldTrap && nearestRival) {
        if (
          (r.heldTrap === 'bomb' || r.heldTrap === 'shuriken') &&
          nearestRival.x > r.x + 60 &&
          nearestRival.x < r.x + 340
        ) {
          input.trapPressed = true;
        } else if (r.heldTrap !== 'bomb' && r.heldTrap !== 'shuriken' && nearestRival.x < r.x + 20 && r.x - nearestRival.x < 170) {
          input.trapPressed = true;
        }
      }
      if (nearestRival && nearestDist < 62) {
        input.attackPressed = true;
      }
    }

    return input;
  }

  private computeArenaAIInput(r: RacerState): InputState {
    const input = createEmptyInput();
    input.jumpHeld = true;

    const bounds = this.track.arenaBounds ?? { minX: 40, maxX: 1060, minY: 40, maxY: 660 };
    const centerX = (bounds.minX + bounds.maxX) * 0.5;

    // 1. Urgent ring-out / fall recovery back toward arena center
    if (r.x < bounds.minX + 115) {
      input.right = true;
      if (r.onGround || (r.vy > 80 && r.jumpsRemaining > 0)) input.jumpPressed = true;
      if (!r.onGround && r.dashCooldown <= 0 && r.x < bounds.minX + 40) input.dashPressed = true;
      return input;
    }
    if (r.x > bounds.maxX - 115) {
      input.left = true;
      if (r.onGround || (r.vy > 80 && r.jumpsRemaining > 0)) input.jumpPressed = true;
      if (!r.onGround && r.dashCooldown <= 0 && r.x > bounds.maxX - 40) input.dashPressed = true;
      return input;
    }
    if (!r.onGround && r.y > 455 && r.vy > 40) {
      if (r.x < centerX) input.right = true;
      else input.left = true;
      if (r.jumpsRemaining > 0) input.jumpPressed = true;
      return input;
    }

    // 2. Pick closest live opponent (or nearest active crate if piegeur without trap)
    let nearestRival: RacerState | null = null;
    let nearestDist = Infinity;
    for (const other of this.racers) {
      if (other.id === r.id || other.koTimer > 0 || other.eliminated) continue;
      const d = Math.hypot(other.x - r.x, other.y - r.y);
      if (d < nearestDist) {
        nearestDist = d;
        nearestRival = other;
      }
    }

    let targetX = centerX;
    let targetY = 380;

    if (r.aiArchetype === 'piegeur' && !r.heldTrap) {
      let bestCrateDist = Infinity;
      for (const c of this.track.crates) {
        if (c.respawnTimer > 0) continue;
        const d = Math.hypot(c.x - r.x, c.y - r.y);
        if (d < bestCrateDist) {
          bestCrateDist = d;
          targetX = c.x;
          targetY = c.y;
        }
      }
    } else if (nearestRival) {
      targetX = nearestRival.x;
      targetY = nearestRival.y;
    }

    // Horizontal pursuit
    const dx = targetX - r.x;
    const dy = targetY - r.y;
    if (dx > 28) {
      input.right = true;
    } else if (dx < -28) {
      input.left = true;
    }

    // Check ground ahead in chosen direction to hop over central gaps
    const moveDir = input.right ? 1 : input.left ? -1 : r.facing;
    const probeX = r.x + moveDir * 52;
    let groundAhead = false;
    for (const p of this.track.platforms) {
      if ((p.kind === 'solid' || p.kind === 'oneway' || p.kind === 'bounce') && probeX >= p.x && probeX <= p.x + p.w && p.y >= r.y - 24 && p.y <= r.y + 170) {
        groundAhead = true;
        break;
      }
    }
    if (!groundAhead && r.onGround) {
      input.jumpPressed = true;
    }

    // Climb upper platforms to reach higher target
    if (dy < -55 && (r.onGround || (r.vy > 110 && r.jumpsRemaining > 0))) {
      input.jumpPressed = true;
    }

    // Combat actions against nearest rival
    if (nearestRival) {
      const facingRival = (nearestRival.x - r.x) * r.facing >= -14;
      if (nearestDist < 78) {
        if (nearestRival.x < r.x - 10) {
          input.left = true;
          input.right = false;
        } else if (nearestRival.x > r.x + 10) {
          input.right = true;
          input.left = false;
        }
        if (nearestRival.y < r.y - 26) input.up = true;
        input.attackPressed = true;
      } else if (
        r.heldTrap &&
        (r.heldTrap === 'shuriken' || r.heldTrap === 'bomb') &&
        facingRival &&
        nearestDist > 85 &&
        nearestDist < 380 &&
        Math.abs(nearestRival.y - r.y) < 75
      ) {
        input.trapPressed = true;
      } else if (
        r.heldTrap &&
        r.heldTrap !== 'shuriken' &&
        r.heldTrap !== 'bomb' &&
        r.onGround &&
        nearestDist < 140
      ) {
        input.trapPressed = true;
      } else if (r.dashCooldown <= 0 && nearestDist > 120 && nearestDist < 260 && Math.abs(dy) < 40 && groundAhead) {
        input.dashPressed = true;
      }
    }

    return input;
  }

  private updateCamera(dt: number): void {
    let targetX = this.track.spawnX + 180;
    let targetY = this.track.spawnY - 40;
    let targetZoom = 1;

    if (this.matchType === 'arena' && this.track.arenaBounds) {
      const b = this.track.arenaBounds;
      const arenaMidX = (b.minX + b.maxX) * 0.5;
      const alive = this.racers.filter((r) => !r.eliminated);
      if (alive.length > 0) {
        let minX = Infinity;
        let maxX = -Infinity;
        let minY = Infinity;
        let maxY = -Infinity;
        for (const r of alive) {
          const cx = Math.max(b.minX, Math.min(b.maxX, r.x));
          const cy = Math.max(b.minY, Math.min(b.maxY, r.y));
          if (cx < minX) minX = cx;
          if (cx > maxX) maxX = cx;
          if (cy < minY) minY = cy;
          if (cy > maxY) maxY = cy;
        }
        targetX = arenaMidX * 0.55 + ((minX + maxX) * 0.5) * 0.45;
        targetY = 275 * 0.55 + ((minY + maxY) * 0.5 - 30) * 0.45;
        const spread = Math.max(maxX - minX, (maxY - minY) * 1.4);
        targetZoom = Math.max(0.84, Math.min(1.0, 1.06 - spread / 3400));
      } else {
        targetX = arenaMidX;
        targetY = 285;
        targetZoom = 0.9;
      }
    } else if (this.demoMode) {
      const ordered = computeRankings(this.racers, this.track.length, this.matchType);
      const focus = ordered[0] ?? this.racers[0];
      targetX = focus.x + 120;
      targetY = focus.y - 60;
      targetZoom = 1.02;
    } else if (this.mode === 'local2p') {
      const p1 = this.racers.find((r) => r.controlSlot === 0);
      const p2 = this.racers.find((r) => r.controlSlot === 1);
      if (p1 && p2) {
        targetX = (p1.x + p2.x) * 0.5 + 110;
        targetY = (p1.y + p2.y) * 0.5 - 55;
        const spread = Math.hypot(p1.x - p2.x, p1.y - p2.y);
        targetZoom = Math.max(0.68, Math.min(1.02, 1.12 - spread / 1450));
      }
    } else {
      const primary = this.getPrimaryRacer();
      targetX = primary.x + 175 + primary.vx * 0.16;
      targetY = primary.y - 62;
      const speedRatio = Math.min(1, Math.abs(primary.vx) / 700);
      targetZoom = 1.02 - speedRatio * 0.08;
    }

    targetY = Math.max(120, Math.min(340, targetY));
    const smooth = 1 - Math.exp(-dt * 7.5);
    this.cameraX += (targetX - this.cameraX) * smooth;
    this.cameraY += (targetY - this.cameraY) * smooth;
    this.cameraZoom += (targetZoom - this.cameraZoom) * smooth;
  }
}
