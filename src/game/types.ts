export type GameMode = 'solo' | 'local2p' | 'online';

export type MatchType = 'race' | 'arena';

export type GameScreenState = 'title' | 'lobby' | 'playing' | 'paused' | 'gameover';

export type TrackId = 'cahier' | 'chantier' | 'arene' | 'arene_cahier' | 'tour_echafaud' | 'pont_suspendu';

export type TrapKind = 'bear_trap' | 'bomb' | 'spring' | 'ink_slick' | 'shuriken';

export type AttackKind = 'jab' | 'cross' | 'spin_kick' | 'uppercut' | 'flying_kick' | 'slide_kick';

export type AIArchetype = 'sprinteur' | 'bagarreur' | 'piegeur';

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
  trapPressed: boolean;
  dashPressed: boolean;
}

export interface Platform {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'solid' | 'oneway' | 'wall' | 'bounce' | 'boost' | 'hazard';
  moveAxis?: 'x' | 'y';
  moveAmp?: number;
  moveSpeed?: number;
  movePhase?: number;
  baseX: number;
  baseY: number;
}

export interface TrapCrate {
  id: string;
  x: number;
  y: number;
  respawnTimer: number;
}

export interface Checkpoint {
  x: number;
  y: number;
}

export interface TrackDefinition {
  id: TrackId;
  name: string;
  subtitle: string;
  isArena?: boolean;
  arenaBounds?: { minX: number; maxX: number; minY: number; maxY: number };
  arenaSpawns?: Array<{ x: number; y: number }>;
  length: number;
  spawnX: number;
  spawnY: number;
  deathY: number;
  theme: 'notebook' | 'blueprint' | 'studio';
  platforms: Platform[];
  crates: TrapCrate[];
  checkpoints: Checkpoint[];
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

export interface RacerState {
  id: string;
  name: string;
  colorIndex: number;
  isHuman: boolean;
  isRemote: boolean;
  controlSlot: 0 | 1 | -1;
  aiArchetype: AIArchetype | null;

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

  dashTimer: number;
  dashCooldown: number;
  dashDirX: number;

  attackKind: AttackKind | null;
  attackTimer: number;
  attackDuration: number;
  attackHitIds: string[];
  comboStep: number;
  comboResetTimer: number;
  attackCooldown: number;
  attackBufferTimer: number;

  heldTrap: TrapKind | null;
  trapRegenTimer: number;

  stunTimer: number;
  slipTimer: number;
  rootTimer: number;
  invulnTimer: number;
  hitFlashTimer: number;
  koTimer: number;
  respawnX: number;
  respawnY: number;

  // Arena combat stats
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
  scarf: ScarfNode[];
  afterimages: Afterimage[];

  // Race stats
  finished: boolean;
  finishTime: number | null;
  rank: number;
  hitsLanded: number;
  trapsHit: number;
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

export interface RaceSummary {
  matchType: MatchType;
  trackId: TrackId;
  mode: GameMode;
  duration: number;
  winnerId: string;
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
    kosScored: number;
    stocks: number;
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

export interface RoomStatePayload {
  code: string;
  matchType: MatchType;
  trackId: TrackId;
  fillWithBots: boolean;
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
  stunTimer: number;
  slipTimer: number;
  rootTimer: number;
  koTimer: number;
  heldTrap: TrapKind | null;
  runCycle: number;
  hp: number;
  stocks: number;
  eliminated: boolean;
  kosScored: number;
  finished: boolean;
  finishTime: number | null;
  hitsLanded: number;
  trapsHit: number;
}

export type ClientWSMessage =
  | { type: 'room:create'; name: string; colorIndex: number; matchType: MatchType; trackId: TrackId }
  | { type: 'room:join'; code: string; name: string; colorIndex: number }
  | { type: 'room:leave' }
  | { type: 'room:config'; matchType?: MatchType; trackId?: TrackId; fillWithBots?: boolean; colorIndex?: number }
  | { type: 'room:ready'; ready: boolean }
  | { type: 'room:start' }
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
  | { type: 'race:started'; room: RoomStatePayload; startTimestamp: number }
  | { type: 'race:remote_state'; fromId: string; state: NetworkRacerSync }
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
