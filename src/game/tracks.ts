import type { Platform, TrackDefinition, TrackId, TrapCrate, Checkpoint } from './types';

function plat(
  id: string,
  x: number,
  y: number,
  w: number,
  h: number,
  kind: Platform['kind'] = 'solid',
  extra?: Partial<Platform>,
): Platform {
  return {
    id,
    x,
    y,
    w,
    h,
    kind,
    baseX: x,
    baseY: y,
    ...extra,
  };
}

function crate(id: string, x: number, y: number): TrapCrate {
  return { id, x, y, respawnTimer: 0 };
}

function createCahierTrack(): TrackDefinition {
  const platforms: Platform[] = [
    // Wide open starting runway (safe if player stands still for several seconds)
    plat('c_start', -120, 420, 740, 140, 'solid'),
    plat('c_start_backwall', -140, 40, 40, 520, 'wall'),

    // Early parkour steps + upper shortcut
    plat('c_p1', 690, 390, 260, 170, 'solid'),
    plat('c_p1_high', 760, 255, 220, 18, 'oneway'),
    plat('c_boost1', 810, 380, 100, 14, 'boost'),

    // Gap jump & low slide beam
    plat('c_p2', 1050, 370, 480, 190, 'solid'),
    plat('c_slide_beam', 1200, 286, 160, 42, 'solid'), // Slide underneath or jump over!

    // Wall-jump chimney & split route
    plat('c_p3', 1620, 390, 340, 170, 'solid'),
    plat('c_wall_l', 1840, 160, 28, 170, 'wall'),
    plat('c_wall_r', 1970, 120, 28, 220, 'wall'),
    plat('c_upper_bridge', 2000, 165, 420, 18, 'oneway'),
    plat('c_lower_p4', 2020, 410, 460, 150, 'solid'),
    plat('c_bounce1', 2380, 396, 80, 18, 'bounce'),

    // Moving bridge gauntlet
    plat('c_move1', 2580, 320, 160, 22, 'solid', { moveAxis: 'y', moveAmp: 65, moveSpeed: 2.1, movePhase: 0 }),
    plat('c_move2', 2840, 280, 160, 22, 'solid', { moveAxis: 'x', moveAmp: 55, moveSpeed: 2.2, movePhase: 1.4 }),
    plat('c_p5', 3110, 340, 520, 220, 'solid'),
    plat('c_saw1', 3320, 322, 56, 20, 'hazard'),
    plat('c_p5_top', 3240, 210, 240, 18, 'oneway'),

    // Rooftop sprint with dual levels
    plat('c_p6', 3730, 360, 390, 200, 'solid'),
    plat('c_boost2', 3850, 350, 110, 14, 'boost'),
    plat('c_p7', 4230, 310, 340, 250, 'solid'),
    plat('c_p7_high', 4320, 185, 290, 18, 'oneway'),
    plat('c_bounce2', 4510, 296, 75, 18, 'bounce'),

    // Final duel arena & dash to finish
    plat('c_p8', 4680, 340, 540, 220, 'solid'),
    plat('c_slide_beam2', 4860, 256, 150, 42, 'solid'),
    plat('c_p9', 5320, 320, 420, 240, 'solid'),
    plat('c_boost3', 5460, 310, 120, 14, 'boost'),
    plat('c_finish_pad', 5820, 340, 720, 220, 'solid'),
  ];

  const crates: TrapCrate[] = [
    crate('cc1', 500, 370),
    crate('cc2', 870, 205),
    crate('cc3', 1390, 320),
    crate('cc4', 2160, 115),
    crate('cc5', 2220, 360),
    crate('cc6', 3360, 160),
    crate('cc7', 3920, 300),
    crate('cc8', 4450, 135),
    crate('cc9', 5080, 290),
    crate('cc10', 5550, 260),
  ];

  const checkpoints: Checkpoint[] = [
    { x: 180, y: 360 },
    { x: 1120, y: 310 },
    { x: 2080, y: 350 },
    { x: 3180, y: 280 },
    { x: 4290, y: 250 },
    { x: 5380, y: 260 },
  ];

  return {
    id: 'cahier',
    name: "Cahier d'Animateur",
    subtitle: 'Parkour classique · Sauts muraux & raccourcis',
    length: 6040,
    spawnX: 160,
    spawnY: 360,
    deathY: 740,
    theme: 'notebook',
    platforms,
    crates,
    checkpoints,
  };
}

function createChantierTrack(): TrackDefinition {
  const platforms: Platform[] = [
    plat('ch_start', -120, 430, 680, 140, 'solid'),
    plat('ch_back', -140, 20, 40, 550, 'wall'),

    // Ascending scaffolding
    plat('ch_s1', 640, 380, 240, 22, 'oneway'),
    plat('ch_s2', 930, 310, 240, 22, 'oneway'),
    plat('ch_s3', 1220, 240, 320, 24, 'solid'),
    plat('ch_low_safe', 660, 455, 860, 110, 'solid'),
    plat('ch_bounce1', 1430, 440, 82, 18, 'bounce'),

    // Crane moving platforms
    plat('ch_crane1', 1640, 310, 180, 24, 'solid', { moveAxis: 'x', moveAmp: 75, moveSpeed: 2.3, movePhase: 0.4 }),
    plat('ch_crane2', 1970, 260, 180, 24, 'solid', { moveAxis: 'y', moveAmp: 75, moveSpeed: 2.0, movePhase: 1.7 }),
    plat('ch_mid1', 2260, 330, 520, 230, 'solid'),
    plat('ch_hazard1', 2460, 312, 60, 20, 'hazard'),
    plat('ch_beam1', 2580, 245, 130, 42, 'solid'),

    // Double wall climb tower
    plat('ch_tower_base', 2890, 390, 360, 170, 'solid'),
    plat('ch_w1', 3060, 140, 28, 200, 'wall'),
    plat('ch_w2', 3190, 100, 28, 250, 'wall'),
    plat('ch_sky_deck', 3220, 140, 560, 22, 'oneway'),
    plat('ch_sky_boost', 3420, 128, 120, 14, 'boost'),
    plat('ch_low_deck', 3300, 410, 560, 150, 'solid'),
    plat('ch_hazard2', 3550, 392, 64, 20, 'hazard'),

    // High-speed descent & jump pads
    plat('ch_drop1', 3960, 330, 310, 230, 'solid'),
    plat('ch_bounce2', 4180, 315, 76, 18, 'bounce'),
    plat('ch_move3', 4380, 250, 170, 24, 'solid', { moveAxis: 'y', moveAmp: 60, moveSpeed: 2.5, movePhase: 0.9 }),
    plat('ch_bridge', 4660, 310, 620, 250, 'solid'),
    plat('ch_boost2', 4840, 300, 130, 14, 'boost'),
    plat('ch_hazard3', 5090, 292, 58, 20, 'hazard'),

    // Sprint finish
    plat('ch_pre_fin', 5390, 330, 350, 230, 'solid'),
    plat('ch_finish', 5840, 330, 740, 230, 'solid'),
  ];

  const crates: TrapCrate[] = [
    crate('chc1', 460, 380),
    crate('chc2', 1050, 260),
    crate('chc3', 1350, 190),
    crate('chc4', 2380, 280),
    crate('chc5', 3360, 90),
    crate('chc6', 3460, 360),
    crate('chc7', 4060, 280),
    crate('chc8', 4940, 250),
    crate('chc9', 5560, 280),
  ];

  const checkpoints: Checkpoint[] = [
    { x: 160, y: 370 },
    { x: 1260, y: 180 },
    { x: 2320, y: 270 },
    { x: 3340, y: 350 },
    { x: 4720, y: 250 },
    { x: 5460, y: 270 },
  ];

  return {
    id: 'chantier',
    name: 'Chantier Croquis',
    subtitle: 'Échafaudages mobiles · Grues & pièges aériens',
    length: 6060,
    spawnX: 160,
    spawnY: 370,
    deathY: 740,
    theme: 'blueprint',
    platforms,
    crates,
    checkpoints,
  };
}

function createAreneTrack(): TrackDefinition {
  const platforms: Platform[] = [
    plat('a_start', -120, 410, 660, 150, 'solid'),
    plat('a_back', -140, 20, 40, 540, 'wall'),

    // Fast turbo brawl bridge
    plat('a_boost0', 380, 400, 110, 14, 'boost'),
    plat('a_b1', 640, 380, 540, 180, 'solid'),
    plat('a_b1_top', 760, 250, 280, 18, 'oneway'),
    plat('a_b2', 1290, 350, 460, 210, 'solid'),
    plat('a_slide1', 1460, 266, 140, 42, 'solid'),

    // Bouncy duel chasm
    plat('a_b3', 1860, 400, 260, 160, 'solid'),
    plat('a_bounce1', 2020, 386, 80, 18, 'bounce'),
    plat('a_air1', 2220, 260, 240, 22, 'oneway'),
    plat('a_air2', 2560, 220, 240, 22, 'oneway'),
    plat('a_low1', 2240, 425, 580, 135, 'solid'),
    plat('a_haz1', 2500, 407, 64, 20, 'hazard'),

    // Narrow brawl corridor with walls
    plat('a_arena', 2940, 350, 740, 210, 'solid'),
    plat('a_arena_top', 3120, 215, 380, 18, 'oneway'),
    plat('a_boost1', 3490, 340, 110, 14, 'boost'),

    // Sprint island hops
    plat('a_hop1', 3790, 320, 230, 240, 'solid'),
    plat('a_hop2', 4130, 280, 230, 280, 'solid'),
    plat('a_move1', 4470, 280, 180, 22, 'solid', { moveAxis: 'x', moveAmp: 65, moveSpeed: 2.6, movePhase: 0 }),
    plat('a_b4', 4780, 330, 560, 230, 'solid'),
    plat('a_haz2', 4990, 312, 58, 20, 'hazard'),
    plat('a_boost2', 5140, 320, 120, 14, 'boost'),

    // Final clash straightaway
    plat('a_finish', 5450, 330, 760, 230, 'solid'),
  ];

  const crates: TrapCrate[] = [
    crate('ac1', 440, 350),
    crate('ac2', 880, 200),
    crate('ac3', 980, 330),
    crate('ac4', 1640, 300),
    crate('ac5', 2340, 210),
    crate('ac6', 2680, 170),
    crate('ac7', 3250, 165),
    crate('ac8', 3320, 300),
    crate('ac9', 4240, 230),
    crate('ac10', 4880, 280),
    crate('ac11', 5250, 270),
  ];

  const checkpoints: Checkpoint[] = [
    { x: 150, y: 350 },
    { x: 1350, y: 290 },
    { x: 2290, y: 365 },
    { x: 3000, y: 290 },
    { x: 4180, y: 220 },
    { x: 4840, y: 270 },
  ];

  return {
    id: 'arene',
    name: 'Arène Chrono',
    subtitle: 'Bagarre intense · Caisses denses & turbo',
    length: 5720,
    spawnX: 150,
    spawnY: 350,
    deathY: 740,
    theme: 'studio',
    platforms,
    crates,
    checkpoints,
  };
}

function createArenaCahier(): TrackDefinition {
  const platforms: Platform[] = [
    // Main central brawling floor
    plat('ac_main', 140, 440, 820, 46, 'solid'),
    // Lower side safety islands with springs
    plat('ac_left_low', -30, 405, 130, 26, 'solid'),
    plat('ac_right_low', 1000, 405, 130, 26, 'solid'),
    plat('ac_bounce_l', -10, 392, 68, 16, 'bounce'),
    plat('ac_bounce_r', 1042, 392, 68, 16, 'bounce'),
    // Mid-tier dual platforms (classic Stick Fight layout!)
    plat('ac_mid_l', 180, 305, 220, 20, 'oneway'),
    plat('ac_mid_r', 700, 305, 220, 20, 'oneway'),
    // High king-of-the-hill platform
    plat('ac_top', 420, 195, 260, 20, 'oneway'),
    // Side wall-jump columns
    plat('ac_col_l', 85, 170, 24, 150, 'wall'),
    plat('ac_col_r', 990, 170, 24, 150, 'wall'),
  ];

  const crates: TrapCrate[] = [
    crate('aca1', 550, 150),
    crate('aca2', 290, 260),
    crate('aca3', 810, 260),
    crate('aca4', 550, 390),
  ];

  return {
    id: 'arene_cahier',
    name: 'Arène Cahier',
    subtitle: 'Bagarre Stick Fight · Plateformes & éjections',
    isArena: true,
    arenaBounds: { minX: -120, maxX: 1220, minY: 40, maxY: 660 },
    arenaSpawns: [
      { x: 260, y: 390 },
      { x: 840, y: 390 },
      { x: 290, y: 265 },
      { x: 810, y: 265 },
    ],
    length: 1100,
    spawnX: 260,
    spawnY: 390,
    deathY: 660,
    theme: 'notebook',
    platforms,
    crates,
    checkpoints: [{ x: 550, y: 380 }],
  };
}

function createTourEchafaud(): TrackDefinition {
  const platforms: Platform[] = [
    // Split twin foundations with central hazard pit
    plat('te_left', 90, 455, 360, 42, 'solid'),
    plat('te_right', 650, 455, 360, 42, 'solid'),
    plat('te_haz_mid', 485, 470, 130, 20, 'hazard'),
    // Moving crane bridge across the center
    plat('te_crane', 450, 345, 200, 20, 'solid', { moveAxis: 'y', moveAmp: 62, moveSpeed: 2.0, movePhase: 0 }),
    // Scaffolding wings
    plat('te_w_l', 110, 285, 210, 18, 'oneway'),
    plat('te_w_r', 780, 285, 210, 18, 'oneway'),
    // Top beams
    plat('te_top_l', 250, 175, 200, 18, 'oneway'),
    plat('te_top_r', 650, 175, 200, 18, 'oneway'),
    // Wall pillars
    plat('te_wall_l', 40, 180, 26, 220, 'wall'),
    plat('te_wall_r', 1034, 180, 26, 220, 'wall'),
    plat('te_bounce_l', 120, 440, 72, 16, 'bounce'),
    plat('te_bounce_r', 908, 440, 72, 16, 'bounce'),
  ];

  const crates: TrapCrate[] = [
    crate('tec1', 550, 235),
    crate('tec2', 215, 240),
    crate('tec3', 885, 240),
    crate('tec4', 350, 130),
    crate('tec5', 750, 130),
  ];

  return {
    id: 'tour_echafaud',
    name: 'Tour Échafaud',
    subtitle: 'Grue mobile · Pièges en hauteur & fosse centrale',
    isArena: true,
    arenaBounds: { minX: -100, maxX: 1200, minY: 40, maxY: 660 },
    arenaSpawns: [
      { x: 240, y: 400 },
      { x: 860, y: 400 },
      { x: 210, y: 240 },
      { x: 890, y: 240 },
    ],
    length: 1100,
    spawnX: 240,
    spawnY: 400,
    deathY: 660,
    theme: 'blueprint',
    platforms,
    crates,
    checkpoints: [{ x: 260, y: 390 }],
  };
}

function createPontSuspendu(): TrackDefinition {
  const platforms: Platform[] = [
    // Narrow high-tension bridge
    plat('ps_bridge', 180, 420, 740, 34, 'solid'),
    plat('ps_boost_l', 240, 410, 100, 12, 'boost'),
    // Overhead clash beams
    plat('ps_beam_c', 360, 285, 380, 22, 'oneway'),
    plat('ps_move_l', 80, 315, 160, 20, 'solid', { moveAxis: 'y', moveAmp: 55, moveSpeed: 2.2, movePhase: 0.5 }),
    plat('ps_move_r', 860, 315, 160, 20, 'solid', { moveAxis: 'y', moveAmp: 55, moveSpeed: 2.2, movePhase: 3.6 }),
    plat('ps_top', 450, 175, 200, 18, 'oneway'),
    plat('ps_bounce_c', 515, 405, 70, 16, 'bounce'),
  ];

  const crates: TrapCrate[] = [
    crate('psc1', 550, 130),
    crate('psc2', 420, 240),
    crate('psc3', 680, 240),
    crate('psc4', 320, 370),
    crate('psc5', 780, 370),
  ];

  return {
    id: 'pont_suspendu',
    name: 'Pont Suspendu',
    subtitle: 'Duel serré · Plateformes mobiles & caisses rapides',
    isArena: true,
    arenaBounds: { minX: -120, maxX: 1220, minY: 40, maxY: 650 },
    arenaSpawns: [
      { x: 290, y: 370 },
      { x: 810, y: 370 },
      { x: 450, y: 240 },
      { x: 650, y: 240 },
    ],
    length: 1100,
    spawnX: 290,
    spawnY: 370,
    deathY: 650,
    theme: 'studio',
    platforms,
    crates,
    checkpoints: [{ x: 550, y: 360 }],
  };
}

export const TRACK_LIST: Array<{ id: TrackId; name: string; subtitle: string }> = [
  { id: 'cahier', name: 'Cahier Flash', subtitle: 'Parkour classique · Sauts muraux & raccourcis' },
  { id: 'chantier', name: 'Chantier', subtitle: 'Échafaudages mobiles · Grues & pièges aériens' },
  { id: 'arene', name: 'Arène Chrono', subtitle: 'Bagarre intense · Caisses denses & turbo' },
];

export const ARENA_LIST: Array<{ id: TrackId; name: string; subtitle: string }> = [
  { id: 'arene_cahier', name: 'Arène Cahier', subtitle: 'Bagarre Stick Fight · Plateformes & éjections' },
  { id: 'tour_echafaud', name: 'Tour Échafaud', subtitle: 'Grue mobile · Pièges en hauteur & fosse centrale' },
  { id: 'pont_suspendu', name: 'Pont Suspendu', subtitle: 'Duel serré · Plateformes mobiles & caisses rapides' },
];

export function buildTrack(id: TrackId): TrackDefinition {
  if (id === 'chantier') return createChantierTrack();
  if (id === 'arene') return createAreneTrack();
  if (id === 'arene_cahier') return createArenaCahier();
  if (id === 'tour_echafaud') return createTourEchafaud();
  if (id === 'pont_suspendu') return createPontSuspendu();
  return createCahierTrack();
}
