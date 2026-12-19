import type {
  AttackKind,
  AudioSettings,
  BotDifficulty,
  EmoteId,
  MatchModifiers,
  StickmanAppearance,
  TrapKind,
  WeaponKind,
  WeatherKind,
  WorldTheme,
} from './types';

export const STICKMAN_APPEARANCES: StickmanAppearance[] = [
  {
    id: 'encre',
    label: 'Encre',
    bodyColor: '#141418',
    scarfColor: '#E11D48',
    accentColor: '#E11D48',
    headStyle: 'solid',
    headbandStyle: 'scarf',
  },
  {
    id: 'rouge',
    label: 'Rouge',
    bodyColor: '#DC2626',
    scarfColor: '#18181B',
    accentColor: '#DC2626',
    headStyle: 'hollow',
    headbandStyle: 'bandana',
  },
  {
    id: 'cobalt',
    label: 'Cobalt',
    bodyColor: '#2563EB',
    scarfColor: '#F59E0B',
    accentColor: '#2563EB',
    headStyle: 'solid',
    headbandStyle: 'spiky',
  },
  {
    id: 'emeraude',
    label: 'Émeraude',
    bodyColor: '#059669',
    scarfColor: '#141418',
    accentColor: '#059669',
    headStyle: 'hollow',
    headbandStyle: 'tails',
  },
  {
    id: 'ambre',
    label: 'Ambre',
    bodyColor: '#EA580C',
    scarfColor: '#1E293B',
    accentColor: '#EA580C',
    headStyle: 'solid',
    headbandStyle: 'scarf',
  },
];

export interface TrapMeta {
  kind: TrapKind;
  name: string;
  role: string;
  accent: string;
}

export const TRAP_META: Record<TrapKind, TrapMeta> = {
  bear_trap: {
    kind: 'bear_trap',
    name: 'Piège à Ours',
    role: 'Bloque le rival 1.2s',
    accent: '#B91C1C',
  },
  bomb: {
    kind: 'bomb',
    name: 'Bombe Croquis',
    role: 'Lancer explosif à zone',
    accent: '#D97706',
  },
  spring: {
    kind: 'spring',
    name: 'Ressort Boing',
    role: 'Éjecte dans les airs',
    accent: '#2563EB',
  },
  ink_slick: {
    kind: 'ink_slick',
    name: "Flaque d'Encre",
    role: 'Fait déraper les rivaux',
    accent: '#141418',
  },
  shuriken: {
    kind: 'shuriken',
    name: 'Shuriken Encre',
    role: 'Tir rapide à distance',
    accent: '#E11D48',
  },
};

export const TRAP_POOL: TrapKind[] = ['bomb', 'shuriken', 'bear_trap', 'spring', 'ink_slick'];

export interface WeaponMeta {
  kind: WeaponKind;
  name: string;
  shortName: string;
  role: string;
  accent: string;
  ammo: number;
}

export const WEAPON_META: Record<WeaponKind, WeaponMeta> = {
  katana: {
    kind: 'katana',
    name: "Sabre d'Encre",
    shortName: 'Sabre',
    role: 'Tranchant éclair longue portée',
    accent: '#E11D48',
    ammo: 6,
  },
  hammer: {
    kind: 'hammer',
    name: 'Marteau Géant',
    shortName: 'Marteau',
    role: 'Écrasement + méga éjection',
    accent: '#D97706',
    ammo: 4,
  },
  cannon: {
    kind: 'cannon',
    name: 'Canon Croquis',
    shortName: 'Canon',
    role: 'Boulet explosif + recul fou',
    accent: '#141418',
    ammo: 4,
  },
  grapple: {
    kind: 'grapple',
    name: 'Grappin Encre',
    shortName: 'Grappin',
    role: 'Attrape un rival ou un rebord',
    accent: '#2563EB',
    ammo: 4,
  },
  whip: {
    kind: 'whip',
    name: "Fouet d'Encre",
    shortName: 'Fouet',
    role: 'Claque à mi-distance & tire',
    accent: '#7C3AED',
    ammo: 4,
  },
  shield: {
    kind: 'shield',
    name: 'Bouclier Croquis',
    shortName: 'Bouclier',
    role: 'Bloque 2 coups + charge',
    accent: '#0EA5E9',
    ammo: 2,
  },
};

export const WEAPON_POOL: WeaponKind[] = ['katana', 'hammer', 'cannon', 'grapple', 'whip', 'shield'];

export interface AttackSpec {
  duration: number;
  activeStart: number;
  activeEnd: number;
  reachX: number;
  reachY: number;
  knockX: number;
  knockY: number;
  stun: number;
  damage: number;
  heavy: boolean;
  callout: string;
  cooldown: number;
}

export const ATTACK_SPECS: Record<AttackKind, AttackSpec> = {
  jab: {
    duration: 0.22,
    activeStart: 0.03,
    activeEnd: 0.14,
    reachX: 60,
    reachY: 40,
    knockX: 310,
    knockY: -175,
    stun: 0.36,
    damage: 12,
    heavy: false,
    callout: 'PAF!',
    cooldown: 0.11,
  },
  cross: {
    duration: 0.25,
    activeStart: 0.04,
    activeEnd: 0.17,
    reachX: 66,
    reachY: 42,
    knockX: 400,
    knockY: -225,
    stun: 0.45,
    damage: 16,
    heavy: false,
    callout: 'BAM!',
    cooldown: 0.13,
  },
  spin_kick: {
    duration: 0.35,
    activeStart: 0.06,
    activeEnd: 0.24,
    reachX: 76,
    reachY: 48,
    knockX: 610,
    knockY: -370,
    stun: 0.7,
    damage: 26,
    heavy: true,
    callout: 'SMASH!',
    cooldown: 0.2,
  },
  uppercut: {
    duration: 0.34,
    activeStart: 0.04,
    activeEnd: 0.22,
    reachX: 64,
    reachY: 68,
    knockX: 250,
    knockY: -570,
    stun: 0.68,
    damage: 22,
    heavy: true,
    callout: 'SHORYU!',
    cooldown: 0.22,
  },
  flying_kick: {
    duration: 0.34,
    activeStart: 0.04,
    activeEnd: 0.24,
    reachX: 74,
    reachY: 46,
    knockX: 560,
    knockY: -270,
    stun: 0.6,
    damage: 24,
    heavy: true,
    callout: 'WHAM!',
    cooldown: 0.18,
  },
  slide_kick: {
    duration: 0.32,
    activeStart: 0.04,
    activeEnd: 0.23,
    reachX: 68,
    reachY: 38,
    knockX: 440,
    knockY: -320,
    stun: 0.56,
    damage: 18,
    heavy: false,
    callout: 'SWEEP!',
    cooldown: 0.18,
  },
  shoryuken: {
    duration: 0.48,
    activeStart: 0.02,
    activeEnd: 0.34,
    reachX: 78,
    reachY: 98,
    knockX: 460,
    knockY: -780,
    stun: 0.95,
    damage: 38,
    heavy: true,
    callout: 'SHORYUKEN!!',
    cooldown: 0.34,
  },
  combo_finisher: {
    duration: 0.42,
    activeStart: 0.05,
    activeEnd: 0.28,
    reachX: 84,
    reachY: 56,
    knockX: 720,
    knockY: -470,
    stun: 0.88,
    damage: 34,
    heavy: true,
    callout: 'FURIE!!',
    cooldown: 0.24,
  },
  katana_slash: {
    duration: 0.24,
    activeStart: 0.02,
    activeEnd: 0.16,
    reachX: 112,
    reachY: 56,
    knockX: 490,
    knockY: -280,
    stun: 0.52,
    damage: 28,
    heavy: true,
    callout: 'SLASH!!',
    cooldown: 0.12,
  },
  hammer_slam: {
    duration: 0.44,
    activeStart: 0.08,
    activeEnd: 0.28,
    reachX: 108,
    reachY: 74,
    knockX: 840,
    knockY: -560,
    stun: 0.95,
    damage: 42,
    heavy: true,
    callout: 'BONK!!',
    cooldown: 0.28,
  },
  cannon_shot: {
    duration: 0.32,
    activeStart: 0.99, // Projectile handles hit resolution
    activeEnd: 0.99,
    reachX: 40,
    reachY: 40,
    knockX: 0,
    knockY: 0,
    stun: 0,
    damage: 0,
    heavy: true,
    callout: 'BOUM!',
    cooldown: 0.36,
  },
  grapple_shot: {
    duration: 0.32,
    activeStart: 0.99, // Grapple projectile handles latch & yank
    activeEnd: 0.99,
    reachX: 40,
    reachY: 40,
    knockX: 0,
    knockY: 0,
    stun: 0,
    damage: 0,
    heavy: false,
    callout: 'CLAC!',
    cooldown: 0.3,
  },
  whip_lash: {
    duration: 0.3,
    activeStart: 0.04,
    activeEnd: 0.19,
    reachX: 138,
    reachY: 46,
    knockX: -240, // Pulls rival slightly inward to extend combos!
    knockY: -220,
    stun: 0.56,
    damage: 18,
    heavy: false,
    callout: 'CLAC!',
    cooldown: 0.24,
  },
  shield_bash: {
    duration: 0.28,
    activeStart: 0.03,
    activeEnd: 0.18,
    reachX: 68,
    reachY: 48,
    knockX: 520,
    knockY: -240,
    stun: 0.62,
    damage: 16,
    heavy: true,
    callout: 'CLANG!',
    cooldown: 0.26,
  },
  ult_ninja: {
    duration: 0.38,
    activeStart: 0.02,
    activeEnd: 0.3,
    reachX: 120,
    reachY: 60,
    knockX: 460,
    knockY: -310,
    stun: 0.72,
    damage: 28,
    heavy: true,
    callout: 'OMBRE !',
    cooldown: 0.35,
  },
  ult_titan: {
    duration: 0.48,
    activeStart: 0.08,
    activeEnd: 0.34,
    reachX: 135,
    reachY: 78,
    knockX: 690,
    knockY: -500,
    stun: 0.85,
    damage: 30,
    heavy: true,
    callout: 'SÉISME !',
    cooldown: 0.42,
  },
  ult_acrobate: {
    duration: 0.42,
    activeStart: 0.02,
    activeEnd: 0.32,
    reachX: 100,
    reachY: 110,
    knockX: 380,
    knockY: -620,
    stun: 0.78,
    damage: 24,
    heavy: true,
    callout: 'OURAGAN !',
    cooldown: 0.34,
  },
  ult_pyro: {
    duration: 0.44,
    activeStart: 0.06,
    activeEnd: 0.3,
    reachX: 130,
    reachY: 96,
    knockX: 610,
    knockY: -470,
    stun: 0.8,
    damage: 28,
    heavy: true,
    callout: 'NOVA !',
    cooldown: 0.4,
  },
};

export const PHYSICS = {
  GRAVITY: 1420,
  MAX_FALL: 840,
  RUN_ACCEL: 2050,
  AIR_ACCEL: 1450,
  RUN_MAX_SPEED: 355,
  GROUND_FRICTION: 2150,
  AIR_DRAG: 320,
  JUMP_SPEED: 585,
  DOUBLE_JUMP_SPEED: 535,
  WALL_SLIDE_MAX_FALL: 150,
  WALL_JUMP_X: 390,
  WALL_JUMP_Y: 560,
  DASH_SPEED: 630,
  DASH_DURATION: 0.16,
  DASH_COOLDOWN: 1.85,
  SLIDE_SPEED: 465,
  SLIDE_DURATION: 0.38,
  COYOTE_TIME: 0.12,
  JUMP_BUFFER: 0.13,
  ATTACK_BUFFER: 0.12,
  SHORYUKEN_HOLD_DELAY: 0.14,
  SHORYUKEN_CHARGE_TIME: 0.52,
  SHORYUKEN_MIN_RATIO: 0.55,
  SHORYUKEN_MAX_HOLD: 1.35,
  COMBO_WINDOW: 2.6,
  TRAP_REGEN_TIME: 11.0,
  JETPACK_MAX_FUEL: 1.3,
  JETPACK_THRUST: 2300,
  JETPACK_MAX_RISE: -340,
  GRAPPLE_RANGE: 245,
  OPENING_TRUCE_DURATION: 3.0,
  PERFECT_DODGE_WINDOW: 0.24,
  PARRY_WINDOW: 0.28,
  PARRY_COOLDOWN: 1.75,
  WALL_BOUNCE_MIN_VX: 360,
  // Tactical Endurance / Stamina tuning
  MAX_STAMINA: 100,
  STAMINA_DASH_COST: 26,
  STAMINA_PARRY_COST: 16,
  STAMINA_LIGHT_ATK_COST: 8,
  STAMINA_HEAVY_ATK_COST: 18,
  STAMINA_VAULT_COST: 10,
  STAMINA_REGEN_IDLE: 38,
  STAMINA_REGEN_MOVING: 19,
  STAMINA_REGEN_DELAY: 0.55,
  EXHAUSTED_DURATION: 1.4,
  WHIFF_RECOVERY_HEAVY: 0.24,
  PLAYER_WIDTH: 26,
  PLAYER_HEIGHT: 56,
  PLAYER_SLIDE_HEIGHT: 30,
};

export interface StickmanClassConfig {
  id: 'ninja' | 'titan' | 'acrobate' | 'pyro';
  name: string;
  shortPerk: string;
  description: string;
  accent: string;
  maxHp: number;
  maxHpMult: number;
  speedMult: number;
  dashCooldownMult: number;
  maxJumps: number;
  extraJumps: number;
  knockbackMult: number;
  trapRegenMult: number;
  blastRadiusMult: number;
  grappleRangeMult: number;
  jetpackDrainMult: number;
}

export const STICKMAN_CLASS_META: Record<'ninja' | 'titan' | 'acrobate' | 'pyro', StickmanClassConfig> = {
  ninja: {
    id: 'ninja',
    name: 'Ninja',
    shortPerk: 'Dash éclair + 3 Shurikens',
    description: 'Dash ultra rapide, esquive agile et rafale de 3 shurikens.',
    accent: '#141418',
    maxHp: 100,
    maxHpMult: 1.0,
    speedMult: 1.06,
    dashCooldownMult: 0.65,
    maxJumps: 2,
    extraJumps: 0,
    knockbackMult: 1.0,
    trapRegenMult: 0.9,
    blastRadiusMult: 1.0,
    grappleRangeMult: 1.0,
    jetpackDrainMult: 1.0,
  },
  titan: {
    id: 'titan',
    name: 'Titan',
    shortPerk: '+25% PV + Onde de choc',
    description: 'Plus résistant, coups lourds et écrasement au sol (Bas en l’air).',
    accent: '#DC2626',
    maxHp: 125,
    maxHpMult: 1.25,
    speedMult: 0.96,
    dashCooldownMult: 1.0,
    maxJumps: 2,
    extraJumps: 0,
    knockbackMult: 1.22,
    trapRegenMult: 1.0,
    blastRadiusMult: 1.05,
    grappleRangeMult: 1.0,
    jetpackDrainMult: 1.0,
  },
  acrobate: {
    id: 'acrobate',
    name: 'Acrobate',
    shortPerk: 'Triple saut + Grappin Pro',
    description: 'Triple saut aérien, grappin plus long et Jetpack +30% économe.',
    accent: '#2563EB',
    maxHp: 95,
    maxHpMult: 0.95,
    speedMult: 1.04,
    dashCooldownMult: 0.9,
    maxJumps: 3,
    extraJumps: 1,
    knockbackMult: 0.95,
    trapRegenMult: 1.0,
    blastRadiusMult: 1.0,
    grappleRangeMult: 1.25,
    jetpackDrainMult: 0.7,
  },
  pyro: {
    id: 'pyro',
    name: 'Pyro',
    shortPerk: 'Méga TNT + Dash explosif',
    description: 'Explosions +35% plus grosses, pièges rapides et dash enflammé.',
    accent: '#EA580C',
    maxHp: 100,
    maxHpMult: 1.0,
    speedMult: 1.0,
    dashCooldownMult: 0.9,
    maxJumps: 2,
    extraJumps: 0,
    knockbackMult: 1.05,
    trapRegenMult: 0.68,
    blastRadiusMult: 1.35,
    grappleRangeMult: 1.0,
    jetpackDrainMult: 0.9,
  },
};

export interface BotDifficultyConfig {
  id: BotDifficulty;
  label: string;
  description: string;
  speedMult: number;
  accelMult: number;
  attackChance: number;
  trapChance: number;
  dashMult: number;
  weaponSeekRange: number;
}

export const BOT_DIFFICULTY_META: Record<BotDifficulty, BotDifficultyConfig> = {
  easy: {
    id: 'easy',
    label: 'Facile',
    description: 'Bots détendus, idéal pour débuter ou jouer sur mobile',
    speedMult: 0.72,
    accelMult: 0.74,
    attackChance: 0.35,
    trapChance: 0.3,
    dashMult: 2.1,
    weaponSeekRange: 110,
  },
  normal: {
    id: 'normal',
    label: 'Normal',
    description: 'Course et bagarre équilibrées',
    speedMult: 0.87,
    accelMult: 0.89,
    attackChance: 0.68,
    trapChance: 0.65,
    dashMult: 1.35,
    weaponSeekRange: 190,
  },
  hard: {
    id: 'hard',
    label: 'Difficile',
    description: 'Bots nerveux, combos agressifs et turbo constant',
    speedMult: 1.03,
    accelMult: 1.06,
    attackChance: 1.0,
    trapChance: 1.0,
    dashMult: 0.9,
    weaponSeekRange: 260,
  },
};

export const ULTIMATE_META: Record<
  'ninja' | 'titan' | 'acrobate' | 'pyro',
  { name: string; color: string; attackKind: 'ult_ninja' | 'ult_titan' | 'ult_acrobate' | 'ult_pyro' }
> = {
  ninja: { name: 'Ombre Éclair', color: '#141418', attackKind: 'ult_ninja' },
  titan: { name: 'Onde de Choc', color: '#DC2626', attackKind: 'ult_titan' },
  acrobate: { name: 'Ouragan Céleste', color: '#2563EB', attackKind: 'ult_acrobate' },
  pyro: { name: 'Nova d’Encre', color: '#EA580C', attackKind: 'ult_pyro' },
};

export const WORLD_THEMES: Array<{ id: WorldTheme; label: string; accent: string }> = [
  { id: 'classic', label: 'Cahier', accent: '#141418' },
  { id: 'neon_night', label: 'Nuit Néon', accent: '#06B6D4' },
  { id: 'storm', label: 'Tempête', accent: '#3B82F6' },
  { id: 'burnt_notebook', label: 'Brûlé', accent: '#EA580C' },
];

export const WEATHER_OPTIONS: Array<{ id: WeatherKind; label: string; hint: string; accent: string }> = [
  { id: 'clear', label: 'Clair', hint: 'Physique standard', accent: '#64748B' },
  { id: 'wind', label: 'Vent', hint: 'Rafales tactiques', accent: '#0EA5E9' },
  { id: 'ice', label: 'Glace', hint: 'Sols glissants', accent: '#38BDF8' },
  { id: 'lightning', label: 'Foudre', hint: 'Éclairs télégraphiés', accent: '#EAB308' },
];

export const DEFAULT_MATCH_MODIFIERS: MatchModifiers = {
  lowGravity: false,
  infiniteWeapons: false,
  oneHitKO: false,
};

export const EMOTE_BUBBLES: Record<EmoteId, { badge: string; label: string; color: string }> = {
  gg: { badge: 'GG!', label: 'Bien joué', color: '#16A34A' },
  laugh: { badge: 'HAHA!', label: 'Rire', color: '#F59E0B' },
  flex: { badge: 'BOOM!', label: 'Costaud', color: '#E11D48' },
  taunt: { badge: 'VIENS!', label: 'Défi', color: '#7C3AED' },
  panic: { badge: 'OUPS!', label: 'Panique', color: '#2563EB' },
  crown: { badge: 'ROI!', label: 'Couronne', color: '#CA8A04' },
};

export const QUICK_CHAT_PRESETS: string[] = [
  'Bien joué !',
  'Prêt !',
  'En garde !',
  'Revanche ?',
  'Beau combo !',
];

export const DEFAULT_TOUCH_LAYOUT = {
  scale: 1.0,
  offsetY: 0,
  opacity: 0.92,
  autoSprint: false,
  customPositions: {},
};

export const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  musicVolume: 0.65,
  sfxVolume: 0.85,
  vibrationLevel: 1,
};

export const BEST_TIMES_STORAGE_KEY = 'stick_rush_best_times_v1';
export const BOT_DIFFICULTY_STORAGE_KEY = 'stick_rush_bot_difficulty_v1';
export const STICKMAN_CLASS_STORAGE_KEY = 'stick_rush_class_v1';
export const TOUCH_LAYOUT_STORAGE_KEY = 'stick_rush_touch_layout_v1';
export const CUSTOM_MAPS_STORAGE_KEY = 'stick_rush_custom_maps_v1';
export const WORLD_THEME_STORAGE_KEY = 'stick_rush_world_theme_v1';
export const AUDIO_SETTINGS_STORAGE_KEY = 'stick_rush_audio_settings_v1';
export const GHOSTS_STORAGE_KEY = 'stick_rush_ghosts_v1';
