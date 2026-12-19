export type GameMode = 'solo' | 'local2p' | 'online';

export type MatchType = 'race' | 'arena' | 'survival' | 'training' | 'vector' | 'raid';

export type GameScreenState = 'title' | 'lobby' | 'playing' | 'paused' | 'gameover';

export type WorldTheme = 'classic' | 'neon_night' | 'storm' | 'burnt_notebook';

export type WeatherKind = 'clear' | 'wind' | 'ice' | 'lightning';

export interface MatchModifiers {
  lowGravity: boolean;
  infiniteWeapons: boolean;
  oneHitKO: boolean;
}

export type EmoteId = 'gg' | 'laugh' | 'flex' | 'taunt' | 'panic' | 'crown';

export type KoEffectId = 'classic' | 'ink_burst' | 'lightning_ko' | 'confetti' | 'comic_boom' | 'portal';

export type CampaignMedal = 'bronze' | 'silver' | 'gold';

export type TrackId =
  | 'cahier'
  | 'chantier'
  | 'arene'
  | 'arene_cahier'
  | 'tour_echafaud'
  | 'pont_suspendu'
  | 'dojo_encre'
  | 'usine_ressorts'
  | 'sommet_croquis'
  | 'dojo_training'
  | 'vector_rooftops'
  | 'vector_metro'
  | 'vector_skyline'
  | 'custom';

export type TrapKind = 'bear_trap' | 'bomb' | 'spring' | 'ink_slick' | 'shuriken';

export type WeaponKind = 'katana' | 'hammer' | 'cannon' | 'grapple' | 'whip' | 'shield';

export type WeaponSkinId = 'classic' | 'gold' | 'neon' | 'fire' | 'ice';

export type HatId = 'none' | 'ninja' | 'crown' | 'samurai' | 'cowboy' | 'horns' | 'wizard' | 'astronaut';

export type AuraId = 'none' | 'cape' | 'ink_aura' | 'electric' | 'plasma' | 'rainbow';

export type StickmanClass = 'ninja' | 'titan' | 'acrobate' | 'pyro';

export type AttackKind =
  | 'jab'
  | 'cross'
  | 'spin_kick'
  | 'uppercut'
  | 'flying_kick'
  | 'slide_kick'
  | 'shoryuken'
  | 'combo_finisher'
  | 'katana_slash'
  | 'hammer_slam'
  | 'cannon_shot'
  | 'grapple_shot'
  | 'whip_lash'
  | 'shield_bash'
  | 'ult_ninja'
  | 'ult_titan'
  | 'ult_acrobate'
  | 'ult_pyro';

export type AIArchetype = 'sprinteur' | 'bagarreur' | 'piegeur';

export type BotDifficulty = 'easy' | 'normal' | 'hard';

export interface TouchButtonPos {
  x: number; // viewport % (0..100)
  y: number; // viewport % (0..100)
}

export interface TouchLayoutConfig {
  scale: number; // 0.8 .. 1.3
  offsetY: number; // 0 .. 72 px lift from bottom
  opacity: number; // 0.55 .. 1.0
  autoSprint?: boolean;
  customPositions?: Record<string, TouchButtonPos>;
}

export interface AudioSettings {
  musicVolume: number; // 0..1
  sfxVolume: number; // 0..1
  vibrationLevel: 0 | 1 | 2; // 0=off, 1=normal, 2=strong
}

export interface GhostFrame {
  t: number; // race time seconds
  x: number;
  y: number;
  facing: 1 | -1;
  onGround: boolean;
  sliding: boolean;
  vaulting: boolean;
  rolling: boolean;
}

export interface GhostRecording {
  trackId: TrackId;
  finishTime: number;
  frames: GhostFrame[];
}

export interface StickmanAppearance {
  id: string;
  label: string;
  bodyColor: string;
  scarfColor: string;
  accentColor: string;
  headStyle: 'hollow' | 'solid';
  headbandStyle: 'scarf' | 'tails' | 'spiky' | 'bandana';
}

export interface InputState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  jumpPressed: boolean;
  jumpHeld: boolean;
  attackPressed: boolean;
  attackHeld: boolean;
  trapPressed: boolean;
  dashPressed: boolean;
  parryPressed: boolean;
  ultPressed: boolean;
}

export interface Platform {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'solid' | 'oneway' | 'wall' | 'bounce' | 'boost' | 'hazard' | 'destructible' | 'vault_box' | 'overhead_beam';
  moveAxis?: 'x' | 'y';
  moveAmp?: number;
  moveSpeed?: number;
  movePhase?: number;
  baseX: number;
  baseY: number;
  hp?: number;
  maxHp?: number;
  broken?: boolean;
  respawnTimer?: number;
  shakeTimer?: number;
}

export interface Zipline {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface HumanCannon {
  id: string;
  x: number;
  y: number;
  angle: number; // Radians, e.g. -Math.PI / 4 (up-right)
  power: number; // Launch speed px/s
  cooldown: number;
}

export interface TrapCrate {
  id: string;
  x: number;
  y: number;
  respawnTimer: number;
}

export interface WeaponPickup {
  id: string;
  kind: WeaponKind;
  x: number;
  y: number;
  vy: number;
  grounded: boolean;
  lifeTimer: number;
  bobPhase: number;
}

export interface ExplosiveBarrel {
  id: string;
  x: number;
  y: number;
  hp: number;
  exploded: boolean;
  respawnTimer: number;
  hitFlash: number;
}

export interface WeaponProjectile {
  id: string;
  kind: 'cannonball' | 'grapple_hook';
  ownerId: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  originX: number;
  originY: number;
  lifeTimer: number;
  maxLife: number;
  returning: boolean;
  latchedTargetId: string | null;
}

export interface Checkpoint {
  x: number;
  y: number;
}

export interface JetpackPickup {
  id: string;
  x: number;
  y: number;
  fuel: number;
  respawnTimer: number;
}

export interface GrapplePoint {
  id: string;
  x: number;
  y: number;
  radius: number;
}

export type WorldPropKind =
  | 'tree'
  | 'sign_up'
  | 'sign_down'
  | 'sign_right'
  | 'sign_boost'
  | 'lamp'
  | 'gear'
  | 'banner'
  | 'pipe_in'
  | 'pipe_out'
  | 'crate_stack'
  | 'arch'
  | 'crane'
  | 'lantern'
  | 'tunnel_bg';

export interface WorldProp {
  kind: WorldPropKind;
  x: number;
  y: number;
  w?: number;
  h?: number;
  scale?: number;
  label?: string;
  color?: string;
}

export interface TrackDefinition {
  id: TrackId;
  name: string;
  subtitle: string;
  isArena?: boolean;
  isTraining?: boolean;
  isVector?: boolean;
  arenaBounds?: { minX: number; maxX: number; minY: number; maxY: number };
  arenaSpawns?: Array<{ x: number; y: number }>;
  length: number;
  spawnX: number;
  spawnY: number;
  deathY: number;
  minY?: number;
  theme: 'notebook' | 'blueprint' | 'studio';
  platforms: Platform[];
  crates: TrapCrate[];
  checkpoints: Checkpoint[];
  jetpacks?: JetpackPickup[];
  grapplePoints?: GrapplePoint[];
  ziplines?: Zipline[];
  cannons?: HumanCannon[];
  props?: WorldProp[];
}

export interface ActiveTrap {
  id: string;
  kind: TrapKind;
  ownerId: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  grounded: boolean;
  armTimer: number;
  fuseTimer: number;
  lifeTimer: number;
  triggered: boolean;
  triggerAnim: number;
}

export interface Afterimage {
  x: number;
  y: number;
  facing: 1 | -1;
  pose: string;
  alpha: number;
  color: string;
  armAngle: number;
  legPhase: number;
}

export interface ScarfNode {
  x: number;
  y: number;
}

export interface RagdollNode {
  x: number;
  y: number;
  oldX: number;
  oldY: number;
}

export interface RagdollStick {
  a: number;
  b: number;
  length: number;
}

export interface RagdollBody {
  id: number;
  nodes: RagdollNode[]; // 0:head, 1:shoulder, 2:hip, 3:handL, 4:handR, 5:footL, 6:footR
  sticks: RagdollStick[];
  bodyColor: string;
  scarfColor: string;
  headStyle: 'hollow' | 'solid';
  scale: number;
  life: number;
  maxLife: number;
}

export interface RacerState {
  id: string;
  name: string;
  colorIndex: number;
  isHuman: boolean;
  isRemote: boolean;
  controlSlot: 0 | 1 | -1;
  aiArchetype: AIArchetype | null;
  stickClass: StickmanClass;
  hatId: HatId;
  auraId: AuraId;
  weaponSkin: WeaponSkinId;
  koEffectId: KoEffectId;
  isBoss?: boolean;
  bossScale?: number;
  isAlly?: boolean;

  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;

  onGround: boolean;
  wallSlideDir: -1 | 0 | 1;
  coyoteTimer: number;
  jumpBufferTimer: number;
  jumpsRemaining: number;

  sliding: boolean;
  slideTimer: number;

  // Tactical Endurance / Stamina & Whiff Recovery
  stamina: number;
  maxStamina: number;
  staminaRegenDelay: number;
  exhaustedTimer: number;
  recoveryTimer: number;

  dashTimer: number;
  dashCooldown: number;
  dashDirX: number;
  dodgeWindowTimer: number;
  perfectDodgeBoostTimer: number;
  parryTimer: number;
  parryCooldown: number;
  ultimateEnergy: number; // 0..100 balanced class ultimate gauge
  shieldCharges: number; // Sketch shield blocks left (0..2)
  wallBounceCooldown: number;

  // Vector parkour acrobatic animation & flow state
  vaultTimer: number;
  rollTimer: number;
  ledgeGrabTimer: number;
  wallRunTimer: number;
  flowCombo: number;
  flowTimer: number;
  flowScore: number;
  isChaser?: boolean;

  // Emote bubble state
  activeEmote: EmoteId | null;
  emoteTimer: number;

  attackKind: AttackKind | null;
  attackTimer: number;
  attackDuration: number;
  attackHitIds: string[];
  comboStep: number;
  comboResetTimer: number;
  comboCount: number;
  comboTimer: number;
  maxCombo: number;
  attackCooldown: number;
  attackBufferTimer: number;
  attackHoldTime: number;
  attackCharge: number; // 0..1 normalized charge ratio for rising Shoryuken
  chargeReadyPlayed: boolean;

  heldTrap: TrapKind | null;
  trapRegenTimer: number;

  // Dropped Stick Fight Weapon state
  heldWeapon: WeaponKind | null;
  weaponAmmo: number;
  weaponMaxAmmo: number;

  // Jetpack, Momentum Pendulum Grapple, Zipline & Human Cannon state
  jetpackFuel: number;
  jetpackMaxFuel: number;
  jetpackActive: boolean;
  dropThroughTimer: number;
  grappleLineTimer: number;
  grappleLineX: number;
  grappleLineY: number;
  grappleActive: boolean;
  grappleAnchorX: number;
  grappleAnchorY: number;
  grappleLength: number;
  grappleCooldown: number;
  ziplineId: string | null;
  ziplineT: number;
  ziplineCooldown: number;
  cannonId: string | null;
  cannonTimer: number;

  stunTimer: number;
  slipTimer: number;
  rootTimer: number;
  invulnTimer: number;
  hitFlashTimer: number;
  koTimer: number;
  respawnX: number;
  respawnY: number;

  // Arena / Survival combat stats
  hp: number;
  maxHp: number;
  stocks: number;
  eliminated: boolean;
  kosScored: number;
  lastHitById: string | null;
  lastHitTimer: number;

  // Animation state
  runCycle: number;
  squashX: number;
  squashY: number;
  spinAngle: number;
  flipTimer: number;
  throwTimer: number;
  landTimer: number;
  skidTimer: number;
  scarf: ScarfNode[];
  afterimages: Afterimage[];

  // Race & Chaos stats
  finished: boolean;
  finishTime: number | null;
  rank: number;
  hitsLanded: number;
  trapsHit: number;
  weaponHitsLanded: number;
  barrelsExploded: number;
  perfectDodges: number;
  platformsBroken: number;
  ridesUsed: number;
  kosTaken: number;
}

export interface CombatCallout {
  id: number;
  text: string;
  x: number;
  y: number;
  vy: number;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
  rotation: number;
}

export interface SmearArc {
  x: number;
  y: number;
  radius: number;
  startAngle: number;
  endAngle: number;
  color: string;
  life: number;
  maxLife: number;
  thickness: number;
}

export interface ImpactBurst {
  x: number;
  y: number;
  color: string;
  life: number;
  maxLife: number;
  heavy: boolean;
  angle: number;
}

export interface LightningStrike {
  id: number;
  x: number;
  warningTimer: number;
  strikeTimer: number;
  struck: boolean;
}

export interface KoFinisherBurst {
  id: number;
  kind: KoEffectId;
  x: number;
  y: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface RaceSummary {
  matchType: MatchType;
  trackId: TrackId;
  mode: GameMode;
  duration: number;
  winnerId: string;
  survivalWaveReached?: number;
  bossesDefeated?: number;
  flowScore?: number;
  campaignMissionId?: string | null;
  raidWon?: boolean;
  rankings: Array<{
    id: string;
    name: string;
    colorIndex: number;
    isHuman: boolean;
    rank: number;
    finishTime: number | null;
    progress: number;
    hitsLanded: number;
    trapsHit: number;
    weaponHitsLanded: number;
    barrelsExploded: number;
    perfectDodges?: number;
    platformsBroken?: number;
    ridesUsed?: number;
    kosScored: number;
    stocks: number;
    maxCombo: number;
  }>;
  isNewRecord: boolean;
  bestTime: number | null;
}

// Network / WebSocket Protocol Types
export interface LobbyPlayer {
  id: string;
  name: string;
  colorIndex: number;
  ready: boolean;
  isHost: boolean;
}

export interface RoomChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: number;
}

export interface RoomStatePayload {
  code: string;
  matchType: MatchType;
  trackId: TrackId;
  fillWithBots: boolean;
  worldTheme?: WorldTheme;
  weather?: WeatherKind;
  modifiers?: MatchModifiers;
  rematchVotes?: string[];
  status: 'waiting' | 'racing' | 'finished';
  players: LobbyPlayer[];
  hostId: string;
}

export interface NetworkRacerSync {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  onGround: boolean;
  sliding: boolean;
  dashTimer: number;
  attackKind: AttackKind | null;
  attackTimer: number;
  attackDuration: number;
  attackCharge: number;
  stunTimer: number;
  slipTimer: number;
  rootTimer: number;
  koTimer: number;
  heldTrap: TrapKind | null;
  heldWeapon: WeaponKind | null;
  weaponAmmo: number;
  hatId: HatId;
  auraId: AuraId;
  weaponSkin?: WeaponSkinId;
  koEffectId?: KoEffectId;
  stickClass?: StickmanClass;
  activeEmote?: EmoteId | null;
  emoteTimer?: number;
  runCycle: number;
  hp: number;
  stocks: number;
  eliminated: boolean;
  kosScored: number;
  finished: boolean;
  finishTime: number | null;
  hitsLanded: number;
  trapsHit: number;
  comboCount: number;
}

export type ClientWSMessage =
  | {
      type: 'room:create';
      name: string;
      colorIndex: number;
      matchType: MatchType;
      trackId: TrackId;
      worldTheme?: WorldTheme;
      weather?: WeatherKind;
      modifiers?: MatchModifiers;
    }
  | { type: 'room:join'; code: string; name: string; colorIndex: number }
  | { type: 'room:leave' }
  | {
      type: 'room:config';
      matchType?: MatchType;
      trackId?: TrackId;
      fillWithBots?: boolean;
      colorIndex?: number;
      worldTheme?: WorldTheme;
      weather?: WeatherKind;
      modifiers?: MatchModifiers;
    }
  | { type: 'room:ready'; ready: boolean }
  | { type: 'room:start' }
  | { type: 'room:chat'; text: string }
  | { type: 'race:emote'; emoteId: EmoteId }
  | { type: 'race:rematch_vote' }
  | { type: 'race:state'; state: NetworkRacerSync }
  | {
      type: 'race:hit';
      targetId: string;
      attackerId: string;
      vx: number;
      vy: number;
      stun: number;
      damage: number;
      heavy: boolean;
      callout: string;
    }
  | { type: 'race:trap_spawn'; trap: ActiveTrap }
  | { type: 'race:trap_trigger'; trapId: string; victimId: string }
  | { type: 'race:finish'; finishTime: number };

export type ServerWSMessage =
  | { type: 'connected'; clientId: string }
  | { type: 'room:updated'; room: RoomStatePayload }
  | { type: 'room:error'; message: string }
  | { type: 'room:left' }
  | { type: 'room:chat'; message: RoomChatMessage }
  | { type: 'race:started'; room: RoomStatePayload; startTimestamp: number }
  | { type: 'race:remote_state'; fromId: string; state: NetworkRacerSync }
  | { type: 'race:emote'; fromId: string; emoteId: EmoteId }
  | { type: 'race:rematch_updated'; votes: string[]; totalPlayers: number }
  | {
      type: 'race:hit';
      targetId: string;
      attackerId: string;
      vx: number;
      vy: number;
      stun: number;
      damage: number;
      heavy: boolean;
      callout: string;
    }
  | { type: 'race:trap_spawn'; trap: ActiveTrap }
  | { type: 'race:trap_trigger'; trapId: string; victimId: string }
  | { type: 'race:player_finished'; playerId: string; finishTime: number };
