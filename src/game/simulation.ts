import {
  ATTACK_SPECS,
  BOT_DIFFICULTY_META,
  DEFAULT_MATCH_MODIFIERS,
  PHYSICS,
  STICKMAN_APPEARANCES,
  STICKMAN_CLASS_META,
  TRAP_POOL,
  ULTIMATE_META,
  WEAPON_META,
  WEAPON_POOL,
} from './constants';
import { sampleGhostFrame } from './ghost';
import { ParticlePool } from './particles';
import { spawnRagdoll, stepRagdoll } from './ragdoll';
import { buildTrack } from './tracks';
import type {
  ActiveTrap,
  AIArchetype,
  AttackKind,
  AuraId,
  BotDifficulty,
  CombatCallout,
  EmoteId,
  ExplosiveBarrel,
  GameMode,
  GhostFrame,
  GhostRecording,
  GrapplePoint,
  HatId,
  ImpactBurst,
  InputState,
  KoEffectId,
  KoFinisherBurst,
  LightningStrike,
  LobbyPlayer,
  MatchModifiers,
  MatchType,
  NetworkRacerSync,
  Platform,
  RacerState,
  RaceSummary,
  RagdollBody,
  SmearArc,
  StickmanClass,
  TrackDefinition,
  TrackId,
  TrapKind,
  WeaponKind,
  WeaponPickup,
  WeaponProjectile,
  WeaponSkinId,
  WeatherKind,
  WorldTheme,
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
      | 'victory'
      | 'charge_ready'
      | 'shoryuken'
      | 'katana'
      | 'hammer'
      | 'cannon'
      | 'grapple'
      | 'perfect_dodge'
      | 'cannon_launch'
      | 'platform_break'
      | 'zipline'
      | 'boss_roar'
      | 'parry'
      | 'clash'
      | 'ultimate'
      | 'wall_bounce'
      | 'vault'
      | 'thunder'
      | 'emote',
  ) => void;
  onComboHit?: (comboCount: number) => void;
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
  customTrack?: TrackDefinition;
  demoMode?: boolean;
  localPlayerId?: string;
  localPlayerName?: string;
  localColorIndex?: number;
  localHatId?: HatId;
  localAuraId?: AuraId;
  localClass?: StickmanClass;
  localWeaponSkin?: WeaponSkinId;
  localKoEffectId?: KoEffectId;
  worldTheme?: WorldTheme;
  weather?: WeatherKind;
  modifiers?: Partial<MatchModifiers>;
  campaignMissionId?: string | null;
  ghostRecording?: GhostRecording | null;
  onlinePlayers?: LobbyPlayer[];
  fillWithBots?: boolean;
  botDifficulty?: BotDifficulty;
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
    attackHeld: false,
    trapPressed: false,
    dashPressed: false,
    parryPressed: false,
    ultPressed: false,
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
  hatId?: HatId;
  auraId?: AuraId;
  stickClass?: StickmanClass;
  weaponSkin?: WeaponSkinId;
  koEffectId?: KoEffectId;
  isBoss?: boolean;
  bossScale?: number;
  isChaser?: boolean;
  isAlly?: boolean;
  maxHpOverride?: number;
  stocksOverride?: number;
}): RacerState {
  const stickClass: StickmanClass = opts.stickClass ?? 'acrobate';
  const classMeta = STICKMAN_CLASS_META[stickClass];
  const maxHp = opts.maxHpOverride ?? classMeta.maxHp;
  return {
    id: opts.id,
    name: opts.name,
    colorIndex: opts.colorIndex % STICKMAN_APPEARANCES.length,
    isHuman: opts.isHuman,
    isRemote: opts.isRemote,
    controlSlot: opts.controlSlot,
    aiArchetype: opts.aiArchetype,
    hatId: opts.hatId ?? 'none',
    auraId: opts.auraId ?? 'none',
    stickClass,
    weaponSkin: opts.weaponSkin ?? 'classic',
    koEffectId: opts.koEffectId ?? 'classic',
    isBoss: Boolean(opts.isBoss),
    bossScale: opts.bossScale ?? 1,
    isChaser: Boolean(opts.isChaser),
    isAlly: Boolean(opts.isAlly),

    x: opts.x,
    y: opts.y,
    vx: 0,
    vy: 0,
    facing: opts.facing ?? 1,

    onGround: true,
    wallSlideDir: 0,
    coyoteTimer: PHYSICS.COYOTE_TIME,
    jumpBufferTimer: 0,
    jumpsRemaining: classMeta.maxJumps,

    sliding: false,
    slideTimer: 0,

    dashTimer: 0,
    dashCooldown: 0,
    dashDirX: opts.facing ?? 1,
    dodgeWindowTimer: 0,
    perfectDodgeBoostTimer: 0,
    parryTimer: 0,
    parryCooldown: 0,
    ultimateEnergy: 0,
    shieldCharges: 0,
    wallBounceCooldown: 0,
    vaultTimer: 0,
    rollTimer: 0,
    ledgeGrabTimer: 0,
    wallRunTimer: 0,

    attackKind: null,
    attackTimer: 0,
    attackDuration: 0,
    attackHitIds: [],
    comboStep: 0,
    comboResetTimer: 0,
    comboCount: 0,
    comboTimer: 0,
    maxCombo: 0,
    attackCooldown: 0,
    attackBufferTimer: 0,
    attackHoldTime: 0,
    attackCharge: 0,
    chargeReadyPlayed: false,

    heldTrap: opts.startingTrap,
    trapRegenTimer: 0,

    heldWeapon: null,
    weaponAmmo: 0,
    weaponMaxAmmo: 0,

    jetpackFuel: 0,
    jetpackMaxFuel: PHYSICS.JETPACK_MAX_FUEL,
    jetpackActive: false,
    dropThroughTimer: 0,
    grappleLineTimer: 0,
    grappleLineX: 0,
    grappleLineY: 0,
    grappleActive: false,
    grappleAnchorX: 0,
    grappleAnchorY: 0,
    grappleLength: 130,
    grappleCooldown: 0,
    ziplineId: null,
    ziplineT: 0,
    ziplineCooldown: 0,
    cannonId: null,
    cannonTimer: 0,

    stunTimer: 0,
    slipTimer: 0,
    rootTimer: 0,
    invulnTimer: 0,
    hitFlashTimer: 0,
    koTimer: 0,
    respawnX: opts.x,
    respawnY: opts.y,

    hp: maxHp,
    maxHp,
    stocks: opts.stocksOverride ?? 3,
    eliminated: false,
    kosScored: 0,
    lastHitById: null,
    lastHitTimer: 0,

    // Tactical stamina & punish window
    stamina: PHYSICS.MAX_STAMINA,
    maxStamina: PHYSICS.MAX_STAMINA,
    staminaRegenDelay: 0,
    exhaustedTimer: 0,
    recoveryTimer: 0,

    // Vector flow style & emotes
    flowCombo: 0,
    flowTimer: 0,
    flowScore: 0,
    activeEmote: null,
    emoteTimer: 0,

    runCycle: 0,
    squashX: 1,
    squashY: 1,
    spinAngle: 0,
    flipTimer: 0,
    throwTimer: 0,
    landTimer: 0,
    skidTimer: 0,
    scarf: createScarfNodes(opts.x, opts.y),
    afterimages: [],

    finished: false,
    finishTime: null,
    rank: 1,
    hitsLanded: 0,
    trapsHit: 0,
    weaponHitsLanded: 0,
    barrelsExploded: 0,
    perfectDodges: 0,
    platformsBroken: 0,
    ridesUsed: 0,
    kosTaken: 0,
  };
}

export function computeComboMultiplier(comboCount: number): number {
  if (comboCount <= 1) return 1;
  return Math.min(1.65, 1 + (comboCount - 1) * 0.13);
}

export function getComboRankLabel(comboCount: number): string {
  if (comboCount >= 6) return 'LÉGENDE!';
  if (comboCount >= 5) return 'INARRÊTABLE!';
  if (comboCount >= 4) return 'BRUTAL!';
  if (comboCount >= 3) return 'FURIE!';
  if (comboCount >= 2) return 'COMBO!';
  return '';
}

export function chooseAttackKind(racer: RacerState, input: InputState): AttackKind {
  if (racer.heldWeapon && racer.weaponAmmo > 0) {
    if (racer.heldWeapon === 'katana') return 'katana_slash';
    if (racer.heldWeapon === 'hammer') return 'hammer_slam';
    if (racer.heldWeapon === 'cannon') return 'cannon_shot';
    if (racer.heldWeapon === 'grapple') return 'grapple_shot';
    if (racer.heldWeapon === 'whip') return 'whip_lash';
    if (racer.heldWeapon === 'shield') return 'shield_bash';
  }
  if (!racer.onGround) return 'flying_kick';
  if (racer.sliding) return 'slide_kick';
  if (input.up) return 'uppercut';
  if (racer.comboStep === 0) return 'jab';
  if (racer.comboStep === 1) return 'cross';
  if (racer.comboCount >= 3) return 'combo_finisher';
  return 'spin_kick';
}

export function computeRankings(
  racers: RacerState[],
  trackLength: number,
  matchType: MatchType = 'race',
): RacerState[] {
  if (matchType === 'arena' || matchType === 'survival' || matchType === 'training' || matchType === 'raid') {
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
  public readonly botDifficulty: BotDifficulty;
  public worldTheme: WorldTheme;
  public weather: WeatherKind;
  public modifiers: MatchModifiers;
  public campaignMissionId: string | null;
  public track: TrackDefinition;
  public racers: RacerState[] = [];
  public traps: ActiveTrap[] = [];
  public weaponPickups: WeaponPickup[] = [];
  public barrels: ExplosiveBarrel[] = [];
  public weaponProjectiles: WeaponProjectile[] = [];
  public callouts: CombatCallout[] = [];
  public smears: SmearArc[] = [];
  public impactBursts: ImpactBurst[] = [];
  public koFinisherBursts: KoFinisherBurst[] = [];
  public lightningStrikes: LightningStrike[] = [];
  public ragdolls: RagdollBody[] = [];
  public particles: ParticlePool;

  // Dynamic weather & Raid state
  public windForce = 0;
  public raidWon = false;
  private lightningTimer = 3.8;

  // Ghost replay recording & playback
  public ghostRecording: GhostRecording | null = null;
  public recordedGhostFrames: GhostFrame[] = [];
  public currentGhostFrame: GhostFrame | null = null;
  private ghostSampleTimer = 0;

  public elapsedTime = 0;
  public raceTime = 0;
  public arenaTimeLimit = 90;
  public countdownTimer = 2.6;
  public lastCountdownInt = 4;
  public raceStarted = false;
  public raceEnded = false;
  public combatTruceTimer = 0;

  // Survival & Boss Wave state
  public survivalWave = 1;
  public bossesDefeated = 0;
  public survivalWaveBannerTimer = 0;
  public activeBossId: string | null = null;
  private survivalNextWaveDelay = 0;

  public hitstopTimer = 0;
  public impactFlashTimer = 0;
  public impactFocusX = 0;
  public impactFocusY = 0;
  public trauma = 0;
  private impactFlashCooldown = 0;

  // Dramatic Arena K.O. zoom & cinematic slow-mo beat
  public koZoomTimer = 0;
  public koZoomX = 0;
  public koZoomY = 0;
  public koSlowMoTimer = 0;

  public cameraX = 0;
  public cameraY = 240;
  public cameraZoom = 1;

  private callbacks: SimulationCallbacks;
  private nextCalloutId = 1;
  private nextTrapSeq = 1;
  private nextEntitySeq = 1;
  private weaponDropTimer = 5.5;
  private finishGraceTimer = 0;
  private remoteTargets = new Map<string, NetworkRacerSync>();

  constructor(config: SimulationConfig) {
    this.mode = config.mode;
    this.demoMode = Boolean(config.demoMode);
    this.botDifficulty = config.botDifficulty ?? 'normal';
    this.worldTheme = config.worldTheme ?? 'classic';
    this.weather = config.weather ?? 'clear';
    this.modifiers = {
      ...DEFAULT_MATCH_MODIFIERS,
      ...(config.modifiers ?? {}),
    };
    this.campaignMissionId = config.campaignMissionId ?? null;
    this.ghostRecording = config.ghostRecording ?? null;
    this.callbacks = config.callbacks ?? {};
    this.track = buildTrack(config.trackId, config.customTrack);
    this.matchType =
      config.matchType ??
      (this.track.isVector
        ? 'vector'
        : this.track.isTraining
          ? 'training'
          : this.track.isArena
            ? 'arena'
            : 'race');
    this.particles = new ParticlePool();

    if (this.demoMode || this.matchType === 'training') {
      this.countdownTimer = 0;
      this.raceStarted = true;
      this.combatTruceTimer = 0;
    }

    this.setupRacers(config);
    this.setupInitialStageChaos();
    if (this.isCombatArenaMode() && this.track.arenaBounds) {
      this.cameraX = (this.track.arenaBounds.minX + this.track.arenaBounds.maxX) * 0.5;
      this.cameraY = 290;
      this.cameraZoom = 0.92;
    } else {
      this.cameraX = this.track.spawnX + 180;
      this.cameraY = this.track.spawnY - 40;
    }
  }

  public getRecordedGhostFrames(): GhostFrame[] {
    return this.recordedGhostFrames.slice();
  }

  public triggerEmote(racerId: string, emoteId: EmoteId): void {
    const racer = this.racers.find((r) => r.id === racerId);
    if (!racer || racer.eliminated) return;
    racer.activeEmote = emoteId;
    racer.emoteTimer = 2.4;
    if (racer.isHuman && !racer.isRemote) {
      this.callbacks.onSound?.('emote');
    }
  }

  private isCombatArenaMode(): boolean {
    return (
      this.matchType === 'arena' ||
      this.matchType === 'survival' ||
      this.matchType === 'training' ||
      this.matchType === 'raid'
    );
  }

  private setupInitialStageChaos(): void {
    const solids = this.track.platforms.filter(
      (p) => (p.kind === 'solid' || p.kind === 'oneway') && p.w >= 120 && !p.moveAxis,
    );

    if (this.matchType === 'training') {
      // Training Dojo: lay out all 4 weapons on the floor & 2 TNT barrels for practice
      const weaponSpots = [
        { kind: 'katana' as WeaponKind, x: 430, y: 416 },
        { kind: 'hammer' as WeaponKind, x: 540, y: 416 },
        { kind: 'cannon' as WeaponKind, x: 790, y: 416 },
        { kind: 'grapple' as WeaponKind, x: 895, y: 416 },
      ];
      weaponSpots.forEach((ws, idx) => {
        this.weaponPickups.push({
          id: `trn_wpn_${idx}`,
          kind: ws.kind,
          x: ws.x,
          y: ws.y,
          vy: 0,
          grounded: true,
          lifeTimer: 9999,
          bobPhase: idx * 1.1,
        });
      });
      this.barrels.push(
        { id: 'trn_b1', x: 1090, y: 440, hp: 1, exploded: false, respawnTimer: 0, hitFlash: 0 },
        { id: 'trn_b2', x: 675, y: 180, hp: 1, exploded: false, respawnTimer: 0, hitFlash: 0 },
      );
      return;
    }

    if (this.isCombatArenaMode() && this.track.arenaBounds) {
      const b = this.track.arenaBounds;
      const midX = (b.minX + b.maxX) * 0.5;

      // Place 2 explosive TNT barrels on clean open platform spots away from immediate spawn points
      const spawns = this.track.arenaSpawns ?? [];
      const candidateSpots: Array<{ x: number; y: number }> = [];
      for (const p of solids) {
        for (const ratio of [0.35, 0.5, 0.65]) {
          const bx = p.x + p.w * ratio;
          const by = p.y;
          const tooCloseToSpawn = spawns.some((sp) => Math.hypot(sp.x - bx, sp.y - by) < 88);
          if (!tooCloseToSpawn && bx > b.minX + 90 && bx < b.maxX - 90) {
            candidateSpots.push({ x: bx, y: by });
          }
        }
      }
      const chosenBarrels: Array<{ x: number; y: number }> = [];
      for (const spot of candidateSpots) {
        if (chosenBarrels.every((cb) => Math.hypot(cb.x - spot.x, cb.y - spot.y) >= 180)) {
          chosenBarrels.push(spot);
          if (chosenBarrels.length >= 2) break;
        }
      }
      chosenBarrels.forEach((spot) => {
        this.barrels.push({
          id: `barrel_${this.nextEntitySeq++}`,
          x: spot.x,
          y: spot.y,
          hp: 1,
          exploded: false,
          respawnTimer: 0,
          hitFlash: 0,
        });
      });

      // Drop 1 opening weapon near arena center
      this.spawnWeaponDrop(midX, 88, WEAPON_POOL[0]);
      return;
    }

    // Race mode: scatter explosive TNT barrels and dropped weapons across solid brawl decks
    let lastBarrelX = 1100;
    let lastWeaponX = 950;
    let wIdx = 0;
    for (const p of solids) {
      if (p.x < 900 || p.x > this.track.length - 900) continue;
      if (p.w >= 260 && p.x - lastBarrelX >= 2200) {
        this.barrels.push({
          id: `barrel_${this.nextEntitySeq++}`,
          x: p.x + p.w * 0.62,
          y: p.y,
          hp: 1,
          exploded: false,
          respawnTimer: 0,
          hitFlash: 0,
        });
        lastBarrelX = p.x;
      }
      if (p.w >= 220 && p.x - lastWeaponX >= 2600) {
        this.weaponPickups.push({
          id: `wpn_${this.nextEntitySeq++}`,
          kind: WEAPON_POOL[wIdx % WEAPON_POOL.length],
          x: p.x + p.w * 0.38,
          y: p.y - 24,
          vy: 0,
          grounded: true,
          lifeTimer: 999,
          bobPhase: wIdx * 1.4,
        });
        lastWeaponX = p.x;
        wIdx += 1;
      }
    }
  }

  public spawnWeaponDrop(x?: number, y = 76, forcedKind?: WeaponKind): WeaponPickup {
    const b = this.track.arenaBounds ?? { minX: 220, maxX: 880, minY: 40, maxY: 660 };
    const dropX =
      x ??
      b.minX + 140 + ((this.nextEntitySeq * 173) % Math.max(120, Math.floor(b.maxX - b.minX - 280)));
    const kind = forcedKind ?? WEAPON_POOL[(this.nextEntitySeq + Math.floor(this.elapsedTime * 3)) % WEAPON_POOL.length];
    const pickup: WeaponPickup = {
      id: `wpn_${this.nextEntitySeq++}`,
      kind,
      x: dropX,
      y,
      vy: 48,
      grounded: false,
      lifeTimer: 22,
      bobPhase: this.nextEntitySeq * 0.9,
    };
    this.weaponPickups.push(pickup);
    return pickup;
  }

  private getSpawnPoint(slotIndex: number): { x: number; y: number; facing: 1 | -1 } {
    if (this.isCombatArenaMode() && this.track.arenaSpawns && this.track.arenaSpawns.length > 0) {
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

  public spawnSurvivalWave(wave: number): void {
    this.survivalWave = wave;
    this.survivalWaveBannerTimer = 2.1;
    // Remove eliminated wave bots before spawning new wave
    this.racers = this.racers.filter((r) => r.isHuman || !r.eliminated);
    // Heal surviving human fighter between waves
    for (const h of this.racers) {
      if (h.isHuman && !h.eliminated) {
        h.hp = Math.min(h.maxHp, h.hp + 35);
      }
    }

    const isBossWave = wave % 3 === 0;
    const enemyCount = isBossWave ? 2 : Math.min(4, 1 + wave);
    const archetypes: AIArchetype[] = ['bagarreur', 'sprinteur', 'piegeur'];
    const classes: StickmanClass[] = ['ninja', 'titan', 'acrobate', 'pyro'];
    const botHats: HatId[] = ['ninja', 'samurai', 'cowboy', 'wizard'];

    if (isBossWave) {
      const sp = this.getSpawnPoint(1);
      const bossId = `boss_w${wave}_${this.nextEntitySeq++}`;
      const boss = createRacer({
        id: bossId,
        name: `BOSS VAGUE ${wave}`,
        colorIndex: 1,
        isHuman: false,
        isRemote: false,
        controlSlot: -1,
        aiArchetype: 'bagarreur',
        x: sp.x,
        y: sp.y - 24,
        facing: sp.facing,
        startingTrap: 'bomb',
        hatId: 'crown',
        auraId: 'plasma',
        stickClass: 'titan',
        weaponSkin: 'fire',
        isBoss: true,
        bossScale: 1.55,
        maxHpOverride: 200 + wave * 20,
        stocksOverride: 1,
      });
      boss.heldWeapon = 'hammer';
      boss.weaponAmmo = 6;
      boss.weaponMaxAmmo = 6;
      this.racers.push(boss);
      this.activeBossId = bossId;
      this.spawnCallout(`BOSS VAGUE ${wave}!!`, boss.x, boss.y - 90, '#E11D48', 1.45);
      this.callbacks.onSound?.('boss_roar');
      this.trauma = Math.min(0.85, this.trauma + 0.35);
    } else {
      this.activeBossId = null;
    }

    const minionCount = isBossWave ? 1 : enemyCount;
    for (let i = 0; i < minionCount; i++) {
      const sp = this.getSpawnPoint((i + 2) % 4);
      const bot = createRacer({
        id: `wave_${wave}_bot_${this.nextEntitySeq++}`,
        name: `Vague ${wave} #${i + 1}`,
        colorIndex: (wave + i + 1) % 5,
        isHuman: false,
        isRemote: false,
        controlSlot: -1,
        aiArchetype: archetypes[(wave + i) % archetypes.length],
        x: sp.x,
        y: sp.y,
        facing: sp.facing,
        startingTrap: TRAP_POOL[(wave + i) % TRAP_POOL.length],
        hatId: botHats[(wave + i) % botHats.length],
        stickClass: classes[(wave + i) % classes.length],
        maxHpOverride: 75 + Math.min(55, wave * 8),
        stocksOverride: 1,
      });
      this.racers.push(bot);
    }
  }

  private setupRacers(config: SimulationConfig): void {
    const localHat: HatId = config.localHatId ?? 'ninja';
    const localAura: AuraId = config.localAuraId ?? 'none';
    const localClass: StickmanClass = config.localClass ?? 'acrobate';
    const localWeaponSkin: WeaponSkinId = config.localWeaponSkin ?? 'classic';
    const localKoEffect: KoEffectId = config.localKoEffectId ?? 'classic';
    const botHats: HatId[] = ['ninja', 'cowboy', 'samurai', 'crown', 'wizard', 'astronaut'];
    const botClasses: StickmanClass[] = ['ninja', 'titan', 'acrobate', 'pyro'];

    if (this.matchType === 'raid') {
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
              facing: 1,
              startingTrap: TRAP_POOL[idx % TRAP_POOL.length],
              hatId: isLocal ? localHat : 'ninja',
              auraId: isLocal ? localAura : 'none',
              stickClass: isLocal ? localClass : 'acrobate',
              weaponSkin: isLocal ? localWeaponSkin : 'classic',
              koEffectId: isLocal ? localKoEffect : 'classic',
              isAlly: true,
              stocksOverride: 3,
            }),
          );
        });
      } else {
        const sp0 = this.getSpawnPoint(0);
        this.racers.push(
          createRacer({
            id: config.localPlayerId || 'p1',
            name: config.localPlayerName || 'Toi',
            colorIndex: config.localColorIndex ?? 0,
            isHuman: true,
            isRemote: false,
            controlSlot: 0,
            aiArchetype: null,
            x: sp0.x,
            y: sp0.y,
            facing: 1,
            startingTrap: 'shuriken',
            hatId: localHat,
            auraId: localAura,
            stickClass: localClass,
            weaponSkin: localWeaponSkin,
            koEffectId: localKoEffect,
            isAlly: true,
            stocksOverride: 3,
          }),
        );
        // Add helpful AI ally in solo Raid so it feels like a real co-op Boss Raid!
        const spAlly = this.getSpawnPoint(2);
        this.racers.push(
          createRacer({
            id: 'raid_ally',
            name: 'Allié Encre',
            colorIndex: ((config.localColorIndex ?? 0) + 2) % 5,
            isHuman: false,
            isRemote: false,
            controlSlot: -1,
            aiArchetype: 'bagarreur',
            x: spAlly.x,
            y: spAlly.y,
            facing: 1,
            startingTrap: 'bomb',
            hatId: 'samurai',
            stickClass: 'ninja',
            isAlly: true,
            stocksOverride: 2,
          }),
        );
      }

      const spBoss = this.getSpawnPoint(1);
      const bossId = `raid_titan_${this.nextEntitySeq++}`;
      const boss = createRacer({
        id: bossId,
        name: 'TITAN D’ENCRE',
        colorIndex: 1,
        isHuman: false,
        isRemote: false,
        controlSlot: -1,
        aiArchetype: 'bagarreur',
        x: spBoss.x,
        y: spBoss.y - 30,
        facing: -1,
        startingTrap: 'bomb',
        hatId: 'crown',
        auraId: 'plasma',
        stickClass: 'titan',
        weaponSkin: 'fire',
        koEffectId: 'lightning_ko',
        isBoss: true,
        bossScale: 1.72,
        isAlly: false,
        maxHpOverride: 380,
        stocksOverride: 1,
      });
      boss.heldWeapon = 'hammer';
      boss.weaponAmmo = 12;
      boss.weaponMaxAmmo = 12;
      this.racers.push(boss);
      this.activeBossId = bossId;
      return;
    }

    if (this.matchType === 'vector') {
      const sp0 = this.getSpawnPoint(0);
      this.racers.push(
        createRacer({
          id: config.localPlayerId || 'p1',
          name: config.localPlayerName || 'Toi',
          colorIndex: config.localColorIndex ?? 0,
          isHuman: true,
          isRemote: false,
          controlSlot: 0,
          aiArchetype: null,
          x: sp0.x,
          y: sp0.y,
          facing: 1,
          startingTrap: 'shuriken',
          hatId: localHat,
          auraId: localAura,
          stickClass: localClass,
          weaponSkin: localWeaponSkin,
          koEffectId: localKoEffect,
        }),
      );
      this.racers.push(
        createRacer({
          id: 'vector_chaser',
          name: 'Traqueur',
          colorIndex: 1,
          isHuman: false,
          isRemote: false,
          controlSlot: -1,
          aiArchetype: 'sprinteur',
          x: sp0.x - 165,
          y: sp0.y,
          facing: 1,
          startingTrap: 'spring',
          hatId: 'ninja',
          stickClass: 'ninja',
          isChaser: true,
        }),
      );
      return;
    }

    if (this.matchType === 'training') {
      const sp0 = this.getSpawnPoint(0);
      const sp1 = this.getSpawnPoint(1);
      this.racers.push(
        createRacer({
          id: config.localPlayerId || 'p1',
          name: config.localPlayerName || 'Toi',
          colorIndex: config.localColorIndex ?? 0,
          isHuman: true,
          isRemote: false,
          controlSlot: 0,
          aiArchetype: null,
          x: sp0.x,
          y: sp0.y,
          facing: 1,
          startingTrap: 'shuriken',
          hatId: localHat,
          auraId: localAura,
          stickClass: localClass,
          weaponSkin: localWeaponSkin,
          stocksOverride: 99,
        }),
      );
      this.racers.push(
        createRacer({
          id: 'training_dummy',
          name: 'Mannequin',
          colorIndex: 1,
          isHuman: false,
          isRemote: false,
          controlSlot: -1,
          aiArchetype: null,
          x: sp1.x,
          y: sp1.y,
          facing: -1,
          startingTrap: 'spring',
          hatId: 'none',
          stickClass: 'titan',
          maxHpOverride: 150,
          stocksOverride: 99,
        }),
      );
      return;
    }

    if (this.matchType === 'survival') {
      const sp0 = this.getSpawnPoint(0);
      this.racers.push(
        createRacer({
          id: config.localPlayerId || 'p1',
          name: config.localPlayerName || 'Toi',
          colorIndex: config.localColorIndex ?? 0,
          isHuman: true,
          isRemote: false,
          controlSlot: 0,
          aiArchetype: null,
          x: sp0.x,
          y: sp0.y,
          facing: sp0.facing,
          startingTrap: 'shuriken',
          hatId: localHat,
          auraId: localAura,
          stickClass: localClass,
          weaponSkin: localWeaponSkin,
          koEffectId: localKoEffect,
          stocksOverride: 3,
        }),
      );
      this.spawnSurvivalWave(1);
      return;
    }

    if (this.demoMode) {
      const botNames = ['Encre', 'Rouge', 'Cobalt', 'Émeraude'];
      const archetypes: AIArchetype[] = ['sprinteur', 'bagarreur', 'piegeur', 'bagarreur'];
      for (let i = 0; i < 4; i++) {
        const sp = this.getSpawnPoint(i);
        this.racers.push(
          createRacer({
            id: `demo_${i}`,
            name: botNames[i],
            colorIndex: i === 0 ? (config.localColorIndex ?? 0) : i,
            isHuman: false,
            isRemote: false,
            controlSlot: -1,
            aiArchetype: archetypes[i],
            x: sp.x,
            y: sp.y,
            facing: sp.facing,
            startingTrap: TRAP_POOL[i % TRAP_POOL.length],
            hatId: i === 0 ? localHat : botHats[i % botHats.length],
            auraId: i === 0 ? localAura : 'none',
            stickClass: i === 0 ? localClass : botClasses[i % botClasses.length],
            weaponSkin: i === 0 ? localWeaponSkin : 'classic',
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
            hatId: isLocal ? localHat : 'ninja',
            auraId: isLocal ? localAura : 'none',
            stickClass: isLocal ? localClass : 'acrobate',
            weaponSkin: isLocal ? localWeaponSkin : 'classic',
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
              hatId: botHats[botIdx % botHats.length],
              stickClass: botClasses[botIdx % botClasses.length],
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
          hatId: localHat,
          auraId: localAura,
          stickClass: localClass,
          weaponSkin: localWeaponSkin,
          koEffectId: localKoEffect,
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
          hatId: 'cowboy',
          stickClass: 'ninja',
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
            hatId: botHats[(i + 2) % botHats.length],
            stickClass: botClasses[(i + 2) % botClasses.length],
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
        hatId: localHat,
        auraId: localAura,
        stickClass: localClass,
        weaponSkin: localWeaponSkin,
        koEffectId: localKoEffect,
      }),
    );

    const aiRoster: Array<{ name: string; archetype: AIArchetype; trap: TrapKind; hat: HatId; cls: StickmanClass }> = [
      { name: 'Éclair', archetype: 'sprinteur', trap: this.matchType === 'arena' ? 'shuriken' : 'spring', hat: 'ninja', cls: 'ninja' },
      { name: 'Cogneur', archetype: 'bagarreur', trap: 'bomb', hat: 'samurai', cls: 'titan' },
      { name: 'Finaud', archetype: 'piegeur', trap: 'bear_trap', hat: 'cowboy', cls: 'pyro' },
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
          hatId: bot.hat,
          stickClass: bot.cls,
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
      attackCharge: me.attackCharge,
      stunTimer: me.stunTimer,
      slipTimer: me.slipTimer,
      rootTimer: me.rootTimer,
      koTimer: me.koTimer,
      hp: me.hp,
      stocks: me.stocks,
      eliminated: me.eliminated,
      kosScored: me.kosScored,
      heldTrap: me.heldTrap,
      heldWeapon: me.heldWeapon,
      weaponAmmo: me.weaponAmmo,
      hatId: me.hatId,
      auraId: me.auraId,
      koEffectId: me.koEffectId,
      activeEmote: me.activeEmote,
      emoteTimer: me.emoteTimer,
      runCycle: me.runCycle,
      finished: me.finished,
      finishTime: me.finishTime,
      hitsLanded: me.hitsLanded,
      trapsHit: me.trapsHit,
      comboCount: me.comboCount,
    };
  }

  public step(rawDt: number, playerInputs: [InputState, InputState]): void {
    const baseDt = Math.min(Math.max(rawDt, 0.001), 0.05);
    this.elapsedTime += baseDt;

    // Visual effects always tick in real dt even during hitstop / slow-mo
    this.trauma = Math.max(0, this.trauma - baseDt * 2.8);
    this.impactFlashTimer = Math.max(0, this.impactFlashTimer - baseDt);
    this.impactFlashCooldown = Math.max(0, this.impactFlashCooldown - baseDt);
    this.koZoomTimer = Math.max(0, this.koZoomTimer - baseDt);
    this.koSlowMoTimer = Math.max(0, this.koSlowMoTimer - baseDt);
    this.particles.update(baseDt);
    this.updateCalloutsAndSmears(baseDt);

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - baseDt);
      this.updateCamera(baseDt);
      return;
    }

    // Dramatic cinematic slow-mo on Final/Boss K.O. or brief beat on Arena K.O.s
    let timeScale = 1;
    if (this.koSlowMoTimer > 0) {
      const progress = 1 - Math.min(1, this.koSlowMoTimer / 0.85);
      timeScale = 0.28 + progress * 0.72;
    } else if (this.koZoomTimer > 0.36) {
      timeScale = 0.45;
    }
    const dt = baseDt * timeScale;

    // Countdown before race starts
    if (!this.raceStarted) {
      this.countdownTimer -= baseDt;
      const ceilVal = Math.ceil(this.countdownTimer);
      if (ceilVal < this.lastCountdownInt && ceilVal > 0) {
        this.lastCountdownInt = ceilVal;
        this.callbacks.onSound?.('countdown');
      }
      if (this.countdownTimer <= 0) {
        this.raceStarted = true;
        this.countdownTimer = 0;
        // 3.0s Opening Truce: no attacks or traps at match start!
        this.combatTruceTimer =
          !this.demoMode && this.matchType !== 'training' ? PHYSICS.OPENING_TRUCE_DURATION : 0;
        this.callbacks.onSound?.('go');
        const goX =
          this.isCombatArenaMode() && this.track.arenaBounds
            ? (this.track.arenaBounds.minX + this.track.arenaBounds.maxX) * 0.5
            : this.track.spawnX + 120;
        const goY = this.isCombatArenaMode() ? 220 : this.track.spawnY - 90;
        const goLabel = this.combatTruceTimer > 0 ? 'TRÊVE 3S !' : this.isCombatArenaMode() ? 'BAGARRE!!' : 'GO!!';
        this.spawnCallout(goLabel, goX, goY, this.combatTruceTimer > 0 ? '#2563EB' : '#E11D48', 1.45);
      }
      this.updatePlatforms(baseDt);
      for (const r of this.racers) {
        this.updateScarf(r, baseDt);
      }
      this.updateCamera(baseDt);
      return;
    }

    // Opening 3s combat/trap truce countdown
    if (this.combatTruceTimer > 0) {
      const prevTruce = this.combatTruceTimer;
      this.combatTruceTimer = Math.max(0, this.combatTruceTimer - dt);
      if (prevTruce > 0 && this.combatTruceTimer <= 0) {
        const focus = this.getPrimaryRacer();
        this.spawnCallout('BAGARRE !!', focus.x, focus.y - 78, '#E11D48', 1.35);
        this.callbacks.onSound?.('go');
      }
    }

    if (this.survivalWaveBannerTimer > 0) {
      this.survivalWaveBannerTimer = Math.max(0, this.survivalWaveBannerTimer - baseDt);
    }

    if (!this.raceEnded) {
      this.raceTime += baseDt;
      if ((this.matchType === 'race' || this.matchType === 'vector') && !this.demoMode) {
        this.currentGhostFrame = sampleGhostFrame(this.ghostRecording, this.raceTime);
        this.ghostSampleTimer += baseDt;
        if (this.ghostSampleTimer >= 0.08) {
          this.ghostSampleTimer = 0;
          const primary = this.getPrimaryRacer();
          if (primary && !primary.finished) {
            this.recordedGhostFrames.push({
              t: Number(this.raceTime.toFixed(2)),
              x: Math.round(primary.x),
              y: Math.round(primary.y),
              facing: primary.facing,
              onGround: primary.onGround,
              sliding: primary.sliding,
              vaulting: primary.vaultTimer > 0,
              rolling: primary.rollTimer > 0,
            });
          }
        }
      }
    }

    this.updatePlatforms(dt);
    this.updateCrates(dt);
    this.updateWeaponPickups(dt);
    this.updateBarrels(dt);
    this.updateCannons(dt);
    this.updateWeather(dt);

    // Step Verlet KO ragdolls
    for (let i = this.ragdolls.length - 1; i >= 0; i--) {
      stepRagdoll(this.ragdolls[i], dt, this.track.platforms);
      if (this.ragdolls[i].life <= 0) {
        this.ragdolls.splice(i, 1);
      }
    }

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

    // Training Dojo: auto-heal dummy & keep all 4 practice weapons available
    if (this.matchType === 'training') {
      const dummy = this.racers.find((r) => r.id === 'training_dummy');
      if (dummy) {
        if (dummy.lastHitTimer <= 0 && dummy.hp < dummy.maxHp && dummy.koTimer <= 0) {
          dummy.hp = Math.min(dummy.maxHp, dummy.hp + 45 * dt);
        }
        dummy.stocks = 99;
        dummy.eliminated = false;
      }
      const primary = this.getPrimaryRacer();
      if (primary) {
        primary.stocks = 99;
        primary.eliminated = false;
      }
      const trainingSpots: Array<{ kind: WeaponKind; x: number; y: number }> = [
        { kind: 'katana', x: 430, y: 416 },
        { kind: 'hammer', x: 540, y: 416 },
        { kind: 'cannon', x: 790, y: 416 },
        { kind: 'grapple', x: 895, y: 416 },
      ];
      for (const spot of trainingSpots) {
        const exists = this.weaponPickups.some((w) => w.kind === spot.kind);
        if (!exists && primary?.heldWeapon !== spot.kind) {
          this.weaponPickups.push({
            id: `trn_wpn_${this.nextEntitySeq++}`,
            kind: spot.kind,
            x: spot.x,
            y: spot.y,
            vy: 0,
            grounded: true,
            lifeTimer: 9999,
            bobPhase: 0,
          });
        }
      }
    }

    // Resolve melee & weapon hits
    this.resolveCombatHits();

    // Update weapon projectiles (cannonballs & grapple hooks)
    this.updateWeaponProjectiles(dt);

    // Update Jetpack pickups
    this.updateJetpacks(dt);

    // Update & resolve traps
    this.updateTraps(dt);

    // Update rankings
    const ordered = computeRankings(this.racers, this.track.length, this.matchType);
    ordered.forEach((r, idx) => {
      r.rank = idx + 1;
    });

    // Demo loop resets smoothly
    if (this.demoMode) {
      if (this.isCombatArenaMode()) {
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

    // Check end condition & Survival / Raid progression
    if (!this.raceEnded && this.matchType !== 'training') {
      if (this.matchType === 'raid') {
        const alliesAlive = this.racers.filter((r) => r.isAlly && !r.eliminated);
        const bossesAlive = this.racers.filter((r) => r.isBoss && !r.eliminated);
        if (bossesAlive.length === 0) {
          this.raidWon = true;
          this.finishGraceTimer += baseDt;
          if (this.finishGraceTimer >= 0.85) {
            this.finalizeRace();
          }
        } else if (alliesAlive.length === 0) {
          this.raidWon = false;
          this.finishGraceTimer += baseDt;
          if (this.finishGraceTimer >= 0.75) {
            this.finalizeRace();
          }
        }
      } else if (this.matchType === 'survival') {
        const humansAlive = this.racers.filter((r) => r.isHuman && !r.eliminated);
        const enemiesAlive = this.racers.filter((r) => !r.isHuman && !r.eliminated);
        if (humansAlive.length === 0) {
          this.finishGraceTimer += baseDt;
          if (this.finishGraceTimer >= 0.75) {
            this.finalizeRace();
          }
        } else if (enemiesAlive.length === 0) {
          this.survivalNextWaveDelay += baseDt;
          if (this.survivalNextWaveDelay >= 1.15) {
            this.survivalNextWaveDelay = 0;
            this.spawnSurvivalWave(this.survivalWave + 1);
          }
        }
      } else if (this.matchType === 'arena') {
        const alive = this.racers.filter((r) => !r.eliminated);
        const timeUp = this.raceTime >= this.arenaTimeLimit;
        if (alive.length <= 1 || timeUp) {
          this.finishGraceTimer += baseDt;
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
    const primary = this.getPrimaryRacer();
    const summary: RaceSummary = {
      trackId: this.track.id,
      mode: this.mode,
      matchType: this.matchType,
      duration: this.raceTime,
      winnerId: this.matchType === 'raid' ? (this.raidWon ? primary?.id ?? '' : ordered[0]?.id ?? '') : ordered[0]?.id ?? '',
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
        weaponHitsLanded: r.weaponHitsLanded,
        barrelsExploded: r.barrelsExploded,
        kosScored: r.kosScored,
        stocks: r.stocks,
        maxCombo: r.maxCombo,
        perfectDodges: r.perfectDodges,
        platformsBroken: r.platformsBroken,
        ridesUsed: r.ridesUsed,
      })),
      isNewRecord: false,
      bestTime: null,
      survivalWaveReached: this.matchType === 'survival' ? this.survivalWave : undefined,
      bossesDefeated: this.matchType === 'survival' || this.matchType === 'raid' ? this.bossesDefeated : undefined,
      flowScore: this.matchType === 'vector' ? primary?.flowScore ?? 0 : undefined,
      campaignMissionId: this.campaignMissionId ?? undefined,
      raidWon: this.matchType === 'raid' ? this.raidWon : undefined,
    };
    this.callbacks.onSound?.('victory');
    this.callbacks.onRaceFinished?.(summary);
  }

  private updatePlatforms(dt: number): void {
    for (const p of this.track.platforms) {
      if (p.shakeTimer && p.shakeTimer > 0) {
        p.shakeTimer = Math.max(0, p.shakeTimer - dt);
      }
      if (p.kind === 'destructible' && p.broken) {
        p.respawnTimer = Math.max(0, (p.respawnTimer ?? 0) - dt);
        if (p.respawnTimer <= 0) {
          p.broken = false;
          p.hp = p.maxHp ?? 2;
          this.particles.emitDust(p.x + p.w * 0.5, p.y, 6, 0);
        }
      }
      if (!p.moveAxis || !p.moveAmp || !p.moveSpeed) continue;
      const offset = Math.sin(this.elapsedTime * p.moveSpeed + (p.movePhase ?? 0)) * p.moveAmp;
      if (p.moveAxis === 'x') {
        p.x = p.baseX + offset;
      } else {
        p.y = p.baseY + offset;
      }
    }
  }

  public damageDestructiblePlatforms(
    cx: number,
    cy: number,
    radius: number,
    dmg: number,
    actor: RacerState | null,
  ): number {
    let shattered = 0;
    for (const p of this.track.platforms) {
      if (p.kind !== 'destructible' || p.broken) continue;
      const closestX = Math.max(p.x, Math.min(cx, p.x + p.w));
      const closestY = Math.max(p.y, Math.min(cy, p.y + p.h));
      const dist = Math.hypot(cx - closestX, cy - closestY);
      if (dist <= radius) {
        p.hp = (p.hp ?? p.maxHp ?? 2) - dmg;
        p.shakeTimer = 0.24;
        if (p.hp <= 0) {
          p.broken = true;
          p.respawnTimer = 6.0;
          shattered += 1;
          if (actor) actor.platformsBroken += 1;
          this.particles.emitHeavyInkImpact(p.x + p.w * 0.5, p.y + p.h * 0.5, '#D97706', '#78350F', 0, 1.25);
          this.particles.emitDust(p.x + p.w * 0.5, p.y + p.h * 0.5, 10, 0);
          this.spawnCallout('CRAC !', p.x + p.w * 0.5, p.y - 24, '#D97706', 1.05);
          this.callbacks.onSound?.('platform_break');
          this.trauma = Math.min(0.65, this.trauma + 0.16);
        } else {
          this.particles.emitDust(closestX, closestY, 5, 0);
          this.callbacks.onSound?.('hit_light');
        }
      }
    }
    return shattered;
  }

  private tryPerfectDodge(target: RacerState): boolean {
    if (target.dodgeWindowTimer <= 0 || target.isRemote) return false;
    target.dodgeWindowTimer = 0;
    target.dashCooldown = 0;
    target.invulnTimer = Math.max(target.invulnTimer, 0.36);
    target.perfectDodgeBoostTimer = 1.35;
    target.perfectDodges += 1;
    // Tactical reward: refund stamina & clear fatigue on Perfect Dodge!
    target.stamina = Math.min(target.maxStamina, target.stamina + 35);
    target.exhaustedTimer = 0;
    this.hitstopTimer = Math.max(this.hitstopTimer, 0.045);
    this.particles.emitHitBurst(target.x, target.y - 30, '#F59E0B', true);
    this.pushAfterimage(target);
    this.spawnCallout('ESQUIVE !', target.x, target.y - 68, '#F59E0B', 1.24);
    this.callbacks.onSound?.('perfect_dodge');
    return true;
  }

  private spendStamina(r: RacerState, cost: number): void {
    if (this.matchType === 'training' || r.isBoss) return;
    r.stamina = Math.max(0, r.stamina - cost);
    r.staminaRegenDelay = PHYSICS.STAMINA_REGEN_DELAY;
    if (r.stamina <= 0 && r.exhaustedTimer <= 0) {
      r.exhaustedTimer = PHYSICS.EXHAUSTED_DURATION;
      if (r.isHuman) {
        this.spawnCallout('ÉPUISÉ !', r.x, r.y - 64, '#64748B', 0.96);
      }
    }
  }

  private addFlowBonus(r: RacerState, label: string, color: string): void {
    if (this.matchType !== 'vector') return;
    r.flowCombo += 1;
    r.flowTimer = 3.6;
    r.flowScore += 45 * r.flowCombo;
    if (r.isHuman) {
      this.spawnCallout(`${label} x${r.flowCombo}`, r.x, r.y - 58, color, 0.94);
    }
  }

  private updateWeather(dt: number): void {
    if (this.weather === 'wind') {
      this.windForce = Math.sin(this.elapsedTime * 0.72) * 145;
    } else {
      this.windForce = 0;
    }

    if (this.weather === 'lightning' && !this.demoMode) {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningTimer = 4.6;
        const activeRacers = this.racers.filter((r) => !r.eliminated && r.koTimer <= 0);
        if (activeRacers.length > 0) {
          const target = activeRacers[Math.floor((this.elapsedTime * 7) % activeRacers.length)];
          const strikeX = target.x + (Math.sin(this.elapsedTime * 11) * 55);
          this.lightningStrikes.push({
            id: this.nextEntitySeq++,
            x: strikeX,
            warningTimer: 1.15,
            strikeTimer: 0.28,
            struck: false,
          });
        }
      }
    }

    for (let i = this.lightningStrikes.length - 1; i >= 0; i--) {
      const bolt = this.lightningStrikes[i];
      if (!bolt.struck) {
        bolt.warningTimer -= dt;
        if (bolt.warningTimer <= 0) {
          bolt.struck = true;
          this.callbacks.onSound?.('thunder');
          this.trauma = Math.min(0.85, this.trauma + 0.34);
          this.particles.emitExplosion(bolt.x, 340);
          for (const r of this.racers) {
            if (r.eliminated || r.koTimer > 0 || r.invulnTimer > 0 || r.isRemote) continue;
            if (Math.abs(r.x - bolt.x) < 48) {
              if (this.tryPerfectDodge(r)) continue;
              r.vx = (r.x >= bolt.x ? 1 : -1) * 340;
              r.vy = -420;
              r.stunTimer = 0.55;
              r.hitFlashTimer = 0.12;
              r.onGround = false;
              this.spawnCallout('ÉCLAIR !', r.x, r.y - 68, '#FACC15', 1.2);
              if (this.isCombatArenaMode()) {
                const dmg = this.modifiers.oneHitKO ? (r.isBoss ? 45 : r.maxHp) : 28;
                r.hp = Math.max(0, r.hp - dmg);
                if (r.hp <= 0) this.triggerKO(r, 'FOUDROYÉ !');
              }
            }
          }
        }
      } else {
        bolt.strikeTimer -= dt;
        if (bolt.strikeTimer <= 0) {
          this.lightningStrikes.splice(i, 1);
        }
      }
    }
  }

  private updateCannons(dt: number): void {
    const cannons = this.track.cannons;
    if (!cannons) return;
    for (const c of cannons) {
      if (c.cooldown > 0) c.cooldown = Math.max(0, c.cooldown - dt);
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
    racer.attackCharge = target.attackCharge ?? 0;
    racer.stunTimer = target.stunTimer;
    racer.slipTimer = target.slipTimer;
    racer.rootTimer = target.rootTimer;
    racer.koTimer = target.koTimer;
    racer.hp = target.hp;
    racer.stocks = target.stocks;
    racer.eliminated = target.eliminated;
    racer.kosScored = target.kosScored;
    racer.heldTrap = target.heldTrap;
    racer.heldWeapon = target.heldWeapon ?? null;
    racer.weaponAmmo = target.weaponAmmo ?? 0;
    racer.hatId = target.hatId ?? racer.hatId;
    racer.auraId = target.auraId ?? racer.auraId;
    if (target.koEffectId) racer.koEffectId = target.koEffectId;
    if (target.activeEmote !== undefined) racer.activeEmote = target.activeEmote;
    if (target.emoteTimer !== undefined) racer.emoteTimer = target.emoteTimer;
    racer.runCycle = target.runCycle;
    racer.finished = target.finished;
    racer.finishTime = target.finishTime;
    racer.hitsLanded = target.hitsLanded;
    racer.trapsHit = target.trapsHit;
    racer.comboCount = target.comboCount ?? 0;
    racer.hitFlashTimer = Math.max(0, racer.hitFlashTimer - dt);
  }

  private updateWeaponPickups(dt: number): void {
    // Periodic sky-drop of fresh Stick Fight weapons in Arena, Survival & Raid modes
    if (this.matchType === 'arena' || this.matchType === 'survival' || this.matchType === 'raid') {
      this.weaponDropTimer -= dt;
      if (this.weaponDropTimer <= 0) {
        this.weaponDropTimer = this.modifiers.infiniteWeapons ? 3.8 : 11.0;
        const maxDrops = this.modifiers.infiniteWeapons ? 4 : 2;
        if (this.weaponPickups.length < maxDrops) {
          this.spawnWeaponDrop();
        }
      }
    }

    for (let i = this.weaponPickups.length - 1; i >= 0; i--) {
      const wp = this.weaponPickups[i];
      wp.lifeTimer -= dt;
      wp.bobPhase += dt * 3.5;

      if (wp.lifeTimer <= 0 || wp.y > this.track.deathY + 40) {
        this.weaponPickups.splice(i, 1);
        continue;
      }

      // Gentle parachute fall onto solid/oneway/destructible platforms
      if (!wp.grounded) {
        const prevY = wp.y;
        wp.vy = Math.min(135, wp.vy + 180 * dt);
        wp.y += wp.vy * dt;
        for (const p of this.track.platforms) {
          if ((p.kind !== 'solid' && p.kind !== 'oneway' && p.kind !== 'destructible') || p.broken) continue;
          if (wp.x >= p.x + 12 && wp.x <= p.x + p.w - 12 && prevY <= p.y - 12 && wp.y >= p.y - 22) {
            wp.y = p.y - 22;
            wp.vy = 0;
            wp.grounded = true;
            this.particles.emitDust(wp.x, p.y, 4, 0);
            break;
          }
        }
      }

      // Pickup collision with any active fighter (replaces empty weapon or swaps if different)
      for (const r of this.racers) {
        if (r.koTimer > 0 || r.eliminated || r.isRemote || r.id === 'training_dummy') continue;
        if (r.heldWeapon === wp.kind && r.weaponAmmo >= WEAPON_META[wp.kind].ammo) continue;
        const dx = r.x - wp.x;
        const dy = r.y - 28 - wp.y;
        if (dx * dx + dy * dy < 36 * 36) {
          const meta = WEAPON_META[wp.kind];
          r.heldWeapon = wp.kind;
          r.weaponAmmo = meta.ammo;
          r.weaponMaxAmmo = meta.ammo;
          r.shieldCharges = wp.kind === 'shield' ? 2 : 0;
          this.particles.emitHitBurst(wp.x, wp.y, meta.accent, false);
          this.spawnCallout(`${meta.shortName.toUpperCase()}!`, wp.x, wp.y - 24, meta.accent, 1.05);
          if (r.isHuman) this.callbacks.onSound?.('pickup');
          this.weaponPickups.splice(i, 1);
          break;
        }
      }
    }
  }

  private updateBarrels(dt: number): void {
    for (const b of this.barrels) {
      b.hitFlash = Math.max(0, b.hitFlash - dt);
      if (b.exploded) {
        if (this.isCombatArenaMode()) {
          b.respawnTimer -= dt;
          if (b.respawnTimer <= 0) {
            b.exploded = false;
            b.hp = 1;
            this.particles.emitDust(b.x, b.y, 5, 0);
          }
        }
      }
    }
  }

  public detonateBarrel(barrel: ExplosiveBarrel, owner: RacerState | null): void {
    if (barrel.exploded) return;
    barrel.exploded = true;
    barrel.respawnTimer = this.matchType === 'training' ? 4.5 : 11;

    if (owner) {
      owner.barrelsExploded += 1;
    }

    const blastMult = owner ? STICKMAN_CLASS_META[owner.stickClass].blastRadiusMult : 1;
    const blastRadius = 168 * blastMult;
    const bx = barrel.x;
    const by = barrel.y - 20;
    this.particles.emitExplosion(bx, by);
    this.particles.emitHeavyInkImpact(bx, by, '#EA580C', '#141418', 0, 1.65);
    this.triggerImpactJuice(
      bx,
      by,
      true,
      'BOUM TNT!!',
      '#EA580C',
      owner?.isHuman ?? false,
      0,
      '#141418',
      1.45,
    );
    this.callbacks.onSound?.('explosion');
    this.trauma = Math.min(0.95, this.trauma + 0.45);
    this.damageDestructiblePlatforms(bx, by, blastRadius * 0.85, 2, owner);

    // Blast all fighters in radius (respecting Raid ally immunity)
    for (const r of this.racers) {
      if (r.koTimer > 0 || r.eliminated || r.invulnTimer > 0 || r.isRemote) continue;
      if (this.matchType === 'raid' && owner?.isAlly && r.isAlly && r.id !== owner.id) continue;
      const dx = r.x - bx;
      const dy = r.y - 26 - by;
      const dist = Math.hypot(dx, dy);
      if (dist < blastRadius) {
        if (this.tryPerfectDodge(r)) continue;
        const falloff = 1 - (dist / blastRadius) * 0.35;
        const dir = dx >= 0 ? 1 : -1;
        r.vx = dir * 680 * falloff;
        r.vy = -560 * falloff;
        r.stunTimer = 0.85;
        r.hitFlashTimer = 0.12;
        r.onGround = false;
        r.attackKind = null;
        if (owner && owner.id !== r.id) {
          this.registerComboHit(owner, r);
          r.lastHitById = owner.id;
          r.lastHitTimer = 4.0;
        }
        if (this.isCombatArenaMode()) {
          const baseDmg = Math.round(34 * falloff);
          const finalDmg = this.modifiers.oneHitKO ? (r.isBoss ? 55 : r.maxHp) : baseDmg;
          r.hp = Math.max(0, r.hp - finalDmg);
          if (r.hp <= 0) {
            this.triggerKO(r, 'K.O. TNT!');
          }
        }
      }
    }

    // Chain-reaction into nearby TNT barrels!
    for (const other of this.barrels) {
      if (other.id === barrel.id || other.exploded) continue;
      const dist = Math.hypot(other.x - bx, other.y - barrel.y);
      if (dist < 190 * blastMult) {
        this.detonateBarrel(other, owner);
      }
    }
  }

  private updateWeaponProjectiles(dt: number): void {
    for (let i = this.weaponProjectiles.length - 1; i >= 0; i--) {
      const proj = this.weaponProjectiles[i];
      proj.lifeTimer -= dt;
      const owner = this.racers.find((r) => r.id === proj.ownerId) ?? null;

      if (proj.lifeTimer <= 0 || !owner || owner.eliminated) {
        this.weaponProjectiles.splice(i, 1);
        continue;
      }

      if (proj.kind === 'cannonball') {
        proj.vy += PHYSICS.GRAVITY * 0.28 * dt;
        proj.x += proj.vx * dt;
        proj.y += proj.vy * dt;

        // Smoke puff trail
        if (Math.floor(this.elapsedTime * 60) % 2 === 0) {
          this.particles.emitDust(proj.x, proj.y, 1, -Math.sign(proj.vx));
        }

        let exploded = false;

        // Hit explosive barrels
        for (const b of this.barrels) {
          if (b.exploded) continue;
          if (Math.abs(proj.x - b.x) < 28 && Math.abs(proj.y - (b.y - 20)) < 32) {
            this.detonateBarrel(b, owner);
            exploded = true;
            break;
          }
        }

        // Hit rival fighters
        if (!exploded) {
          for (const target of this.racers) {
            if (target.id === proj.ownerId || target.koTimer > 0 || target.eliminated || target.invulnTimer > 0) continue;
            if (Math.abs(proj.x - target.x) < 32 && Math.abs(proj.y - (target.y - 28)) < 36) {
              exploded = true;
              break;
            }
          }
        }

        // Hit solid/wall platforms
        if (!exploded) {
          for (const p of this.track.platforms) {
            if (p.kind !== 'solid' && p.kind !== 'wall') continue;
            if (proj.x >= p.x && proj.x <= p.x + p.w && proj.y >= p.y && proj.y <= p.y + p.h) {
              exploded = true;
              break;
            }
          }
        }

        if (exploded) {
          const blastMult = owner ? STICKMAN_CLASS_META[owner.stickClass].blastRadiusMult : 1;
          this.particles.emitExplosion(proj.x, proj.y);
          this.particles.emitHeavyInkImpact(proj.x, proj.y, '#141418', '#141418', Math.sign(proj.vx), 1.45);
          this.triggerImpactJuice(proj.x, proj.y, true, 'BOULET!!', '#E11D48', true, Math.sign(proj.vx));
          this.callbacks.onSound?.('explosion');
          this.damageDestructiblePlatforms(proj.x, proj.y, 125 * blastMult, 2, owner);
          for (const r of this.racers) {
            if (r.koTimer > 0 || r.eliminated || r.invulnTimer > 0 || r.isRemote) continue;
            if (this.matchType === 'raid' && owner?.isAlly && r.isAlly) continue;
            const dx = r.x - proj.x;
            const dy = r.y - 26 - proj.y;
            const dist = Math.hypot(dx, dy);
            if (dist < 125 * blastMult) {
              if (this.tryPerfectDodge(r)) continue;
              const dir = dx >= 0 ? 1 : -1;
              r.vx = dir * 640;
              r.vy = -460;
              r.stunTimer = 0.78;
              r.hitFlashTimer = 0.1;
              r.onGround = false;
              if (owner && owner.id !== r.id) {
                owner.hitsLanded += 1;
                owner.weaponHitsLanded += 1;
                this.registerComboHit(owner, r);
                r.lastHitById = owner.id;
                r.lastHitTimer = 4.0;
              }
              if (this.isCombatArenaMode()) {
                const dmg = this.modifiers.oneHitKO ? (r.isBoss ? 50 : r.maxHp) : 32;
                r.hp = Math.max(0, r.hp - dmg);
                if (r.hp <= 0) this.triggerKO(r, 'K.O.!');
              }
            }
          }
          // Trigger any barrels caught in cannon blast
          for (const b of this.barrels) {
            if (!b.exploded && Math.hypot(b.x - proj.x, b.y - 18 - proj.y) < 130 * blastMult) {
              this.detonateBarrel(b, owner);
            }
          }
          this.weaponProjectiles.splice(i, 1);
        }
        continue;
      }

      // Grapple hook line: flies forward -> yanks rival toward shooter OR pulls shooter onto solid edge!
      proj.originX = owner.x + owner.facing * 12;
      proj.originY = owner.y - 34;

      if (proj.returning) {
        const dx = proj.originX - proj.x;
        const dy = proj.originY - proj.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 32) {
          this.weaponProjectiles.splice(i, 1);
          continue;
        }
        proj.x += (dx / dist) * 1050 * dt;
        proj.y += (dy / dist) * 1050 * dt;
        continue;
      }

      proj.x += proj.vx * dt;
      proj.y += proj.vy * dt;

      const travelDist = Math.hypot(proj.x - proj.originX, proj.y - proj.originY);
      if (travelDist > 340) {
        proj.returning = true;
        continue;
      }

      // Hook hits a barrel -> instant detonation!
      let hitSomething = false;
      for (const b of this.barrels) {
        if (b.exploded) continue;
        if (Math.abs(proj.x - b.x) < 28 && Math.abs(proj.y - (b.y - 20)) < 32) {
          this.detonateBarrel(b, owner);
          proj.returning = true;
          hitSomething = true;
          break;
        }
      }
      if (hitSomething) continue;

      // Hook latches onto a rival fighter -> YANK them straight toward the owner for a combo follow-up!
      for (const target of this.racers) {
        if (target.id === proj.ownerId || target.koTimer > 0 || target.eliminated || target.invulnTimer > 0) continue;
        if (Math.abs(proj.x - target.x) < 32 && Math.abs(proj.y - (target.y - 28)) < 38) {
          if (this.tryPerfectDodge(target)) {
            proj.returning = true;
            hitSomething = true;
            break;
          }
          const pullDir = Math.sign(owner.x - target.x) || -owner.facing;
          if (!target.isRemote) {
            target.vx = pullDir * 680;
            target.vy = -290;
            target.stunTimer = 0.56;
            target.hitFlashTimer = 0.08;
            target.onGround = false;
            target.lastHitById = owner.id;
            target.lastHitTimer = 4.0;
            if (this.isCombatArenaMode()) {
              target.hp = Math.max(0, target.hp - 16);
              if (target.hp <= 0) this.triggerKO(target, 'K.O.!');
            }
          }
          owner.hitsLanded += 1;
          owner.weaponHitsLanded += 1;
          this.registerComboHit(owner, target);
          this.triggerImpactJuice(target.x, target.y - 30, false, 'ATTRAPÉ!', '#2563EB', true, pullDir);
          this.callbacks.onSound?.('snap');
          proj.returning = true;
          hitSomething = true;
          break;
        }
      }
      if (hitSomething) continue;

      // Hook latches onto solid/wall platform -> zip owner toward the anchor!
      for (const p of this.track.platforms) {
        if (p.kind !== 'solid' && p.kind !== 'wall') continue;
        if (proj.x >= p.x && proj.x <= p.x + p.w && proj.y >= p.y && proj.y <= p.y + p.h) {
          const pullDir = Math.sign(proj.x - owner.x) || owner.facing;
          owner.vx = pullDir * 680;
          owner.vy = -340;
          owner.onGround = false;
          owner.jumpsRemaining = Math.max(owner.jumpsRemaining, 1);
          this.pushAfterimage(owner);
          this.particles.emitJumpDust(owner.x, owner.y, 'wall', pullDir, '#2563EB', 1.2);
          this.spawnCallout('ZIIP!', owner.x, owner.y - 54, '#2563EB', 1.0);
          this.callbacks.onSound?.('dash');
          this.weaponProjectiles.splice(i, 1);
          break;
        }
      }
    }
  }

  private stepRacer(r: RacerState, input: InputState, dt: number): void {
    const classMeta = STICKMAN_CLASS_META[r.stickClass];

    // Decrement timers
    r.coyoteTimer = Math.max(0, r.coyoteTimer - dt);
    r.jumpBufferTimer = Math.max(0, r.jumpBufferTimer - dt);
    r.attackBufferTimer = Math.max(0, r.attackBufferTimer - dt);
    r.dashCooldown = Math.max(0, r.dashCooldown - dt);
    r.dodgeWindowTimer = Math.max(0, r.dodgeWindowTimer - dt);
    r.perfectDodgeBoostTimer = Math.max(0, r.perfectDodgeBoostTimer - dt);
    r.parryTimer = Math.max(0, r.parryTimer - dt);
    r.parryCooldown = Math.max(0, r.parryCooldown - dt);
    r.wallBounceCooldown = Math.max(0, r.wallBounceCooldown - dt);
    r.vaultTimer = Math.max(0, r.vaultTimer - dt);
    r.rollTimer = Math.max(0, r.rollTimer - dt);
    r.ledgeGrabTimer = Math.max(0, r.ledgeGrabTimer - dt);
    r.wallRunTimer = Math.max(0, r.wallRunTimer - dt);
    r.grappleCooldown = Math.max(0, r.grappleCooldown - dt);
    r.ziplineCooldown = Math.max(0, r.ziplineCooldown - dt);
    r.attackCooldown = Math.max(0, r.attackCooldown - dt);
    r.comboResetTimer = Math.max(0, r.comboResetTimer - dt);
    if (this.isCombatArenaMode() && !r.eliminated && r.id !== 'training_dummy') {
      r.ultimateEnergy = Math.min(100, r.ultimateEnergy + dt * 2.2);
    }
    if (r.comboTimer > 0) {
      r.comboTimer = Math.max(0, r.comboTimer - dt);
      if (r.comboTimer <= 0) {
        r.comboCount = 0;
      }
    }
    r.invulnTimer = Math.max(0, r.invulnTimer - dt);
    r.hitFlashTimer = Math.max(0, r.hitFlashTimer - dt);
    r.stunTimer = Math.max(0, r.stunTimer - dt);
    r.slipTimer = Math.max(0, r.slipTimer - dt);
    r.rootTimer = Math.max(0, r.rootTimer - dt);
    r.lastHitTimer = Math.max(0, r.lastHitTimer - dt);
    if (r.lastHitTimer <= 0) r.lastHitById = null;

    // Tactical stamina, exhaustion, whiff recovery, Vector flow & emote timers
    r.staminaRegenDelay = Math.max(0, r.staminaRegenDelay - dt);
    r.exhaustedTimer = Math.max(0, r.exhaustedTimer - dt);
    r.recoveryTimer = Math.max(0, r.recoveryTimer - dt);
    if (r.emoteTimer > 0) {
      r.emoteTimer = Math.max(0, r.emoteTimer - dt);
      if (r.emoteTimer <= 0) r.activeEmote = null;
    }
    if (r.flowTimer > 0) {
      r.flowTimer = Math.max(0, r.flowTimer - dt);
      if (r.flowTimer <= 0) r.flowCombo = 0;
    }
    if (r.staminaRegenDelay <= 0 && r.stamina < r.maxStamina) {
      const regenRate = Math.abs(r.vx) < 45 ? PHYSICS.STAMINA_REGEN_IDLE : PHYSICS.STAMINA_REGEN_MOVING;
      r.stamina = Math.min(r.maxStamina, r.stamina + regenRate * dt);
    }

    // Damp squash and stretch back toward 1 & tick expressive animation timers
    r.squashX += (1 - r.squashX) * Math.min(1, dt * 14);
    r.squashY += (1 - r.squashY) * Math.min(1, dt * 14);
    r.flipTimer = Math.max(0, r.flipTimer - dt);
    r.throwTimer = Math.max(0, r.throwTimer - dt);
    r.landTimer = Math.max(0, r.landTimer - dt);
    r.skidTimer = Math.max(0, r.skidTimer - dt);
    r.dropThroughTimer = Math.max(0, r.dropThroughTimer - dt);
    r.grappleLineTimer = Math.max(0, r.grappleLineTimer - dt);
    r.jetpackActive = false;

    // Update afterimages
    for (let i = r.afterimages.length - 1; i >= 0; i--) {
      r.afterimages[i].alpha -= dt * 4.5;
      if (r.afterimages[i].alpha <= 0) r.afterimages.splice(i, 1);
    }

    // Regenerate a trap slowly if player has none
    if (!r.heldTrap && !r.finished && !r.eliminated) {
      r.trapRegenTimer += dt;
      const baseRegen = this.isCombatArenaMode() ? PHYSICS.TRAP_REGEN_TIME * 0.72 : PHYSICS.TRAP_REGEN_TIME;
      const regenTarget = baseRegen * classMeta.trapRegenMult;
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
        if (this.isCombatArenaMode() && r.eliminated) {
          r.koTimer = 0;
          return;
        }
        if (this.isCombatArenaMode() && this.track.arenaSpawns && this.track.arenaSpawns.length > 0) {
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
        r.grappleActive = false;
        r.ziplineId = null;
        r.cannonId = null;
        r.invulnTimer = this.isCombatArenaMode() ? 1.6 : 1.25;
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

    // Human Cannon ride state (suck-in -> explosive blast!)
    if (r.cannonId) {
      const cannon = this.track.cannons?.find((c) => c.id === r.cannonId);
      if (!cannon) {
        r.cannonId = null;
      } else {
        r.x = cannon.x;
        r.y = cannon.y;
        r.vx = 0;
        r.vy = 0;
        r.onGround = false;
        r.invulnTimer = Math.max(r.invulnTimer, 0.15);
        r.cannonTimer -= dt;
        if (r.cannonTimer <= 0) {
          r.vx = Math.cos(cannon.angle) * cannon.power;
          r.vy = Math.sin(cannon.angle) * cannon.power;
          r.facing = r.vx >= 0 ? 1 : -1;
          r.cannonId = null;
          r.flipTimer = 0.45;
          r.jumpsRemaining = Math.max(r.jumpsRemaining, classMeta.maxJumps - 1);
          r.squashX = 0.72;
          r.squashY = 1.36;
          this.particles.emitExplosion(cannon.x + Math.cos(cannon.angle) * 28, cannon.y + Math.sin(cannon.angle) * 28);
          this.spawnCallout('BOUM !', cannon.x, cannon.y - 44, '#EA580C', 1.15);
          this.callbacks.onSound?.('cannon_launch');
          this.trauma = Math.min(0.65, this.trauma + 0.22);
        }
        return;
      }
    }

    // Check Human Cannon entry
    if (this.track.cannons && r.stunTimer <= 0 && !r.ziplineId && !r.grappleActive) {
      for (const cannon of this.track.cannons) {
        if (cannon.cooldown > 0) continue;
        if (Math.hypot(r.x - cannon.x, r.y - 24 - cannon.y) < 34) {
          r.cannonId = cannon.id;
          r.cannonTimer = 0.28;
          r.ridesUsed += 1;
          cannon.cooldown = 0.7;
          r.x = cannon.x;
          r.y = cannon.y;
          r.vx = 0;
          r.vy = 0;
          this.particles.emitDust(cannon.x, cannon.y, 6, 0);
          return;
        }
      }
    }

    // Zipline ride state
    if (r.ziplineId) {
      const zip = this.track.ziplines?.find((z) => z.id === r.ziplineId);
      if (!zip) {
        r.ziplineId = null;
      } else {
        const dx = zip.x2 - zip.x1;
        const dy = zip.y2 - zip.y1;
        const len = Math.max(1, Math.hypot(dx, dy));
        const speed = 680;
        const dirSign = dx >= 0 ? 1 : -1;
        r.ziplineT += (speed / len) * dt;
        const t = Math.min(1, Math.max(0, r.ziplineT));
        r.x = zip.x1 + dx * t;
        r.y = zip.y1 + dy * t + 44;
        r.vx = (dx / len) * speed;
        r.vy = (dy / len) * speed;
        r.facing = dirSign as 1 | -1;
        r.onGround = false;
        if (Math.floor(this.elapsedTime * 30) % 2 === 0) {
          this.particles.emitDust(r.x, r.y - 44, 1, -dirSign);
        }
        if (input.jumpPressed || input.down || t >= 0.99) {
          r.ziplineId = null;
          r.ziplineCooldown = 0.4;
          r.jumpsRemaining = Math.max(r.jumpsRemaining, classMeta.maxJumps - 1);
          if (input.jumpPressed) {
            r.vy = -520;
            r.flipTimer = 0.28;
            if (r.isHuman) this.callbacks.onSound?.('jump');
          }
          r.jumpBufferTimer = 0;
        }
        return;
      }
    }

    // Check Zipline catch while airborne
    if (this.track.ziplines && !r.onGround && !r.grappleActive && r.ziplineCooldown <= 0 && r.vy > -260 && r.stunTimer <= 0) {
      for (const zip of this.track.ziplines) {
        const dx = zip.x2 - zip.x1;
        const dy = zip.y2 - zip.y1;
        const lenSq = dx * dx + dy * dy;
        if (lenSq < 1) continue;
        const hx = r.x;
        const hy = r.y - 44;
        const t = ((hx - zip.x1) * dx + (hy - zip.y1) * dy) / lenSq;
        if (t >= 0.02 && t <= 0.92) {
          const px = zip.x1 + dx * t;
          const py = zip.y1 + dy * t;
          if (Math.hypot(hx - px, hy - py) < 28) {
            r.ziplineId = zip.id;
            r.ziplineT = t;
            r.ridesUsed += 1;
            r.x = px;
            r.y = py + 44;
            this.particles.emitHitBurst(px, py, '#F59E0B', false);
            this.spawnCallout('TYRO !', px, py - 24, '#F59E0B', 0.95);
            if (r.isHuman) this.callbacks.onSound?.('zipline');
            return;
          }
        }
      }
    }

    const canControl = r.stunTimer <= 0 && r.rootTimer <= 0 && r.slipTimer <= 0;
    const inTruce = this.combatTruceTimer > 0;

    if (!canControl || r.dashTimer > 0 || inTruce) {
      r.attackHoldTime = 0;
      r.attackCharge = 0;
      r.chargeReadyPlayed = false;
    }

    // Trap deployment with directional aim (blocked during 3s opening truce!)
    if (canControl && !inTruce && input.trapPressed && r.heldTrap) {
      this.deployTrap(r, r.heldTrap, input);
      r.throwTimer = 0.22;
      r.heldTrap = null;
      r.trapRegenTimer = 0;
    }

    // Active Parry (tight defensive window, costs stamina, blocked during opening truce or exhaustion)
    if (
      canControl &&
      !inTruce &&
      input.parryPressed &&
      r.parryCooldown <= 0 &&
      r.parryTimer <= 0 &&
      r.exhaustedTimer <= 0
    ) {
      r.parryTimer = PHYSICS.PARRY_WINDOW;
      r.parryCooldown = PHYSICS.PARRY_COOLDOWN;
      this.spendStamina(r, PHYSICS.STAMINA_PARRY_COST);
      r.vx *= 0.45;
      r.squashX = 0.88;
      r.squashY = 1.14;
      this.particles.emitDust(r.x + r.facing * 12, r.y - 30, 3, r.facing);
    }

    // Unique Class Ultimate (requires 100 energy, balanced 24-30 dmg)
    if (canControl && !inTruce && input.ultPressed && r.ultimateEnergy >= 100 && !r.attackKind) {
      r.ultimateEnergy = 0;
      const ultKind = ULTIMATE_META[r.stickClass].attackKind;
      this.startAttack(r, ultKind);
    }

    // Dash trigger (requires stamina & not exhausted, opens Perfect Dodge window + Pyro flame burst!)
    if (
      canControl &&
      input.dashPressed &&
      r.dashCooldown <= 0 &&
      r.dashTimer <= 0 &&
      r.exhaustedTimer <= 0 &&
      r.stamina >= 10
    ) {
      const dir = input.right ? 1 : input.left ? -1 : r.facing;
      const aiMult = r.isHuman ? 1 : BOT_DIFFICULTY_META[this.botDifficulty].dashMult;
      r.facing = dir;
      r.dashDirX = dir;
      r.dashTimer = PHYSICS.DASH_DURATION;
      r.dodgeWindowTimer = PHYSICS.PERFECT_DODGE_WINDOW;
      r.dashCooldown = PHYSICS.DASH_COOLDOWN * classMeta.dashCooldownMult * aiMult;
      this.spendStamina(r, PHYSICS.STAMINA_DASH_COST);
      r.grappleActive = false;
      r.vx = dir * PHYSICS.DASH_SPEED;
      r.vy = 0;
      r.attackHoldTime = 0;
      r.attackCharge = 0;
      r.chargeReadyPlayed = false;
      r.squashX = 1.32;
      r.squashY = 0.72;
      this.particles.emitDust(r.x, r.y - 12, 6, -dir);
      if (r.stickClass === 'pyro') {
        this.particles.emitHitBurst(r.x - dir * 18, r.y - 24, '#EA580C', false);
        this.damageDestructiblePlatforms(r.x - dir * 18, r.y - 24, 58, 1, r);
      }
      if (r.isHuman) this.callbacks.onSound?.('dash');
    }

    // Attack & Hold-to-Charge Shoryuken Special State Machine (blocked during 3s opening truce!)
    if (canControl && !inTruce && !r.attackKind && r.attackCooldown <= 0) {
      if (input.attackHeld) {
        r.attackHoldTime += dt;
        r.attackBufferTimer = 0;
        if (r.attackHoldTime >= PHYSICS.SHORYUKEN_HOLD_DELAY) {
          const rawRatio =
            (r.attackHoldTime - PHYSICS.SHORYUKEN_HOLD_DELAY) / PHYSICS.SHORYUKEN_CHARGE_TIME;
          r.attackCharge = Math.min(1, Math.max(0, rawRatio));
          if (Math.floor(this.elapsedTime * 30) % 3 === 0) {
            this.particles.emitDust(
              r.x + (Math.random() - 0.5) * 26,
              r.y - 8 - Math.random() * 24,
              1,
              0,
            );
          }
          if (r.attackCharge >= 1 && !r.chargeReadyPlayed) {
            r.chargeReadyPlayed = true;
            r.squashX = 1.18;
            r.squashY = 0.84;
            this.particles.emitHitBurst(r.x, r.y - 24, '#F59E0B', false);
            if (r.isHuman) this.callbacks.onSound?.('charge_ready');
          }
          if (r.attackHoldTime >= PHYSICS.SHORYUKEN_MAX_HOLD) {
            this.startAttack(r, 'shoryuken');
          }
        }
      } else if (r.attackHoldTime > 0) {
        if (r.attackCharge >= PHYSICS.SHORYUKEN_MIN_RATIO) {
          this.startAttack(r, 'shoryuken');
        } else {
          this.startAttack(r, chooseAttackKind(r, input));
        }
      } else if (r.attackBufferTimer > 0) {
        this.startAttack(r, chooseAttackKind(r, input));
      }
    }

    // Update active attack & apply whiff recovery on missed heavy swings
    if (r.attackKind) {
      r.attackTimer -= dt;
      if (r.attackKind === 'shoryuken' && r.attackTimer > 0.14 && Math.floor(this.elapsedTime * 60) % 2 === 0) {
        this.pushAfterimage(r);
      }
      if (r.attackTimer <= 0) {
        const finishedSpec = ATTACK_SPECS[r.attackKind];
        if (finishedSpec.heavy && r.attackHitIds.length === 0 && !r.isBoss) {
          r.recoveryTimer = PHYSICS.WHIFF_RECOVERY_HEAVY;
        }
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

    // Movement integration (including Momentum-Preserving Pendulum Grapple Swing!)
    if (r.grappleActive && canControl) {
      const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      // Gravity + player swing pumping preserves & builds tangential arc speed
      r.vy += PHYSICS.GRAVITY * dt;
      if (moveDir !== 0) {
        r.facing = moveDir as 1 | -1;
        r.vx += moveDir * 780 * dt;
      }

      // Predict next torso position and project onto circular rope constraint
      let torsoX = r.x + r.vx * dt;
      let torsoY = r.y - 30 + r.vy * dt;
      const rx = torsoX - r.grappleAnchorX;
      const ry = torsoY - r.grappleAnchorY;
      const dist = Math.hypot(rx, ry) || 1;
      if (dist > r.grappleLength) {
        const nx = rx / dist;
        const ny = ry / dist;
        torsoX = r.grappleAnchorX + nx * r.grappleLength;
        torsoY = r.grappleAnchorY + ny * r.grappleLength;
        // Remove ONLY outward radial velocity so tangential momentum is 100% conserved!
        const vRad = r.vx * nx + r.vy * ny;
        if (vRad > 0) {
          r.vx -= vRad * nx;
          r.vy -= vRad * ny;
        }
        // Subtle tangential swing drive so swings feel exhilaratingly fast
        const tx = -ny;
        const ty = nx;
        const vTan = r.vx * tx + r.vy * ty;
        if (Math.abs(vTan) < 620) {
          const boostSign = vTan >= 0 ? 1 : -1;
          r.vx += tx * boostSign * 140 * dt;
          r.vy += ty * boostSign * 140 * dt;
        }
      }
      r.x = torsoX;
      r.y = torsoY + 30;
      r.onGround = false;
      r.grappleLineX = r.grappleAnchorX;
      r.grappleLineY = r.grappleAnchorY;

      // Release when Jump released (after tiny latch grace), Down pressed, or swung high past anchor
      const shouldRelease =
        (!input.jumpHeld && r.grappleLineTimer <= 0) ||
        input.down ||
        (ry < -28 && r.vy < -180);
      if (shouldRelease) {
        r.grappleActive = false;
        r.grappleCooldown = 0.28;
        // Momentum slingshot boost on release — NEVER cuts forward speed!
        r.vx *= 1.16;
        r.vy = Math.min(r.vy * 1.1, r.vy - 110);
        r.jumpsRemaining = Math.max(r.jumpsRemaining, classMeta.maxJumps - 1);
        r.flipTimer = 0.34;
        this.pushAfterimage(r);
        this.particles.emitJumpDust(r.x, r.y, 'double', r.facing, '#2563EB', 1.15);
      }
      return;
    } else if (r.grappleActive && !canControl) {
      r.grappleActive = false;
    }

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
      const dodgeSpeedBonus = r.perfectDodgeBoostTimer > 0 ? 1.2 : 1;
      const exhaustedMult = r.exhaustedTimer > 0 ? 0.78 : 1;
      const flowSpeedMult = this.matchType === 'vector' ? 1 + Math.min(0.12, r.flowCombo * 0.04) : 1;
      const iceAccelMult = this.weather === 'ice' && r.onGround ? 0.62 : 1;
      if (moveDir !== 0) {
        if (r.onGround && !r.sliding && Math.abs(r.vx) > 210 && Math.sign(r.vx) === -moveDir) {
          r.skidTimer = 0.16;
          if (Math.floor(this.elapsedTime * 30) % 2 === 0) {
            this.particles.emitDust(r.x + Math.sign(r.vx) * 8, r.y, 2, -Math.sign(r.vx));
          }
        }
        r.facing = moveDir as 1 | -1;
        const diff = r.isHuman ? null : BOT_DIFFICULTY_META[this.botDifficulty];
        const vectorSlow = this.matchType === 'vector' ? 0.88 : 1;
        const maxSpeed =
          PHYSICS.RUN_MAX_SPEED *
          classMeta.speedMult *
          vectorSlow *
          flowSpeedMult *
          exhaustedMult *
          (diff ? diff.speedMult : 1) *
          dodgeSpeedBonus;
        const accel =
          (r.onGround ? PHYSICS.RUN_ACCEL : PHYSICS.AIR_ACCEL) *
          classMeta.speedMult *
          vectorSlow *
          iceAccelMult *
          exhaustedMult *
          (diff ? diff.accelMult : 1) *
          dodgeSpeedBonus;
        if (!r.sliding) {
          r.vx += moveDir * accel * dt;
          if (Math.abs(r.vx) > maxSpeed && Math.sign(r.vx) === moveDir) {
            r.vx += (moveDir * maxSpeed - r.vx) * Math.min(1, dt * 3.5);
          }
        }
      } else {
        const iceFrictionMult = this.weather === 'ice' && r.onGround ? 0.26 : 1;
        const friction =
          r.onGround ? (r.sliding ? 620 : PHYSICS.GROUND_FRICTION) * iceFrictionMult : PHYSICS.AIR_DRAG;
        if (Math.abs(r.vx) <= friction * dt) {
          r.vx = 0;
        } else {
          r.vx -= Math.sign(r.vx) * friction * dt;
        }
      }

      // Dynamic Wind weather pushes fighters horizontally (stronger while airborne)
      if (this.weather === 'wind' && !r.finished) {
        r.vx += this.windForce * (r.onGround ? 0.55 : 1.0) * dt;
      }

      // Effortless one-way drop-through on DOWN tap (so entering underground tunnels is 1-tap easy!)
      if (canControl && input.down && r.onGround && !r.attackKind) {
        const standingOnOneWay = this.track.platforms.some(
          (p) =>
            (p.kind === 'oneway' || p.kind === 'destructible') &&
            !p.broken &&
            r.x + 12 > p.x &&
            r.x - 12 < p.x + p.w &&
            Math.abs(r.y - p.y) <= 10,
        );
        if (standingOnOneWay) {
          r.dropThroughTimer = 0.24;
          r.onGround = false;
          r.vy = Math.max(r.vy, 160);
        }
      }

      // Fast-fall assist when holding DOWN in midair (Titan ground-pounds even faster!)
      if (canControl && input.down && !r.onGround && r.vy > -120 && r.dashTimer <= 0) {
        const fastFallAccel = r.stickClass === 'titan' ? 1650 : 1150;
        r.vy = Math.min(PHYSICS.MAX_FALL, r.vy + fastFallAccel * dt);
      }

      // Jump execution (ground/coyote, wall-jump, Momentum Pendulum Grapple Swing, or air-jump)
      const jumpAppearance = STICKMAN_APPEARANCES[r.colorIndex];
      if (r.jumpBufferTimer > 0) {
        if (r.coyoteTimer > 0) {
          r.vy = -PHYSICS.JUMP_SPEED;
          r.onGround = false;
          r.coyoteTimer = 0;
          r.jumpBufferTimer = 0;
          r.jumpsRemaining = classMeta.maxJumps - 1;
          r.sliding = false;
          r.squashX = 0.82;
          r.squashY = 1.22;
          this.particles.emitJumpDust(r.x, r.y, 'ground', -r.facing, jumpAppearance.bodyColor, 1);
          if (r.isHuman) this.callbacks.onSound?.('jump');
        } else if (r.wallSlideDir !== 0) {
          r.vx = -r.wallSlideDir * PHYSICS.WALL_JUMP_X;
          r.vy = -PHYSICS.WALL_JUMP_Y;
          r.facing = (-r.wallSlideDir) as 1 | -1;
          r.wallSlideDir = 0;
          r.jumpBufferTimer = 0;
          r.jumpsRemaining = classMeta.maxJumps - 1;
          r.flipTimer = 0.24;
          r.squashX = 0.8;
          r.squashY = 1.22;
          this.particles.emitJumpDust(r.x, r.y, 'wall', r.facing, jumpAppearance.bodyColor, 1.05);
          if (r.isHuman) this.callbacks.onSound?.('jump');
        } else {
          // Check if airborne near a Grapple Ring -> latch into REAL pendulum rope swing preserving momentum!
          // Let immediate floor double-jumps (fast upward burst far below a ceiling ring) double-jump cleanly first.
          const candidateRing = r.grappleCooldown <= 0 ? this.findNearestGrapplePoint(r) : null;
          const ringDist = candidateRing
            ? Math.hypot(r.x - candidateRing.x, r.y - 30 - candidateRing.y)
            : Infinity;
          const ring =
            candidateRing && (r.jumpsRemaining === 0 || r.vy > -380 || ringDist < 195)
              ? candidateRing
              : null;
          if (ring) {
            const dx = r.x - ring.x;
            const dy = r.y - 30 - ring.y;
            r.grappleActive = true;
            r.grappleAnchorX = ring.x;
            r.grappleAnchorY = ring.y;
            r.grappleLength = Math.max(72, Math.min(235, Math.hypot(dx, dy)));
            r.grappleLineTimer = 0.14;
            r.grappleLineX = ring.x;
            r.grappleLineY = ring.y;
            r.jumpBufferTimer = 0;
            r.ridesUsed += 1;
            // Preserve existing momentum! Only add gentle swing impulse if nearly stationary.
            if (Math.hypot(r.vx, r.vy) < 260) {
              r.vx += r.facing * 240;
            }
            r.squashX = 0.86;
            r.squashY = 1.16;
            this.particles.emitHitBurst(ring.x, ring.y, '#2563EB', false);
            this.spawnCallout('SWING !', ring.x, ring.y - 24, '#2563EB', 0.9);
            if (r.isHuman) this.callbacks.onSound?.('grapple');
          } else if (r.jumpsRemaining > 0) {
            r.vy = -PHYSICS.DOUBLE_JUMP_SPEED;
            r.jumpsRemaining -= 1;
            r.jumpBufferTimer = 0;
            r.sliding = false;
            r.flipTimer = 0.36;
            r.squashX = 0.84;
            r.squashY = 1.18;
            this.particles.emitJumpDust(r.x, r.y, 'double', 0, jumpAppearance.scarfColor, 1.05);
            this.pushAfterimage(r);
            if (r.isHuman) this.callbacks.onSound?.('double_jump');
          }
        }
      }

      // Jetpack flight! Hold Jump while airborne with Jetpack fuel to soar into sky routes!
      if (canControl && !r.onGround && input.jumpHeld && r.jetpackFuel > 0 && r.vy > -340) {
        r.jetpackActive = true;
        r.jetpackFuel = Math.max(0, r.jetpackFuel - dt * classMeta.jetpackDrainMult);
        r.vy = Math.max(PHYSICS.JETPACK_MAX_RISE, r.vy - PHYSICS.JETPACK_THRUST * dt);
        if (Math.floor(this.elapsedTime * 60) % 2 === 0) {
          this.particles.emitDust(r.x - r.facing * 9, r.y - 14, 2, -r.facing);
        }
      }

      // Variable jump height cut when jump released early while ascending (exempt rising Shoryuken & Jetpack)
      if (!input.jumpHeld && r.vy < -220 && r.attackKind !== 'shoryuken' && !r.jetpackActive) {
        r.vy *= 0.84;
      }

      // Apply gravity (smoother in Vector mode, Low Gravity modifier, clamped on wall slide, brief wall-run boost)
      const gravMod = this.modifiers.lowGravity ? 0.58 : 1;
      const grav = (this.matchType === 'vector' ? PHYSICS.GRAVITY * 0.9 : PHYSICS.GRAVITY) * gravMod;
      r.vy += grav * dt;
      if (r.wallSlideDir !== 0 && !r.onGround && r.vy < -35 && r.wallRunTimer <= 0 && (this.matchType === 'vector' || input.up)) {
        r.wallRunTimer = 0.26;
        r.vy = Math.min(r.vy, -260);
        this.particles.emitDust(r.x + r.wallSlideDir * 10, r.y - 20, 3, -r.wallSlideDir);
        this.addFlowBonus(r, 'WALL-RUN', '#7C3AED');
      }
      if (r.wallSlideDir !== 0 && r.vy > PHYSICS.WALL_SLIDE_MAX_FALL) {
        r.vy = PHYSICS.WALL_SLIDE_MAX_FALL;
      } else if (r.vy > PHYSICS.MAX_FALL) {
        r.vy = PHYSICS.MAX_FALL;
      }
    }

    const wasOnGround = r.onGround;
    const preLandVy = r.vy;
    const dropThrough = (input.down && input.jumpPressed) || r.dropThroughTimer > 0;
    this.moveAndCollide(r, dt, dropThrough);

    // Landing squash, crouch absorb, Vector parkour Roll, dust cloud & Titan Ground-Pound shockwave!
    if (!wasOnGround && r.onGround) {
      const landStrength = Math.max(0.85, Math.min(1.75, preLandVy / 460));
      const landAppearance = STICKMAN_APPEARANCES[r.colorIndex];
      r.squashX = 1.2 + Math.min(0.16, (landStrength - 0.85) * 0.16);
      r.squashY = 0.8 - Math.min(0.14, (landStrength - 0.85) * 0.14);
      r.flipTimer = 0;
      r.landTimer = landStrength > 1.3 ? 0.18 : 0.14;
      if (preLandVy > 430 && Math.abs(r.vx) > 165 && (this.matchType === 'vector' || input.down)) {
        r.rollTimer = 0.42;
        r.vx *= 1.08;
        if (this.matchType === 'vector') {
          this.addFlowBonus(r, 'ROULADE', '#2563EB');
        }
      }
      this.particles.emitJumpDust(r.x, r.y, 'land', 0, landAppearance.bodyColor, landStrength);
      if (preLandVy > 650) {
        this.trauma = Math.min(0.45, this.trauma + 0.08);
      }

      // Titan Class Perk: Ground-Pound shockwave when landing fast while holding DOWN!
      if (r.stickClass === 'titan' && input.down && preLandVy > 560 && !inTruce) {
        this.damageDestructiblePlatforms(r.x, r.y + 4, 115, 2, r);
        this.particles.emitHeavyInkImpact(r.x, r.y, '#D97706', landAppearance.bodyColor, 0, 1.3);
        this.spawnCallout('SÉISME !', r.x, r.y - 54, '#D97706', 1.15);
        this.callbacks.onSound?.('hammer');
        this.trauma = Math.min(0.65, this.trauma + 0.22);
        for (const other of this.racers) {
          if (other.id === r.id || other.eliminated || other.koTimer > 0 || other.invulnTimer > 0 || other.isRemote) continue;
          const dist = Math.hypot(other.x - r.x, other.y - r.y);
          if (dist < 130) {
            if (this.tryPerfectDodge(other)) continue;
            other.vx = (other.x >= r.x ? 1 : -1) * 420;
            other.vy = -440;
            other.stunTimer = 0.48;
            other.onGround = false;
            other.lastHitById = r.id;
            other.lastHitTimer = 4.0;
            if (this.isCombatArenaMode()) {
              other.hp = Math.max(0, other.hp - 18);
              if (other.hp <= 0) this.triggerKO(other, 'K.O.!');
            }
          }
        }
      }
    }

    // Distance-synced run cycle (no skating!)
    if (r.onGround && Math.abs(r.vx) > 20 && !r.sliding) {
      r.runCycle += Math.abs(r.vx) * dt * 0.042;
    }

    // Update checkpoints (race & vector modes)
    if (this.matchType === 'race' || this.matchType === 'vector') {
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
      this.isCombatArenaMode() &&
      bounds &&
      (r.x < bounds.minX - 160 || r.x > bounds.maxX + 160 || r.y > this.track.deathY)
    ) {
      this.triggerKO(r, 'ÉJECTÉ!');
    } else if (r.y > this.track.deathY) {
      this.triggerKO(r, 'CHUTE!');
    }

    // Finish line check (race & vector modes)
    if ((this.matchType === 'race' || this.matchType === 'vector') && !r.finished && r.x >= this.track.length) {
      r.finished = true;
      r.finishTime = this.raceTime;
      this.spawnCallout(this.matchType === 'vector' ? 'ÉVASION!' : 'ARRIVÉE!', r.x, r.y - 78, '#059669', 1.3);
      this.particles.emitHitBurst(r.x, r.y - 36, '#059669', true);
      if (r.controlSlot === 0 && this.mode === 'online') {
        this.callbacks.onNetworkFinish?.(this.raceTime);
      }
    }
  }

  private startAttack(r: RacerState, kind: AttackKind): void {
    const spec = ATTACK_SPECS[kind];
    r.attackKind = kind;
    r.attackDuration = spec.duration;
    r.attackTimer = spec.duration;
    r.attackHitIds = [];
    r.attackBufferTimer = 0;
    r.attackHoldTime = 0;
    r.attackCharge = 0;
    r.chargeReadyPlayed = false;
    r.attackCooldown = spec.cooldown;

    // Spend tactical stamina on attacks (heavies cost more)
    this.spendStamina(r, spec.heavy ? PHYSICS.STAMINA_HEAVY_ATK_COST : PHYSICS.STAMINA_LIGHT_ATK_COST);

    if (kind === 'jab' || kind === 'cross' || kind === 'spin_kick' || kind === 'combo_finisher') {
      r.comboStep = (r.comboStep + 1) % 3;
      r.comboResetTimer = 0.85;
    } else if (kind === 'shoryuken') {
      r.comboStep = 0;
      r.comboResetTimer = 0;
    }

    const appearance = STICKMAN_APPEARANCES[r.colorIndex];

    // Weapon ammo consumption helper (skipped when Armes infinies modifier is active!)
    const consumeWeaponUse = () => {
      if (r.heldWeapon && !this.modifiers.infiniteWeapons) {
        r.weaponAmmo = Math.max(0, r.weaponAmmo - 1);
        if (r.weaponAmmo <= 0) {
          r.heldWeapon = null;
          r.weaponMaxAmmo = 0;
          this.particles.emitDust(r.x + r.facing * 16, r.y - 26, 5, r.facing);
        }
      }
    };

    if (kind === 'katana_slash') {
      consumeWeaponUse();
      r.vx = r.facing * Math.max(Math.abs(r.vx), 390);
      r.squashX = 1.22;
      r.squashY = 0.84;
      this.pushAfterimage(r);
      const baseAngle = r.facing === 1 ? -1.35 : Math.PI - 1.35;
      this.smears.push({
        x: r.x + r.facing * 26,
        y: r.y - 32,
        radius: 72,
        startAngle: baseAngle,
        endAngle: baseAngle + (r.facing === 1 ? 2.5 : -2.5),
        color: '#E11D48',
        life: 0.18,
        maxLife: 0.18,
        thickness: 12,
      });
      this.smears.push({
        x: r.x + r.facing * 26,
        y: r.y - 32,
        radius: 58,
        startAngle: baseAngle + 0.15,
        endAngle: baseAngle + (r.facing === 1 ? 2.2 : -2.2),
        color: '#141418',
        life: 0.16,
        maxLife: 0.16,
        thickness: 6,
      });
      if (r.isHuman) this.callbacks.onSound?.('katana');
      return;
    }

    if (kind === 'hammer_slam') {
      consumeWeaponUse();
      r.vx = r.facing * Math.max(Math.abs(r.vx), 240);
      if (r.onGround) {
        r.vy = -170;
        r.onGround = false;
      }
      r.squashX = 1.28;
      r.squashY = 0.76;
      this.particles.emitJumpDust(r.x + r.facing * 28, r.y, 'land', r.facing, '#D97706', 1.45);
      const baseAngle = r.facing === 1 ? -1.7 : Math.PI - 1.1;
      this.smears.push({
        x: r.x + r.facing * 24,
        y: r.y - 32,
        radius: 74,
        startAngle: baseAngle,
        endAngle: baseAngle + (r.facing === 1 ? 2.4 : -2.4),
        color: '#D97706',
        life: 0.24,
        maxLife: 0.24,
        thickness: 15,
      });
      if (r.isHuman) this.callbacks.onSound?.('hammer');
      return;
    }

    if (kind === 'cannon_shot') {
      consumeWeaponUse();
      // Classic Stick Fight heavy recoil!
      r.vx = -r.facing * 410;
      r.vy = Math.min(r.vy, -145);
      r.onGround = false;
      r.squashX = 0.76;
      r.squashY = 1.24;
      const muzzleX = r.x + r.facing * 32;
      const muzzleY = r.y - 34;
      this.weaponProjectiles.push({
        id: `proj_${this.nextEntitySeq++}`,
        kind: 'cannonball',
        ownerId: r.id,
        x: muzzleX,
        y: muzzleY,
        vx: r.facing * 720,
        vy: -55,
        originX: muzzleX,
        originY: muzzleY,
        lifeTimer: 1.5,
        maxLife: 1.5,
        returning: false,
        latchedTargetId: null,
      });
      this.particles.emitHeavyInkImpact(muzzleX, muzzleY, '#F59E0B', '#141418', r.facing, 0.9);
      this.trauma = Math.min(0.6, this.trauma + 0.16);
      if (r.isHuman) this.callbacks.onSound?.('cannon');
      return;
    }

    if (kind === 'grapple_shot') {
      consumeWeaponUse();
      const originX = r.x + r.facing * 20;
      const originY = r.y - 34;
      this.weaponProjectiles.push({
        id: `proj_${this.nextEntitySeq++}`,
        kind: 'grapple_hook',
        ownerId: r.id,
        x: originX,
        y: originY,
        vx: r.facing * 880,
        vy: -25,
        originX,
        originY,
        lifeTimer: 0.72,
        maxLife: 0.72,
        returning: false,
        latchedTargetId: null,
      });
      if (r.isHuman) this.callbacks.onSound?.('grapple');
      return;
    }

    if (kind === 'whip_lash') {
      consumeWeaponUse();
      r.squashX = 1.24;
      r.squashY = 0.84;
      this.smears.push({
        x: r.x + r.facing * 52,
        y: r.y - 30,
        radius: 68,
        startAngle: r.facing === 1 ? -0.45 : Math.PI - 0.45,
        endAngle: r.facing === 1 ? 0.55 : Math.PI + 0.55,
        color: '#9333EA',
        life: 0.18,
        maxLife: 0.18,
        thickness: 8,
      });
      if (r.isHuman) this.callbacks.onSound?.('swing');
      return;
    }

    if (kind === 'shield_bash') {
      consumeWeaponUse();
      if (r.weaponAmmo <= 0) r.shieldCharges = 0;
      r.vx = r.facing * Math.max(Math.abs(r.vx), 360);
      r.squashX = 1.2;
      r.squashY = 0.82;
      this.particles.emitDust(r.x + r.facing * 18, r.y - 26, 4, r.facing);
      if (r.isHuman) this.callbacks.onSound?.('hammer');
      return;
    }

    if (kind === 'ult_ninja' || kind === 'ult_titan' || kind === 'ult_acrobate' || kind === 'ult_pyro') {
      const meta = ULTIMATE_META[r.stickClass];
      r.invulnTimer = Math.max(r.invulnTimer, 0.34);
      if (kind === 'ult_ninja') {
        r.vx = r.facing * 640;
        r.vy = -80;
        this.pushAfterimage(r);
      } else if (kind === 'ult_titan') {
        r.vy = -210;
        r.onGround = false;
        this.damageDestructiblePlatforms(r.x, r.y + 4, 155, 2, r);
      } else if (kind === 'ult_acrobate') {
        r.vy = -420;
        r.vx = r.facing * 320;
        r.onGround = false;
      } else {
        this.damageDestructiblePlatforms(r.x, r.y - 24, 160, 2, r);
      }
      this.particles.emitHeavyInkImpact(r.x, r.y - 28, meta.color, appearance.bodyColor, r.facing, 1.35);
      this.spawnCallout(`${meta.name.toUpperCase()}!`, r.x, r.y - 82, meta.color, 1.28);
      this.smears.push({
        x: r.x + r.facing * 18,
        y: r.y - 30,
        radius: 86,
        startAngle: 0,
        endAngle: Math.PI * 1.9,
        color: meta.color,
        life: 0.28,
        maxLife: 0.28,
        thickness: 12,
      });
      this.trauma = Math.min(0.65, this.trauma + 0.24);
      if (r.isHuman) this.callbacks.onSound?.('ultimate');
      return;
    }

    // Martial-arts momentum impulse
    if (kind === 'shoryuken') {
      r.vx = r.facing * 270;
      r.vy = -735;
      r.onGround = false;
      r.sliding = false;
      r.jumpsRemaining = Math.min(r.jumpsRemaining, 1);
      r.invulnTimer = Math.max(r.invulnTimer, 0.22);
      r.squashX = 0.72;
      r.squashY = 1.38;
      this.particles.emitHitBurst(r.x, r.y - 16, '#F59E0B', true);
      this.particles.emitHeavyInkImpact(r.x, r.y - 12, '#E11D48', appearance.bodyColor, r.facing, 1.1);
      this.particles.emitJumpDust(r.x, r.y, 'ground', -r.facing, appearance.bodyColor, 1.5);
      this.pushAfterimage(r);
      this.spawnCallout('SHORYU!!', r.x + r.facing * 12, r.y - 76, '#E11D48', 1.28);

      // Twin flaming rising spiral smears
      const baseAngle = r.facing === 1 ? -1.45 : Math.PI - 0.55;
      this.smears.push({
        x: r.x + r.facing * 14,
        y: r.y - 42,
        radius: 62,
        startAngle: baseAngle,
        endAngle: baseAngle + (r.facing === 1 ? 2.4 : -2.4),
        color: '#E11D48',
        life: 0.24,
        maxLife: 0.24,
        thickness: 12,
      });
      this.smears.push({
        x: r.x + r.facing * 18,
        y: r.y - 54,
        radius: 44,
        startAngle: baseAngle - 0.3,
        endAngle: baseAngle + (r.facing === 1 ? 2.0 : -2.0),
        color: '#F59E0B',
        life: 0.22,
        maxLife: 0.22,
        thickness: 8,
      });
      if (r.isHuman) this.callbacks.onSound?.('shoryuken');
      return;
    }

    if (kind === 'combo_finisher') {
      r.vx = r.facing * Math.max(Math.abs(r.vx), 360);
      r.vy = -210;
      r.onGround = false;
      r.squashX = 1.26;
      r.squashY = 0.78;
      this.pushAfterimage(r);
      this.particles.emitJumpDust(r.x, r.y, 'ground', -r.facing, appearance.accentColor, 1.25);
      const baseAngle = r.facing === 1 ? -1.2 : Math.PI - 1.2;
      this.smears.push({
        x: r.x + r.facing * 18,
        y: r.y - 32,
        radius: 58,
        startAngle: baseAngle,
        endAngle: baseAngle + (r.facing === 1 ? 2.6 : -2.6),
        color: '#E11D48',
        life: 0.2,
        maxLife: 0.2,
        thickness: 11,
      });
      this.smears.push({
        x: r.x + r.facing * 18,
        y: r.y - 32,
        radius: 42,
        startAngle: baseAngle + 0.2,
        endAngle: baseAngle + (r.facing === 1 ? 2.2 : -2.2),
        color: '#141418',
        life: 0.18,
        maxLife: 0.18,
        thickness: 7,
      });
      if (r.isHuman) this.callbacks.onSound?.('swing');
      return;
    }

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

  private moveAndCollide(r: RacerState, dt: number, dropThrough: boolean): void {
    const classMeta = STICKMAN_CLASS_META[r.stickClass];
    const halfW = PHYSICS.PLAYER_WIDTH / 2;
    const height = r.sliding || r.rollTimer > 0 ? PHYSICS.PLAYER_SLIDE_HEIGHT : PHYSICS.PLAYER_HEIGHT;
    const preVx = r.vx;

    // Horizontal move
    r.x += r.vx * dt;
    r.wallSlideDir = 0;

    for (const p of this.track.platforms) {
      if (
        p.broken ||
        p.kind === 'oneway' ||
        p.kind === 'destructible' ||
        p.kind === 'boost' ||
        p.kind === 'bounce' ||
        p.kind === 'hazard'
      ) {
        continue;
      }

      // Vector parkour Vault Box: running or jumping into it vaults cleanly over!
      if (p.kind === 'vault_box') {
        if (r.y > p.y + 4 && r.y - height < p.y + p.h && r.x + halfW > p.x && r.x - halfW < p.x + p.w) {
          if (r.vaultTimer <= 0 && (Math.abs(r.vx) > 90 || !r.onGround)) {
            r.vaultTimer = 0.28;
            r.y = Math.min(r.y, p.y - 2);
            r.vy = -265;
            r.vx = (r.vx !== 0 ? Math.sign(r.vx) : r.facing) * Math.max(Math.abs(r.vx), 310);
            r.onGround = false;
            r.squashX = 1.24;
            r.squashY = 0.78;
            this.spendStamina(r, PHYSICS.STAMINA_VAULT_COST);
            this.particles.emitDust(r.x, p.y, 4, -r.facing);
            if (this.matchType === 'vector') {
              this.addFlowBonus(r, 'VAULT', '#2563EB');
            } else if (r.isHuman) {
              this.spawnCallout('VAULT !', r.x, p.y - 52, '#2563EB', 0.88);
            }
            if (r.isHuman) this.callbacks.onSound?.('vault');
          }
        }
        continue;
      }

      // Vector overhead beam: slides cleanly under, standing hits/slows down!
      if (p.kind === 'overhead_beam') {
        if (r.y > p.y + 2 && r.y - height < p.y + p.h && r.x + halfW > p.x && r.x - halfW < p.x + p.w) {
          if (r.vx > 0) {
            r.x = p.x - halfW;
            r.vx = Math.min(r.vx * 0.35, -80);
          } else if (r.vx < 0) {
            r.x = p.x + p.w + halfW;
            r.vx = Math.max(r.vx * 0.35, 80);
          }
          r.stunTimer = Math.max(r.stunTimer, 0.16);
          if (r.isHuman) {
            this.spawnCallout('GLISSE !', r.x, p.y - 24, '#EA580C', 0.85);
          }
        }
        continue;
      }

      if (r.y > p.y + 4 && r.y - height < p.y + p.h - 4) {
        if (r.x + halfW > p.x && r.x - halfW < p.x + p.w) {
          // Wall-Bounce combo check when a stunned fighter slams fast into a wall!
          if (r.stunTimer > 0 && r.wallBounceCooldown <= 0 && Math.abs(preVx) >= PHYSICS.WALL_BOUNCE_MIN_VX) {
            r.x = preVx > 0 ? p.x - halfW : p.x + p.w + halfW;
            r.vx = -preVx * 0.62;
            r.vy = -275;
            r.wallBounceCooldown = 0.65;
            r.stunTimer = Math.max(r.stunTimer, 0.38);
            this.particles.emitHeavyInkImpact(r.x, r.y - 28, '#F59E0B', '#141418', Math.sign(r.vx), 0.9);
            this.spawnCallout('REBOND !', r.x, r.y - 60, '#F59E0B', 1.05);
            this.callbacks.onSound?.('wall_bounce');
            if (this.isCombatArenaMode() && r.hp > 8) {
              r.hp = Math.max(1, r.hp - 8);
            }
            continue;
          }

          // Vector/parkour Ledge Grab & Mantle when brushing top corner of a ledge midair
          if (!r.onGround && r.vy > -120 && r.vy < 320 && r.y - height < p.y && r.y > p.y + 4 && r.y <= p.y + 26 && r.ledgeGrabTimer <= 0 && r.stunTimer <= 0) {
            r.ledgeGrabTimer = 0.24;
            r.y = p.y;
            r.vy = -310;
            r.vx = (preVx >= 0 ? 1 : -1) * Math.max(Math.abs(preVx), 175);
            this.particles.emitDust(r.x, p.y, 4, 0);
            if (this.matchType === 'vector' && r.isHuman) {
              this.spawnCallout('MANTLE !', r.x, p.y - 48, '#059669', 0.85);
            }
            continue;
          }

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
      if (p.broken || p.kind === 'overhead_beam') continue;
      if (r.x + halfW <= p.x + 2 || r.x - halfW >= p.x + p.w - 2) continue;

      if (p.kind === 'vault_box') {
        if (!dropThrough && r.vy >= 0 && prevY <= p.y + 16 && r.y >= p.y) {
          r.y = p.y;
          r.vy = 0;
          r.onGround = true;
          r.coyoteTimer = PHYSICS.COYOTE_TIME;
          r.jumpsRemaining = classMeta.maxJumps;
        }
        continue;
      }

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
          r.jumpsRemaining = classMeta.maxJumps - 1;
          r.squashX = 0.74;
          r.squashY = 1.34;
          this.particles.emitHitBurst(r.x, p.y, '#2563EB', false);
          if (r.isHuman) this.callbacks.onSound?.('spring');
        }
        continue;
      }

      if (p.kind === 'oneway' || p.kind === 'destructible') {
        if (!dropThrough && r.vy >= 0 && prevY <= p.y + 12 && r.y >= p.y) {
          r.y = p.y;
          r.vy = 0;
          r.onGround = true;
          r.coyoteTimer = PHYSICS.COYOTE_TIME;
          r.jumpsRemaining = classMeta.maxJumps;
        }
        continue;
      }

      // Solid or wall top/bottom collision
      if (r.vy >= 0 && prevY <= p.y + 16 && r.y >= p.y) {
        r.y = p.y;
        r.vy = 0;
        r.onGround = true;
        r.coyoteTimer = PHYSICS.COYOTE_TIME;
        r.jumpsRemaining = classMeta.maxJumps;
      } else if (r.vy < 0 && prevY - height >= p.y + p.h - 16 && r.y - height <= p.y + p.h) {
        r.y = p.y + p.h + height;
        r.vy = 0;
      }
    }
  }

  private registerComboHit(attacker: RacerState, target: RacerState | null): void {
    attacker.comboCount += 1;
    attacker.comboTimer = PHYSICS.COMBO_WINDOW;
    if (attacker.comboCount > attacker.maxCombo) {
      attacker.maxCombo = attacker.comboCount;
    }
    if (target) {
      target.comboCount = 0;
      target.comboTimer = 0;
    }
    if (attacker.isHuman && attacker.comboCount >= 2) {
      this.callbacks.onComboHit?.(attacker.comboCount);
    }
  }

  private resolveCombatHits(): void {
    for (const attacker of this.racers) {
      if (!attacker.attackKind || attacker.koTimer > 0 || attacker.eliminated || attacker.isRemote) continue;
      const spec = ATTACK_SPECS[attacker.attackKind];
      const elapsed = attacker.attackDuration - attacker.attackTimer;
      if (elapsed < spec.activeStart || elapsed > spec.activeEnd) continue;

      const bossReachMult = attacker.isBoss ? 1.32 : 1;
      const hitCenterX = attacker.x + attacker.facing * (spec.reachX * 0.55 * bossReachMult);
      const hitCenterY = attacker.y - 30 * (attacker.bossScale || 1);
      const isWeaponMelee = attacker.attackKind === 'katana_slash' || attacker.attackKind === 'hammer_slam';

      // Heavy melee & hammer swings shatter destructible platforms!
      if ((spec.heavy || attacker.attackKind === 'hammer_slam') && !attacker.attackHitIds.includes('__dest__')) {
        const hitDest = this.damageDestructiblePlatforms(
          hitCenterX,
          hitCenterY + 18,
          spec.reachX * 0.72,
          attacker.attackKind === 'hammer_slam' ? 2 : 1,
          attacker,
        );
        if (hitDest > 0) attacker.attackHitIds.push('__dest__');
      }

      // Melee & weapon swings can detonate explosive TNT barrels!
      for (const barrel of this.barrels) {
        if (barrel.exploded) continue;
        const bdx = Math.abs(barrel.x - hitCenterX);
        const bdy = Math.abs(barrel.y - 20 - hitCenterY);
        if (bdx <= spec.reachX * 0.72 * bossReachMult && bdy <= spec.reachY + 12) {
          this.detonateBarrel(barrel, attacker);
        }
      }

      for (const target of this.racers) {
        if (target.id === attacker.id || target.koTimer > 0 || target.eliminated || target.invulnTimer > 0) continue;
        // No friendly fire between co-op Raid allies!
        if (this.matchType === 'raid' && attacker.isAlly && target.isAlly) continue;
        if (attacker.attackHitIds.includes(target.id)) continue;

        const dx = Math.abs(target.x - hitCenterX);
        const dy = Math.abs(target.y - 28 - hitCenterY);
        if (dx <= spec.reachX * 0.65 * bossReachMult && dy <= spec.reachY * bossReachMult) {
          // Attack Clash check: simultaneous opposing melee swings spark & bounce back!
          if (target.attackKind && !target.isRemote && target.id !== attacker.id) {
            const tSpec = ATTACK_SPECS[target.attackKind];
            const tElapsed = target.attackDuration - target.attackTimer;
            if (tElapsed >= tSpec.activeStart && tElapsed <= tSpec.activeEnd) {
              const clashDir = attacker.x <= target.x ? -1 : 1;
              attacker.attackKind = null;
              attacker.attackTimer = 0;
              attacker.attackCooldown = 0.22;
              attacker.vx = clashDir * 290;
              target.attackKind = null;
              target.attackTimer = 0;
              target.attackCooldown = 0.22;
              target.vx = -clashDir * 290;
              const cx = (attacker.x + target.x) * 0.5;
              const cy = (attacker.y + target.y) * 0.5 - 30;
              this.hitstopTimer = Math.max(this.hitstopTimer, 0.065);
              this.particles.emitHitBurst(cx, cy, '#F59E0B', true);
              this.spawnCallout('CHOC !', cx, cy - 28, '#F59E0B', 1.15);
              this.callbacks.onSound?.('clash');
              continue;
            }
          }

          attacker.attackHitIds.push(target.id);

          // Active Parry check: negates hit, stuns attacker briefly, grants +25 ult & +35 stamina!
          if (target.parryTimer > 0 && !target.isRemote) {
            target.parryTimer = 0;
            target.ultimateEnergy = Math.min(100, target.ultimateEnergy + 25);
            target.stamina = Math.min(target.maxStamina, target.stamina + 35);
            target.exhaustedTimer = 0;
            attacker.stunTimer = 0.62;
            attacker.vx = -attacker.facing * 260;
            attacker.attackKind = null;
            this.hitstopTimer = Math.max(this.hitstopTimer, 0.07);
            this.particles.emitHitBurst(target.x, target.y - 30, '#F59E0B', true);
            this.spawnCallout('PARADE !', target.x, target.y - 68, '#F59E0B', 1.18);
            this.callbacks.onSound?.('parry');
            continue;
          }

          // Shield block check: absorbs up to 2 hits
          if (target.shieldCharges > 0 && !target.isRemote) {
            target.shieldCharges -= 1;
            if (target.shieldCharges <= 0 && target.heldWeapon === 'shield') {
              target.heldWeapon = null;
              target.weaponAmmo = 0;
            }
            target.vx = attacker.facing * 210;
            this.particles.emitHitBurst(target.x, target.y - 30, '#38BDF8', false);
            this.spawnCallout('BLOQUÉ !', target.x, target.y - 64, '#38BDF8', 1.0);
            this.callbacks.onSound?.('parry');
            continue;
          }

          // Perfect Dodge check during Dash!
          if (this.tryPerfectDodge(target)) {
            target.ultimateEnergy = Math.min(100, target.ultimateEnergy + 20);
            continue;
          }

          attacker.hitsLanded += 1;
          attacker.ultimateEnergy = Math.min(100, attacker.ultimateEnergy + 12);
          target.ultimateEnergy = Math.min(100, target.ultimateEnergy + 9);
          if (isWeaponMelee) attacker.weaponHitsLanded += 1;
          this.registerComboHit(attacker, target);

          if (!spec.heavy) {
            attacker.attackCooldown = Math.min(attacker.attackCooldown, 0.055);
          }

          const isCounterHit = target.recoveryTimer > 0;
          const counterMult = isCounterHit ? 1.25 : 1;
          const comboMult = computeComboMultiplier(attacker.comboCount);
          const classMeta = STICKMAN_CLASS_META[attacker.stickClass];
          let effectiveDamage = Math.round(
            spec.damage * comboMult * counterMult * (attacker.isBoss ? 1.25 : 1),
          );
          if (this.modifiers.oneHitKO) {
            effectiveDamage = target.isBoss ? Math.max(effectiveDamage, 45) : Math.max(effectiveDamage, target.maxHp);
          }
          const isHeavyImpact = spec.heavy || attacker.comboCount >= 3 || isCounterHit;
          const lightComboTighten = !spec.heavy && attacker.comboCount <= 2 ? 0.72 : 1;

          const kbScale =
            (this.isCombatArenaMode()
              ? 1 + (1 - Math.max(0, target.hp - effectiveDamage) / target.maxHp) * 0.68
              : 1) *
            (0.92 + comboMult * 0.12) *
            lightComboTighten *
            classMeta.knockbackMult *
            (target.isBoss ? 0.65 : 1);
          const knockVx =
            attacker.attackKind === 'whip_lash'
              ? -attacker.facing * 280
              : attacker.facing * spec.knockX * kbScale;
          const knockVy = spec.knockY * (this.isCombatArenaMode() ? 1.08 : 1);

          if (!target.isRemote) {
            target.vx = knockVx;
            target.vy = knockVy;
            target.stunTimer = spec.stun * (attacker.comboCount >= 3 ? 1.12 : 1);
            target.hitFlashTimer = 0.08;
            target.onGround = false;
            target.attackKind = null;
            target.sliding = false;
            target.grappleActive = false;
            target.ziplineId = null;
            target.squashX = 0.72;
            target.squashY = 1.3;
            target.lastHitById = attacker.id;
            target.lastHitTimer = 4.0;

            if (this.isCombatArenaMode()) {
              target.hp = Math.max(0, target.hp - effectiveDamage);
              if (target.hp <= 0) {
                this.triggerKO(target, 'K.O.!');
              }
            }
          }

          const impactX = (attacker.x + target.x) * 0.5;
          const impactY = target.y - 32;
          const attackerApp = STICKMAN_APPEARANCES[attacker.colorIndex];
          const color = isCounterHit ? '#F59E0B' : attacker.comboCount >= 4 ? '#E11D48' : attackerApp.accentColor;
          const involvesHuman = attacker.isHuman || target.isHuman;
          const comboLabel = isCounterHit
            ? 'CONTRE !'
            : attacker.comboCount >= 2
              ? `${attacker.comboCount}x ${getComboRankLabel(attacker.comboCount)}`
              : spec.callout;

          this.triggerImpactJuice(
            impactX,
            impactY,
            isHeavyImpact,
            comboLabel,
            color,
            involvesHuman,
            attacker.facing,
            attackerApp.bodyColor,
            isHeavyImpact ? Math.min(1.55, 1 + (attacker.comboCount - 1) * 0.12) : 1,
          );

          if (this.mode === 'online' && attacker.controlSlot === 0) {
            this.callbacks.onNetworkHit?.({
              targetId: target.id,
              attackerId: attacker.id,
              vx: knockVx,
              vy: knockVy,
              stun: spec.stun,
              damage: effectiveDamage,
              heavy: isHeavyImpact,
              callout: comboLabel,
            });
          }
        }
      }
    }
  }

  public deployTrap(owner: RacerState, kind: TrapKind, aimInput?: InputState): ActiveTrap {
    const id = `${owner.id}_t_${this.nextTrapSeq++}`;
    let vx = 0;
    let vy = 0;
    let x = owner.x - owner.facing * 24;
    let y = owner.y - 6;

    const aimX = aimInput ? (aimInput.right ? 1 : 0) - (aimInput.left ? 1 : 0) : 0;
    const aimY = aimInput ? (aimInput.down ? 1 : 0) - (aimInput.up ? 1 : 0) : 0;

    if (kind === 'shuriken') {
      const dirX = aimX !== 0 || aimY !== 0 ? aimX : owner.facing;
      const len = Math.hypot(dirX, aimY) || 1;
      x = owner.x + owner.facing * 22;
      y = owner.y - 32;
      vx = (dirX / len) * 760;
      vy = (aimY / len) * 760;
    } else if (kind === 'bomb') {
      x = owner.x + owner.facing * 20;
      y = owner.y - 34;
      const baseSpeed = 410 + Math.max(0, owner.vx * owner.facing) * 0.45;
      vx = (aimX !== 0 ? aimX : owner.facing) * baseSpeed;
      vy = aimY < 0 ? -520 : aimY > 0 ? -150 : -340;
    } else if (kind === 'spring') {
      x = owner.x - owner.facing * 18;
      y = owner.y - 4;
      vx = -owner.facing * 60;
      vy = -80;
    } else {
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

    // Ninja Class Perk: Shurikens launch as a 3-shuriken fan!
    if (kind === 'shuriken' && owner.stickClass === 'ninja') {
      for (const spreadVy of [-125, 125]) {
        this.traps.push({
          ...trap,
          id: `${owner.id}_t_${this.nextTrapSeq++}`,
          vy: spreadVy,
        });
      }
    }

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
        t.y += t.vy * dt;
        // Shurikens can detonate explosive TNT barrels!
        let hitBarrel = false;
        for (const b of this.barrels) {
          if (b.exploded) continue;
          if (Math.abs(t.x - b.x) < 24 && Math.abs(t.y - (b.y - 20)) < 28) {
            const owner = this.racers.find((r) => r.id === t.ownerId) ?? null;
            this.detonateBarrel(b, owner);
            this.traps.splice(i, 1);
            hitBarrel = true;
            break;
          }
        }
        if (hitBarrel) continue;

        // Stop shuriken if it hits a solid wall
        let hitWall = false;
        for (const p of this.track.platforms) {
          if (p.broken || (p.kind !== 'solid' && p.kind !== 'wall')) continue;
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
          if (p.broken || p.kind === 'boost' || p.kind === 'hazard') continue;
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
      const blastMult = owner ? STICKMAN_CLASS_META[owner.stickClass].blastRadiusMult : 1;
      const blastR = 135 * blastMult;
      this.particles.emitExplosion(trap.x, trap.y - 10);
      this.particles.emitHeavyInkImpact(trap.x, trap.y - 10, '#EA580C', '#141418', 0, 1.4);
      this.triggerImpactJuice(trap.x, trap.y - 12, true, 'BOUM!', '#EA580C');
      this.callbacks.onSound?.('explosion');
      this.damageDestructiblePlatforms(trap.x, trap.y - 10, blastR * 0.9, 2, owner ?? null);
      for (const r of this.racers) {
        if (r.koTimer > 0 || r.eliminated || r.invulnTimer > 0 || r.isRemote) continue;
        const dx = r.x - trap.x;
        const dy = r.y - 26 - trap.y;
        const dist = Math.hypot(dx, dy);
        if (dist < blastR) {
          if (this.tryPerfectDodge(r)) continue;
          const dir = dx >= 0 ? 1 : -1;
          r.vx = dir * 560;
          r.vy = -480;
          r.stunTimer = 0.72;
          r.hitFlashTimer = 0.1;
          r.onGround = false;
          if (owner && owner.id !== r.id) {
            owner.trapsHit += 1;
            this.registerComboHit(owner, r);
            r.lastHitById = owner.id;
            r.lastHitTimer = 4.0;
          }
          if (this.isCombatArenaMode()) {
            r.hp = Math.max(0, r.hp - 28);
            if (r.hp <= 0) this.triggerKO(r, 'K.O.!');
          }
        }
      }
      for (const b of this.barrels) {
        if (!b.exploded && Math.hypot(b.x - trap.x, b.y - 18 - trap.y) < 145 * blastMult) {
          this.detonateBarrel(b, owner ?? null);
        }
      }
    } else if (victim) {
      if (trap.kind === 'shuriken') {
        if (victim.parryTimer > 0 && !victim.isRemote) {
          victim.parryTimer = 0;
          victim.ultimateEnergy = Math.min(100, victim.ultimateEnergy + 25);
          this.particles.emitHitBurst(trap.x, trap.y, '#F59E0B', false);
          this.spawnCallout('PARADE !', victim.x, victim.y - 62, '#F59E0B', 1.08);
          this.callbacks.onSound?.('parry');
          return;
        }
        if (this.tryPerfectDodge(victim)) {
          return;
        }
      }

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
        if (owner && owner.id !== victim.id) {
          this.registerComboHit(owner, victim);
        }
        this.triggerImpactJuice(trap.x, trap.y, false, 'ZING!', '#E11D48', true, dir);
        if (this.isCombatArenaMode()) {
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
        if (this.isCombatArenaMode()) {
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

    // Spawn articulated Verlet Ragdoll tumbling body on every K.O.!
    const ragVx = Math.abs(r.vx) > 80 ? r.vx * 0.9 : -r.facing * 240;
    const ragVy = Math.min(-240, r.vy - 180);
    const app = STICKMAN_APPEARANCES[r.colorIndex % STICKMAN_APPEARANCES.length];
    this.ragdolls.push(
      spawnRagdoll(
        r.x,
        Math.min(r.y, this.track.deathY - 30),
        ragVx,
        ragVy,
        app.bodyColor,
        app.scarfColor,
        app.headStyle,
        r.bossScale || 1,
      ),
    );
    if (this.ragdolls.length > 6) this.ragdolls.shift();

    r.koTimer = 0.55;
    r.kosTaken += 1;
    r.comboCount = 0;
    r.comboTimer = 0;
    r.vx = -r.facing * 180;
    r.vy = -420;
    r.attackKind = null;
    r.grappleActive = false;
    r.ziplineId = null;
    r.cannonId = null;

    let killer: RacerState | undefined;
    if (this.isCombatArenaMode()) {
      if (r.lastHitById && r.lastHitTimer > 0 && r.lastHitById !== r.id) {
        killer = this.racers.find((k) => k.id === r.lastHitById);
        if (killer) killer.kosScored += 1;
      }
      if (this.matchType !== 'training') {
        r.stocks = Math.max(0, r.stocks - 1);
        if (r.stocks <= 0) {
          r.eliminated = true;
          if (r.isBoss) {
            this.bossesDefeated += 1;
            if (this.activeBossId === r.id) this.activeBossId = null;
            this.spawnCallout('BOSS VAINCU !!', r.x, Math.min(r.y - 72, this.track.deathY - 110), '#F59E0B', 1.45);
          }
        }
      }
      if (this.impactFlashCooldown <= 0) {
        this.impactFlashTimer = 0.055;
        this.impactFlashCooldown = 0.45;
      }
      this.impactFocusX = r.x;
      this.impactFocusY = Math.min(r.y - 24, this.track.deathY - 60);
      this.impactBursts.push({
        x: this.impactFocusX,
        y: this.impactFocusY,
        color: '#E11D48',
        life: 0.24,
        maxLife: 0.24,
        heavy: true,
        angle: (this.elapsedTime * 7) % (Math.PI * 2),
      });
      this.koFinisherBursts.push({
        id: this.nextEntitySeq++,
        x: this.impactFocusX,
        y: this.impactFocusY,
        kind: killer?.koEffectId ?? 'classic',
        color: killer ? STICKMAN_APPEARANCES[killer.colorIndex].accentColor : '#E11D48',
        life: 0.65,
        maxLife: 0.65,
      });
      this.hitstopTimer = 0.045;
      if (!this.demoMode) {
        const b = this.track.arenaBounds ?? { minX: 100, maxX: 1000, minY: 80, maxY: 540 };
        this.koZoomTimer = 0.65;
        this.koZoomX = Math.max(b.minX + 80, Math.min(b.maxX - 80, r.x));
        this.koZoomY = Math.max(150, Math.min(360, r.y - 24));
        const remainingAlive = this.racers.filter((x) => !x.eliminated).length;
        if (r.isBoss || remainingAlive <= 1) {
          this.koSlowMoTimer = 0.85;
        }
      }
    }

    const koApp = STICKMAN_APPEARANCES[r.colorIndex];
    const splashY = Math.min(r.y, this.track.deathY - 40);
    this.particles.emitInkSplash(r.x, splashY, koApp.bodyColor);
    this.particles.emitHeavyInkImpact(r.x, splashY, '#E11D48', koApp.bodyColor, 0, 1.3);
    this.spawnCallout(label, r.x, Math.min(r.y - 46, this.track.deathY - 96), '#E11D48', 1.25);
    this.trauma = Math.min(0.85, this.trauma + 0.36);
    if (r.isHuman && !r.isRemote) {
      this.callbacks.onSound?.('hit_heavy');
    }
  }

  private triggerImpactJuice(
    x: number,
    y: number,
    heavy: boolean,
    callout: string,
    color: string,
    involvesHuman = true,
    dirX = 0,
    inkColor = '#141418',
    intensity = 1,
  ): void {
    this.particles.emitHitBurst(x, y, color, heavy);
    if (heavy) {
      this.particles.emitHeavyInkImpact(x, y, color, inkColor, dirX, intensity);
    }
    this.impactBursts.push({
      x,
      y,
      color,
      life: heavy ? 0.2 : 0.14,
      maxLife: heavy ? 0.2 : 0.14,
      heavy,
      angle: ((this.nextCalloutId * 1.13) % (Math.PI * 2)),
    });
    if (this.impactBursts.length > 8) {
      this.impactBursts.shift();
    }

    const calloutScale = this.matchType === 'arena' ? (heavy ? 1.12 : 0.88) : (heavy ? 1.28 : 0.96);
    this.spawnCallout(callout, x, y - 44, color, calloutScale);

    if (heavy) {
      this.hitstopTimer = this.matchType === 'arena' ? (involvesHuman ? 0.042 : 0.02) : 0.05;
      // Gate peripheral impact frame so Arena 4-player brawls stay crystal-clear & readable
      if (involvesHuman && this.impactFlashCooldown <= 0) {
        this.impactFlashTimer = 0.048;
        this.impactFlashCooldown = this.matchType === 'arena' ? 0.48 : 0.28;
        this.impactFocusX = x;
        this.impactFocusY = y;
      }
      this.trauma = Math.min(0.8, this.trauma + (involvesHuman ? 0.38 : 0.16));
      if (involvesHuman || this.matchType === 'race') {
        this.callbacks.onSound?.('hit_heavy');
      }
    } else {
      this.hitstopTimer = involvesHuman ? 0.02 : 0;
      this.trauma = Math.min(0.65, this.trauma + (involvesHuman ? 0.16 : 0.06));
      if (involvesHuman || this.matchType === 'race') {
        this.callbacks.onSound?.('hit_light');
      }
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
      life: 0.58,
      maxLife: 0.58,
      scale,
      rotation: (Math.random() - 0.5) * 0.24,
    });
    if (this.callouts.length > 5) {
      this.callouts.shift();
    }
  }

  private pushAfterimage(r: RacerState): void {
    r.afterimages.push({
      x: r.x,
      y: r.y,
      facing: r.facing,
      pose: r.attackKind ?? (r.dashTimer > 0 ? 'dash' : r.flipTimer > 0 ? 'flip' : 'jump'),
      alpha: 0.48,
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
    for (let i = this.impactBursts.length - 1; i >= 0; i--) {
      const b = this.impactBursts[i];
      b.life -= dt;
      if (b.life <= 0) this.impactBursts.splice(i, 1);
    }
    for (let i = this.koFinisherBursts.length - 1; i >= 0; i--) {
      const f = this.koFinisherBursts[i];
      f.life -= dt;
      if (f.life <= 0) this.koFinisherBursts.splice(i, 1);
    }
  }

  private updateScarf(r: RacerState, dt: number): void {
    const neckX = r.x + (r.sliding ? -r.facing * 18 : r.dashTimer > 0 ? r.facing * 12 : r.facing * 3);
    const neckY = r.y - (r.sliding ? 26 : r.landTimer > 0 ? 46 : 53);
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
    // Training dummy stands passively so the player can practice combos freely
    if (this.matchType === 'training' || r.id === 'training_dummy') {
      return createEmptyInput();
    }

    if (this.isCombatArenaMode()) {
      return this.computeArenaAIInput(r);
    }

    const input = createEmptyInput();
    input.right = true;
    input.jumpHeld = true;

    const archetype = r.aiArchetype ?? 'sprinteur';

    const probeX = r.x + 68;
    let groundAhead = false;
    let wallAhead = false;
    let lowBeamAhead = false;
    let hazardAhead = false;

    for (const p of this.track.platforms) {
      if (p.broken) continue;
      if (p.kind === 'hazard' && probeX > p.x - 36 && r.x < p.x + p.w + 10 && Math.abs(r.y - p.y) < 40) {
        hazardAhead = true;
      }
      if (p.kind === 'wall' && p.x > r.x && p.x - r.x < 75 && r.y - 30 > p.y && r.y - 30 < p.y + p.h) {
        wallAhead = true;
      }
      if (
        (p.kind === 'overhead_beam' || (p.kind === 'solid' && p.h <= 50)) &&
        p.x > r.x - 10 &&
        p.x - r.x < 95 &&
        p.y + p.h < r.y - 24 &&
        p.y + p.h > r.y - 72
      ) {
        lowBeamAhead = true;
      }
      if (
        (p.kind === 'solid' || p.kind === 'oneway' || p.kind === 'destructible' || p.kind === 'bounce' || p.kind === 'vault_box') &&
        probeX >= p.x &&
        probeX <= p.x + p.w &&
        p.y >= r.y - 20 &&
        p.y <= r.y + 160
      ) {
        groundAhead = true;
      }
    }

    // Fair rubber-banding for the Vector Chaser so tension stays exciting without unfair instant catches
    if (r.isChaser) {
      const target = this.getPrimaryRacer();
      if (target && !target.finished) {
        if (r.x > target.x + 90) {
          input.right = false;
        }
        if (r.x < target.x - 240 && r.onGround && !lowBeamAhead) {
          input.dashPressed = r.dashCooldown <= 0;
        }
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

    const diff = BOT_DIFFICULTY_META[this.botDifficulty];
    const aggroHash =
      diff.id === 'easy'
        ? ((Math.floor(this.elapsedTime * 5) + r.colorIndex * 3) % 10) / 10
        : (Math.floor(this.elapsedTime * 5) % 10) / 10;
    const inTruce = this.combatTruceTimer > 0;
    const canAttack = !inTruce && aggroHash < diff.attackChance;
    const canTrap = !inTruce && aggroHash < diff.trapChance;

    if (archetype === 'sprinteur') {
      if (r.dashCooldown <= 0 && r.onGround && groundAhead && !hazardAhead) {
        input.dashPressed = true;
      }
      if (canAttack && nearestRival && nearestDist < 58 && nearestRival.x > r.x - 10) {
        input.attackPressed = true;
      }
      if (canTrap && r.heldTrap && nearestRival && nearestDist < 190 && nearestRival.x < r.x) {
        input.trapPressed = true;
      }
    } else if (archetype === 'bagarreur') {
      if (nearestRival && nearestDist < 150) {
        if (nearestRival.x < r.x - 18 && nearestDist < 88) {
          input.left = true;
          input.right = false;
        }
        if (nearestDist < 76) {
          if (nearestRival.y < r.y - 22) input.up = true;
          if (canAttack) input.attackPressed = true;
        } else if (r.dashCooldown <= 0 && nearestRival.x > r.x + 40) {
          input.dashPressed = true;
        }
      }
      if (
        canTrap &&
        (r.heldTrap === 'bomb' || r.heldTrap === 'shuriken') &&
        nearestRival &&
        nearestRival.x > r.x + 80 &&
        nearestRival.x < r.x + 320
      ) {
        input.trapPressed = true;
      }
    } else {
      for (const c of this.track.crates) {
        if (c.respawnTimer <= 0 && c.x > r.x && c.x - r.x < 110 && c.y < r.y - 40 && r.onGround) {
          input.jumpPressed = true;
        }
      }
      if (canTrap && r.heldTrap && nearestRival) {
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
      if (canAttack && nearestRival && nearestDist < 62) {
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

    let nearestRival: RacerState | null = null;
    let nearestDist = Infinity;
    for (const other of this.racers) {
      if (other.id === r.id || other.koTimer > 0 || other.eliminated) continue;
      // In Survival mode, wave enemies target humans first!
      if (this.matchType === 'survival' && !other.isHuman) continue;
      // In Raid mode, allies target the Boss, and the Boss targets allies!
      if (this.matchType === 'raid') {
        if (r.isAlly && other.isAlly) continue;
        if (r.isBoss && !other.isAlly) continue;
      }
      const d = Math.hypot(other.x - r.x, other.y - r.y);
      if (d < nearestDist) {
        nearestDist = d;
        nearestRival = other;
      }
    }

    const diff = BOT_DIFFICULTY_META[this.botDifficulty];
    const aggroHash =
      diff.id === 'easy'
        ? ((Math.floor(this.elapsedTime * 5) + r.colorIndex * 3) % 10) / 10
        : (Math.floor(this.elapsedTime * 5) % 10) / 10;
    const inTruce = this.combatTruceTimer > 0;
    const canAttack = !inTruce && aggroHash < diff.attackChance;
    const canTrap = !inTruce && aggroHash < diff.trapChance;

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
    } else if (!r.heldWeapon && this.weaponPickups.length > 0) {
      let bestWpn = this.weaponPickups[0];
      let bestDist = Infinity;
      for (const wp of this.weaponPickups) {
        const d = Math.hypot(wp.x - r.x, wp.y - r.y);
        if (d < bestDist) {
          bestDist = d;
          bestWpn = wp;
        }
      }
      if (bestDist < diff.weaponSeekRange) {
        targetX = bestWpn.x;
        targetY = bestWpn.y;
      } else if (nearestRival) {
        targetX = nearestRival.x;
        targetY = nearestRival.y;
      }
    } else if (nearestRival) {
      targetX = nearestRival.x;
      targetY = nearestRival.y;
    }

    const dx = targetX - r.x;
    const dy = targetY - r.y;
    if (dx > 28) {
      input.right = true;
    } else if (dx < -28) {
      input.left = true;
    }

    const moveDir = input.right ? 1 : input.left ? -1 : r.facing;
    const probeX = r.x + moveDir * 52;
    let groundAhead = false;
    for (const p of this.track.platforms) {
      if (p.broken) continue;
      if (
        (p.kind === 'solid' || p.kind === 'oneway' || p.kind === 'destructible' || p.kind === 'bounce') &&
        probeX >= p.x &&
        probeX <= p.x + p.w &&
        p.y >= r.y - 24 &&
        p.y <= r.y + 170
      ) {
        groundAhead = true;
        break;
      }
    }
    if (!groundAhead && r.onGround) {
      input.jumpPressed = true;
    }

    if (dy < -55 && (r.onGround || (r.vy > 110 && r.jumpsRemaining > 0))) {
      input.jumpPressed = true;
    }

    if (nearestRival) {
      const facingRival = (nearestRival.x - r.x) * r.facing >= -14;
      const hasRangedWeapon = r.heldWeapon === 'cannon' || r.heldWeapon === 'grapple';
      if (canAttack && hasRangedWeapon && facingRival && nearestDist > 90 && nearestDist < 320 && Math.abs(dy) < 55) {
        input.attackPressed = true;
      } else if (nearestDist < (r.heldWeapon ? 105 : r.isBoss ? 110 : 78)) {
        if (nearestRival.x < r.x - 10) {
          input.left = true;
          input.right = false;
        } else if (nearestRival.x > r.x + 10) {
          input.right = true;
          input.left = false;
        }
        if (nearestRival.y < r.y - 26 && !r.heldWeapon) input.up = true;
        if (canAttack) input.attackPressed = true;
      } else if (
        canTrap &&
        r.heldTrap &&
        (r.heldTrap === 'shuriken' || r.heldTrap === 'bomb') &&
        facingRival &&
        nearestDist > 85 &&
        nearestDist < 380 &&
        Math.abs(nearestRival.y - r.y) < 75
      ) {
        input.trapPressed = true;
      } else if (
        canTrap &&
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

  public findNearestGrapplePoint(r: RacerState): GrapplePoint | null {
    const pts = this.track.grapplePoints;
    if (!pts || pts.length === 0) return null;
    const classMeta = STICKMAN_CLASS_META[r.stickClass];
    let best: GrapplePoint | null = null;
    let bestDist = PHYSICS.GRAPPLE_RANGE * classMeta.grappleRangeMult;
    for (const gp of pts) {
      const dx = gp.x - r.x;
      const dy = gp.y - (r.y - 30);
      if (dy > 45) continue;
      const d = Math.hypot(dx, dy);
      if (d < bestDist) {
        bestDist = d;
        best = gp;
      }
    }
    return best;
  }

  private updateJetpacks(dt: number): void {
    const jetpacks = this.track.jetpacks;
    if (!jetpacks || jetpacks.length === 0) return;

    for (const jp of jetpacks) {
      if (jp.respawnTimer > 0) {
        jp.respawnTimer = Math.max(0, jp.respawnTimer - dt);
        continue;
      }
      for (const r of this.racers) {
        if (r.koTimer > 0 || r.eliminated || r.isRemote) continue;
        if (Math.hypot(r.x - jp.x, r.y - 26 - jp.y) < 42) {
          const cappedFuel = Math.min(jp.fuel, PHYSICS.JETPACK_MAX_FUEL);
          r.jetpackFuel = cappedFuel;
          r.jetpackMaxFuel = cappedFuel;
          jp.respawnTimer = this.matchType === 'training' ? 4.0 : 22.0;
          this.particles.emitHitBurst(jp.x, jp.y, '#F59E0B', false);
          if (r.isHuman) {
            this.spawnCallout('JETPACK!', r.x, r.y - 72, '#F59E0B', 1.05);
            this.callbacks.onSound?.('pickup');
          }
          break;
        }
      }
    }
  }

  private updateCamera(dt: number): void {
    let targetX = this.track.spawnX + 180;
    let targetY = this.track.spawnY - 40;
    let targetZoom = 1;

    if (this.koZoomTimer > 0 && this.isCombatArenaMode()) {
      targetX = this.koZoomX;
      targetY = this.koZoomY;
      targetZoom = 1.24;
    } else if (this.isCombatArenaMode() && this.track.arenaBounds) {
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
        targetY = 265 * 0.55 + ((minY + maxY) * 0.5 - 30) * 0.45;
        const spread = Math.max(maxX - minX, (maxY - minY) * 1.4);
        targetZoom = Math.max(0.82, Math.min(1.0, 1.04 - spread / 3400));
      } else {
        targetX = arenaMidX;
        targetY = 280;
        targetZoom = 0.88;
      }
    } else if (this.demoMode) {
      const ordered = computeRankings(this.racers, this.track.length, this.matchType);
      const focus = ordered[0] ?? this.racers[0];
      targetX = focus.x + 120;
      targetY = focus.y - 60;
      targetZoom = 0.94;
    } else if (this.mode === 'local2p') {
      const p1 = this.racers.find((r) => r.controlSlot === 0);
      const p2 = this.racers.find((r) => r.controlSlot === 1);
      if (p1 && p2) {
        targetX = (p1.x + p2.x) * 0.5 + 110;
        targetY = (p1.y + p2.y) * 0.5 - 55;
        const spread = Math.hypot(p1.x - p2.x, p1.y - p2.y);
        targetZoom = Math.max(0.66, Math.min(0.98, 1.08 - spread / 1450));
      }
    } else {
      const primary = this.getPrimaryRacer();
      targetX = primary.x + 175 + primary.vx * 0.16;
      targetY = primary.y - 62;
      const speedRatio = Math.min(1, Math.abs(primary.vx) / 700);
      targetZoom = 0.94 - speedRatio * 0.08;
    }

    const minCamY = this.track.minY !== undefined ? this.track.minY + 120 : -100;
    const maxCamY = this.isCombatArenaMode() ? 350 : 590;
    targetY = Math.max(minCamY, Math.min(maxCamY, targetY));
    const smooth = 1 - Math.exp(-dt * (this.koZoomTimer > 0 ? 11.5 : 7.5));
    this.cameraX += (targetX - this.cameraX) * smooth;
    this.cameraY += (targetY - this.cameraY) * smooth;
    this.cameraZoom += (targetZoom - this.cameraZoom) * smooth;
  }
}
