import type { AttackKind, StickmanAppearance, TrapKind } from './types';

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
};

export const PHYSICS = {
  GRAVITY: 1580,
  MAX_FALL: 920,
  RUN_ACCEL: 2700,
  AIR_ACCEL: 1750,
  RUN_MAX_SPEED: 435,
  GROUND_FRICTION: 2400,
  AIR_DRAG: 340,
  JUMP_SPEED: 615,
  DOUBLE_JUMP_SPEED: 565,
  WALL_SLIDE_MAX_FALL: 165,
  WALL_JUMP_X: 430,
  WALL_JUMP_Y: 590,
  DASH_SPEED: 790,
  DASH_DURATION: 0.16,
  DASH_COOLDOWN: 1.55,
  SLIDE_SPEED: 540,
  SLIDE_DURATION: 0.36,
  COYOTE_TIME: 0.11,
  JUMP_BUFFER: 0.12,
  ATTACK_BUFFER: 0.12,
  TRAP_REGEN_TIME: 7.5,
  PLAYER_WIDTH: 26,
  PLAYER_HEIGHT: 56,
  PLAYER_SLIDE_HEIGHT: 30,
};

export const BEST_TIMES_STORAGE_KEY = 'stick_rush_best_times_v1';
