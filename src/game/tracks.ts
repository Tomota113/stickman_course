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

/**
 * Appends Acts 4 & 5 (~13,000px of varied wall-jumps, cranes, aerial boosts,
 * brawl decks, and final sprint) to any race track so parkour races are ~30,500-31,500px long.
 */
function appendMarathonActs(
  prefix: string,
  startX: number,
  platforms: Platform[],
  crates: TrapCrate[],
  checkpoints: Checkpoint[],
  style: 'cahier' | 'chantier' | 'arene',
): number {
  let x = startX;
  let idx = 1;
  const p = (dx: number, y: number, w: number, h: number, kind: Platform['kind'] = 'solid', extra?: Partial<Platform>) => {
    platforms.push(plat(`${prefix}_m_${idx++}`, x + dx, y, w, h, kind, extra));
  };
  const cr = (dx: number, y: number) => crates.push(crate(`${prefix}_mc_${idx++}`, x + dx, y));
  const cp = (dx: number, y: number) => checkpoints.push({ x: x + dx, y });

  // === ACTE 4 : Canyon à ressorts, grues synchronisées & grande cheminée (startX -> +6600) ===
  p(0, 340, 560, 220, 'solid');
  p(150, 330, 125, 14, 'boost');
  p(340, 256, 140, 42, 'solid');
  cr(260, 285);
  cp(80, 280);
  x += 680;

  // High sky route vs safe lower route with hazard
  p(0, 365, 320, 195, 'solid');
  p(220, 350, 78, 18, 'bounce');
  p(420, 200, 300, 20, 'oneway');
  p(820, 175, 320, 20, 'oneway');
  p(920, 163, 120, 14, 'boost');
  p(440, 415, 760, 145, 'solid');
  p(770, 397, 64, 20, 'hazard');
  cr(560, 150);
  cr(980, 365);
  cp(490, 355);
  x += 1320;

  // Triple moving platform gauntlet
  p(0, 315, 175, 22, 'solid', { moveAxis: 'y', moveAmp: 64, moveSpeed: 2.2, movePhase: 0.2 });
  p(300, 275, 175, 22, 'solid', { moveAxis: 'x', moveAmp: 62, moveSpeed: 2.3, movePhase: 1.5 });
  p(620, 310, 175, 22, 'solid', { moveAxis: 'y', moveAmp: 64, moveSpeed: 2.1, movePhase: 2.8 });
  p(920, 350, 680, 210, 'solid');
  p(1090, 215, 320, 18, 'oneway');
  p(1230, 332, 60, 20, 'hazard');
  cr(385, 195);
  cr(1240, 165);
  cp(980, 290);
  x += 1720;

  // Vertical wall-jump tower with sky boost bridge
  p(0, 400, 360, 160, 'solid');
  p(220, 125, 28, 215, 'wall');
  p(360, 90, 28, 255, 'wall');
  p(390, 140, 620, 20, 'oneway');
  p(610, 128, 130, 14, 'boost');
  p(440, 415, 640, 145, 'solid');
  p(710, 397, 66, 20, 'hazard');
  p(980, 400, 78, 18, 'bounce');
  cr(675, 92);
  cr(840, 365);
  cp(500, 355);
  x += 1200;

  // Wide Act-4 Brawl Arena Deck
  p(0, 345, 920, 215, 'solid');
  p(190, 210, 480, 18, 'oneway');
  p(700, 261, 145, 42, 'solid');
  if (style !== 'cahier') {
    p(420, 327, 60, 20, 'hazard');
  }
  cr(390, 160);
  cr(510, 295);
  cp(70, 285);
  x += 1050;

  // === ACTE 5 : Spirale Turbo, Ponts Aériens & Grand Sprint Final (+6400) ===
  p(0, 330, 580, 230, 'solid');
  p(140, 320, 130, 14, 'boost');
  p(440, 316, 78, 18, 'bounce');
  cr(280, 275);
  x += 700;

  // Stepped parkour hops
  p(0, 295, 250, 265, 'solid');
  p(370, 255, 250, 305, 'solid');
  p(740, 305, 280, 255, 'solid');
  p(930, 291, 76, 18, 'bounce');
  cr(495, 205);
  cp(800, 245);
  x += 1140;

  // Twin moving cranes over safety net
  p(0, 205, 260, 20, 'oneway');
  p(370, 260, 185, 22, 'solid', { moveAxis: 'x', moveAmp: 68, moveSpeed: 2.5, movePhase: 0.4 });
  p(710, 235, 185, 22, 'solid', { moveAxis: 'y', moveAmp: 62, moveSpeed: 2.4, movePhase: 2.0 });
  p(40, 425, 880, 135, 'solid');
  p(430, 407, 68, 20, 'hazard');
  cr(130, 155);
  cr(680, 375);
  cp(110, 365);
  x += 1040;

  // High-speed slide & boost chicane
  p(0, 340, 740, 220, 'solid');
  p(150, 256, 145, 42, 'solid');
  p(370, 330, 130, 14, 'boost');
  p(540, 256, 145, 42, 'solid');
  cr(330, 290);
  cp(70, 280);
  x += 860;

  // Penultimate Brawl Stage
  p(0, 350, 960, 210, 'solid');
  p(180, 215, 260, 18, 'oneway');
  p(540, 215, 260, 18, 'oneway');
  p(360, 130, 240, 18, 'oneway');
  p(445, 332, 64, 20, 'hazard');
  cr(480, 82);
  cr(310, 165);
  cr(670, 165);
  cp(90, 290);
  x += 1090;

  // Final Turbo Runway & Grand Finish Pad
  p(0, 330, 560, 230, 'solid');
  p(140, 320, 140, 14, 'boost');
  p(390, 312, 58, 20, 'hazard');
  cr(260, 275);
  cp(70, 270);
  x += 680;

  p(0, 315, 580, 245, 'solid');
  p(160, 305, 140, 14, 'boost');
  p(370, 231, 140, 42, 'solid');
  cr(310, 265);
  x += 700;

  // Finish platform
  p(0, 340, 920, 220, 'solid');
  return x + 220;
}

function createCahierTrack(): TrackDefinition {
  const platforms: Platform[] = [
    // === ACTE 1 : Départ, glissades & cheminée murale (0 -> 5800) ===
    plat('c_start', -120, 420, 740, 140, 'solid'),
    plat('c_start_backwall', -140, 40, 40, 520, 'wall'),

    plat('c_p1', 690, 390, 260, 170, 'solid'),
    plat('c_p1_high', 760, 255, 220, 18, 'oneway'),
    plat('c_boost1', 810, 380, 100, 14, 'boost'),

    plat('c_p2', 1050, 370, 480, 190, 'solid'),
    plat('c_slide_beam', 1200, 286, 160, 42, 'solid'),

    plat('c_p3', 1620, 390, 340, 170, 'solid'),
    plat('c_wall_l', 1840, 160, 28, 170, 'wall'),
    plat('c_wall_r', 1970, 120, 28, 220, 'wall'),
    plat('c_upper_bridge', 2000, 165, 420, 18, 'oneway'),
    plat('c_lower_p4', 2020, 410, 460, 150, 'solid'),
    plat('c_bounce1', 2380, 396, 80, 18, 'bounce'),

    plat('c_move1', 2580, 320, 160, 22, 'solid', { moveAxis: 'y', moveAmp: 65, moveSpeed: 2.1, movePhase: 0 }),
    plat('c_move2', 2840, 280, 160, 22, 'solid', { moveAxis: 'x', moveAmp: 55, moveSpeed: 2.2, movePhase: 1.4 }),
    plat('c_p5', 3110, 340, 520, 220, 'solid'),
    plat('c_saw1', 3320, 322, 56, 20, 'hazard'),
    plat('c_p5_top', 3240, 210, 240, 18, 'oneway'),

    plat('c_p6', 3730, 360, 390, 200, 'solid'),
    plat('c_boost2', 3850, 350, 110, 14, 'boost'),
    plat('c_p7', 4230, 310, 340, 250, 'solid'),
    plat('c_p7_high', 4320, 185, 290, 18, 'oneway'),
    plat('c_bounce2', 4510, 296, 75, 18, 'bounce'),

    plat('c_p8', 4680, 340, 540, 220, 'solid'),
    plat('c_slide_beam2', 4860, 256, 150, 42, 'solid'),
    plat('c_p9', 5320, 320, 460, 240, 'solid'),
    plat('c_boost3', 5470, 310, 120, 14, 'boost'),

    // === ACTE 2 : Ponts suspendus & raccourcis aériens (5800 -> 11400) ===
    plat('c_a2_1', 5900, 340, 340, 220, 'solid'),
    plat('c_a2_bounce1', 6150, 325, 76, 18, 'bounce'),
    plat('c_a2_sky1', 6340, 185, 320, 18, 'oneway'),
    plat('c_a2_sky2', 6760, 160, 320, 18, 'oneway'),
    plat('c_a2_low1', 6360, 410, 740, 150, 'solid'),
    plat('c_a2_haz1', 6680, 392, 64, 20, 'hazard'),

    plat('c_a2_2', 7220, 360, 560, 200, 'solid'),
    plat('c_a2_slide1', 7380, 276, 140, 42, 'solid'),
    plat('c_a2_slide2', 7590, 276, 130, 42, 'solid'),

    plat('c_a2_move1', 7900, 310, 170, 22, 'solid', { moveAxis: 'y', moveAmp: 70, moveSpeed: 2.3, movePhase: 0.3 }),
    plat('c_a2_move2', 8190, 270, 170, 22, 'solid', { moveAxis: 'x', moveAmp: 60, moveSpeed: 2.1, movePhase: 1.8 }),
    plat('c_a2_move3', 8490, 310, 170, 22, 'solid', { moveAxis: 'y', moveAmp: 65, moveSpeed: 2.4, movePhase: 2.9 }),

    plat('c_a2_3', 8780, 350, 620, 210, 'solid'),
    plat('c_a2_boost1', 8920, 340, 120, 14, 'boost'),
    plat('c_a2_haz2', 9170, 332, 60, 20, 'hazard'),
    plat('c_a2_top3', 9060, 215, 290, 18, 'oneway'),

    // Grande cheminée de sauts muraux + pont turbo
    plat('c_a2_4', 9520, 400, 350, 160, 'solid'),
    plat('c_a2_wl', 9740, 130, 28, 210, 'wall'),
    plat('c_a2_wr', 9880, 95, 28, 250, 'wall'),
    plat('c_a2_highdeck', 9910, 145, 620, 20, 'oneway'),
    plat('c_a2_highboost', 10160, 133, 130, 14, 'boost'),
    plat('c_a2_lowdeck', 9960, 410, 620, 150, 'solid'),
    plat('c_a2_haz3', 10240, 392, 68, 20, 'hazard'),

    plat('c_a2_5', 10700, 350, 560, 210, 'solid'),
    plat('c_a2_bounce2', 11160, 336, 78, 18, 'bounce'),

    // === ACTE 3 : Spirale d'animation & ligne droite finale (11400 -> 17800) ===
    plat('c_a3_1', 11380, 250, 280, 24, 'oneway'),
    plat('c_a3_2', 11750, 290, 320, 270, 'solid'),
    plat('c_a3_3', 12180, 340, 580, 220, 'solid'),
    plat('c_a3_slide1', 12360, 256, 170, 42, 'solid'),
    plat('c_a3_boost1', 12590, 330, 120, 14, 'boost'),

    plat('c_a3_hop1', 12890, 310, 240, 250, 'solid'),
    plat('c_a3_hop2', 13250, 270, 240, 290, 'solid'),
    plat('c_a3_hop3', 13610, 320, 260, 240, 'solid'),
    plat('c_a3_bounce1', 13780, 306, 76, 18, 'bounce'),

    plat('c_a3_air1', 13990, 200, 250, 20, 'oneway'),
    plat('c_a3_move1', 14360, 260, 175, 22, 'solid', { moveAxis: 'x', moveAmp: 70, moveSpeed: 2.5, movePhase: 0.7 }),
    plat('c_a3_low_safe', 14020, 425, 680, 135, 'solid'),
    plat('c_a3_haz1', 14320, 407, 64, 20, 'hazard'),

    // Arène de bagarre pré-arrivée
    plat('c_a3_brawl', 14820, 350, 860, 210, 'solid'),
    plat('c_a3_brawl_top', 15030, 215, 420, 18, 'oneway'),
    plat('c_a3_slide2', 15440, 266, 140, 42, 'solid'),

    // Sprint final avec turbos
    plat('c_a3_pre1', 15800, 330, 520, 230, 'solid'),
    plat('c_a3_boost2', 15980, 320, 130, 14, 'boost'),
    plat('c_a3_pre2', 16440, 310, 560, 250, 'solid'),
    plat('c_a3_haz2', 16690, 292, 58, 20, 'hazard'),
    plat('c_a3_boost3', 16820, 300, 130, 14, 'boost'),
    plat('c_a3_pre3', 17120, 340, 420, 220, 'solid'),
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
    crate('cc10', 5580, 260),
    crate('cc11', 6490, 135),
    crate('cc12', 6920, 360),
    crate('cc13', 7540, 310),
    crate('cc14', 8980, 295),
    crate('cc15', 9210, 165),
    crate('cc16', 10180, 95),
    crate('cc17', 10380, 360),
    crate('cc18', 10940, 300),
    crate('cc19', 11520, 200),
    crate('cc20', 12450, 290),
    crate('cc21', 13370, 220),
    crate('cc22', 14110, 150),
    crate('cc23', 15180, 165),
    crate('cc24', 15240, 300),
    crate('cc25', 16060, 275),
    crate('cc26', 16720, 240),
    crate('cc27', 17300, 290),
  ];

  const checkpoints: Checkpoint[] = [
    { x: 180, y: 360 },
    { x: 1120, y: 310 },
    { x: 2080, y: 350 },
    { x: 3180, y: 280 },
    { x: 4290, y: 250 },
    { x: 5380, y: 260 },
    { x: 6420, y: 350 },
    { x: 7280, y: 300 },
    { x: 8840, y: 290 },
    { x: 10020, y: 350 },
    { x: 10760, y: 290 },
    { x: 12240, y: 280 },
    { x: 13660, y: 260 },
    { x: 14890, y: 290 },
    { x: 15860, y: 270 },
    { x: 17180, y: 280 },
  ];

  const finishX = appendMarathonActs('c', 17660, platforms, crates, checkpoints, 'cahier');

  return {
    id: 'cahier',
    name: 'Cahier Flash',
    subtitle: 'Marathon parkour XXL · 5 actes, sauts muraux & raccourcis',
    length: finishX,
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
    // === ACTE 1 : Échafaudages & premières grues (0 -> 6000) ===
    plat('ch_start', -120, 430, 680, 140, 'solid'),
    plat('ch_back', -140, 20, 40, 550, 'wall'),

    plat('ch_s1', 640, 380, 240, 22, 'oneway'),
    plat('ch_s2', 930, 310, 240, 22, 'oneway'),
    plat('ch_s3', 1220, 240, 320, 24, 'solid'),
    plat('ch_low_safe', 660, 455, 860, 110, 'solid'),
    plat('ch_bounce1', 1430, 440, 82, 18, 'bounce'),

    plat('ch_crane1', 1640, 310, 180, 24, 'solid', { moveAxis: 'x', moveAmp: 75, moveSpeed: 2.3, movePhase: 0.4 }),
    plat('ch_crane2', 1970, 260, 180, 24, 'solid', { moveAxis: 'y', moveAmp: 75, moveSpeed: 2.0, movePhase: 1.7 }),
    plat('ch_mid1', 2260, 330, 520, 230, 'solid'),
    plat('ch_hazard1', 2460, 312, 60, 20, 'hazard'),
    plat('ch_beam1', 2580, 245, 130, 42, 'solid'),

    plat('ch_tower_base', 2890, 390, 360, 170, 'solid'),
    plat('ch_w1', 3060, 140, 28, 200, 'wall'),
    plat('ch_w2', 3190, 100, 28, 250, 'wall'),
    plat('ch_sky_deck', 3220, 140, 560, 22, 'oneway'),
    plat('ch_sky_boost', 3420, 128, 120, 14, 'boost'),
    plat('ch_low_deck', 3300, 410, 560, 150, 'solid'),
    plat('ch_hazard2', 3550, 392, 64, 20, 'hazard'),

    plat('ch_drop1', 3960, 330, 310, 230, 'solid'),
    plat('ch_bounce2', 4180, 315, 76, 18, 'bounce'),
    plat('ch_move3', 4380, 250, 170, 24, 'solid', { moveAxis: 'y', moveAmp: 60, moveSpeed: 2.5, movePhase: 0.9 }),
    plat('ch_bridge', 4660, 310, 620, 250, 'solid'),
    plat('ch_boost2', 4840, 300, 130, 14, 'boost'),
    plat('ch_hazard3', 5090, 292, 58, 20, 'hazard'),
    plat('ch_p_mid', 5400, 340, 480, 220, 'solid'),

    // === ACTE 2 : Relais de grues & poutrelles en hauteur (6000 -> 12000) ===
    plat('ch_a2_cr1', 6010, 300, 180, 24, 'solid', { moveAxis: 'x', moveAmp: 70, moveSpeed: 2.2, movePhase: 0.1 }),
    plat('ch_a2_cr2', 6340, 250, 180, 24, 'solid', { moveAxis: 'y', moveAmp: 70, moveSpeed: 2.4, movePhase: 1.2 }),
    plat('ch_a2_cr3', 6670, 300, 180, 24, 'solid', { moveAxis: 'x', moveAmp: 70, moveSpeed: 2.1, movePhase: 2.6 }),
    plat('ch_a2_plat1', 6980, 350, 640, 210, 'solid'),
    plat('ch_a2_beam1', 7180, 266, 150, 42, 'solid'),
    plat('ch_a2_boost1', 7420, 340, 120, 14, 'boost'),

    // Escalier d'échafaudages à double étage
    plat('ch_a2_st1', 7750, 390, 280, 170, 'solid'),
    plat('ch_a2_st2', 8130, 320, 260, 20, 'oneway'),
    plat('ch_a2_st3', 8480, 245, 320, 20, 'oneway'),
    plat('ch_a2_st_low', 8140, 435, 760, 125, 'solid'),
    plat('ch_a2_haz1', 8470, 417, 68, 20, 'hazard'),
    plat('ch_a2_bounce1', 8800, 420, 78, 18, 'bounce'),

    plat('ch_a2_deck', 9020, 290, 680, 270, 'solid'),
    plat('ch_a2_deck_top', 9180, 165, 340, 18, 'oneway'),
    plat('ch_a2_haz2', 9350, 272, 60, 20, 'hazard'),

    // Tour double mur
    plat('ch_a2_tw_base', 9820, 400, 380, 160, 'solid'),
    plat('ch_a2_w1', 10020, 130, 28, 210, 'wall'),
    plat('ch_a2_w2', 10160, 95, 28, 250, 'wall'),
    plat('ch_a2_sky', 10190, 145, 580, 20, 'oneway'),
    plat('ch_a2_sky_b', 10420, 133, 130, 14, 'boost'),
    plat('ch_a2_low2', 10240, 410, 620, 150, 'solid'),

    plat('ch_a2_cr4', 10990, 320, 180, 24, 'solid', { moveAxis: 'y', moveAmp: 68, moveSpeed: 2.3, movePhase: 0.5 }),
    plat('ch_a2_end', 11300, 340, 560, 220, 'solid'),

    // === ACTE 3 : Descente express & pont suspendu final (12000 -> 18200) ===
    plat('ch_a3_1', 11990, 310, 320, 250, 'solid'),
    plat('ch_a3_bounce1', 12210, 296, 76, 18, 'bounce'),
    plat('ch_a3_high1', 12420, 180, 290, 20, 'oneway'),
    plat('ch_a3_high2', 12810, 180, 290, 20, 'oneway'),
    plat('ch_a3_low1', 12440, 415, 720, 145, 'solid'),
    plat('ch_a3_haz1', 12770, 397, 68, 20, 'hazard'),

    plat('ch_a3_2', 13290, 350, 620, 210, 'solid'),
    plat('ch_a3_slide1', 13470, 266, 160, 42, 'solid'),
    plat('ch_a3_boost1', 13720, 340, 120, 14, 'boost'),

    plat('ch_a3_cr1', 14040, 290, 180, 24, 'solid', { moveAxis: 'x', moveAmp: 75, moveSpeed: 2.5, movePhase: 0.8 }),
    plat('ch_a3_cr2', 14380, 250, 180, 24, 'solid', { moveAxis: 'y', moveAmp: 65, moveSpeed: 2.3, movePhase: 2.1 }),
    plat('ch_a3_3', 14690, 330, 740, 230, 'solid'),
    plat('ch_a3_top3', 14880, 195, 360, 18, 'oneway'),
    plat('ch_a3_haz2', 15060, 312, 62, 20, 'hazard'),

    plat('ch_a3_4', 15560, 360, 480, 200, 'solid'),
    plat('ch_a3_bounce2', 15940, 346, 78, 18, 'bounce'),
    plat('ch_a3_cr3', 16150, 250, 190, 24, 'solid', { moveAxis: 'x', moveAmp: 65, moveSpeed: 2.4, movePhase: 1.5 }),
    plat('ch_a3_5', 16490, 320, 620, 240, 'solid'),
    plat('ch_a3_boost2', 16660, 310, 130, 14, 'boost'),
    plat('ch_a3_slide2', 16890, 236, 140, 42, 'solid'),
    plat('ch_pre_fin', 17230, 330, 460, 230, 'solid'),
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
    crate('chc9', 5620, 290),
    crate('chc10', 6430, 175),
    crate('chc11', 7350, 300),
    crate('chc12', 8620, 195),
    crate('chc13', 9350, 115),
    crate('chc14', 10380, 95),
    crate('chc15', 10540, 360),
    crate('chc16', 11560, 290),
    crate('chc17', 12560, 130),
    crate('chc18', 12940, 365),
    crate('chc19', 13640, 295),
    crate('chc20', 14990, 145),
    crate('chc21', 15160, 280),
    crate('chc22', 15780, 310),
    crate('chc23', 16760, 265),
    crate('chc24', 17420, 280),
  ];

  const checkpoints: Checkpoint[] = [
    { x: 160, y: 370 },
    { x: 1260, y: 180 },
    { x: 2320, y: 270 },
    { x: 3340, y: 350 },
    { x: 4720, y: 250 },
    { x: 5460, y: 280 },
    { x: 7040, y: 290 },
    { x: 8200, y: 375 },
    { x: 9080, y: 230 },
    { x: 10300, y: 350 },
    { x: 11360, y: 280 },
    { x: 12500, y: 355 },
    { x: 13350, y: 290 },
    { x: 14750, y: 270 },
    { x: 16550, y: 260 },
    { x: 17300, y: 270 },
  ];

  const finishX = appendMarathonActs('ch', 17810, platforms, crates, checkpoints, 'chantier');

  return {
    id: 'chantier',
    name: 'Chantier',
    subtitle: 'Marathon grues XXL · 5 actes d’échafaudages mobiles & pièges',
    length: finishX,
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
    // === ACTE 1 : Départ turbo & ponts de bagarre (0 -> 5800) ===
    plat('a_start', -120, 410, 660, 150, 'solid'),
    plat('a_back', -140, 20, 40, 540, 'wall'),

    plat('a_boost0', 380, 400, 110, 14, 'boost'),
    plat('a_b1', 640, 380, 540, 180, 'solid'),
    plat('a_b1_top', 760, 250, 280, 18, 'oneway'),
    plat('a_b2', 1290, 350, 460, 210, 'solid'),
    plat('a_slide1', 1460, 266, 140, 42, 'solid'),

    plat('a_b3', 1860, 400, 260, 160, 'solid'),
    plat('a_bounce1', 2020, 386, 80, 18, 'bounce'),
    plat('a_air1', 2220, 260, 240, 22, 'oneway'),
    plat('a_air2', 2560, 220, 240, 22, 'oneway'),
    plat('a_low1', 2240, 425, 580, 135, 'solid'),
    plat('a_haz1', 2500, 407, 64, 20, 'hazard'),

    plat('a_arena', 2940, 350, 740, 210, 'solid'),
    plat('a_arena_top', 3120, 215, 380, 18, 'oneway'),
    plat('a_boost1', 3490, 340, 110, 14, 'boost'),

    plat('a_hop1', 3790, 320, 230, 240, 'solid'),
    plat('a_hop2', 4130, 280, 230, 280, 'solid'),
    plat('a_move1', 4470, 280, 180, 22, 'solid', { moveAxis: 'x', moveAmp: 65, moveSpeed: 2.6, movePhase: 0 }),
    plat('a_b4', 4780, 330, 560, 230, 'solid'),
    plat('a_haz2', 4990, 312, 58, 20, 'hazard'),
    plat('a_boost2', 5140, 320, 120, 14, 'boost'),

    // === ACTE 2 : Marathon bagarre & sauts ressorts (5800 -> 11400) ===
    plat('a_a2_1', 5470, 340, 780, 220, 'solid'),
    plat('a_a2_top1', 5660, 205, 380, 18, 'oneway'),
    plat('a_a2_slide1', 6010, 256, 140, 42, 'solid'),

    plat('a_a2_hop1', 6370, 320, 240, 240, 'solid'),
    plat('a_a2_bounce1', 6520, 306, 76, 18, 'bounce'),
    plat('a_a2_sky1', 6730, 185, 290, 20, 'oneway'),
    plat('a_a2_sky2', 7120, 165, 290, 20, 'oneway'),
    plat('a_a2_low1', 6750, 415, 720, 145, 'solid'),
    plat('a_a2_haz1', 7080, 397, 66, 20, 'hazard'),

    plat('a_a2_2', 7600, 350, 680, 210, 'solid'),
    plat('a_a2_boost1', 7760, 340, 130, 14, 'boost'),
    plat('a_a2_top2', 7820, 215, 320, 18, 'oneway'),

    plat('a_a2_move1', 8410, 300, 180, 22, 'solid', { moveAxis: 'y', moveAmp: 65, moveSpeed: 2.5, movePhase: 0.4 }),
    plat('a_a2_move2', 8720, 260, 180, 22, 'solid', { moveAxis: 'x', moveAmp: 65, moveSpeed: 2.5, movePhase: 1.9 }),
    plat('a_a2_3', 9030, 330, 820, 230, 'solid'),
    plat('a_a2_haz2', 9310, 312, 62, 20, 'hazard'),
    plat('a_a2_top3', 9220, 195, 420, 18, 'oneway'),
    plat('a_a2_boost2', 9640, 320, 130, 14, 'boost'),

    plat('a_a2_wall_base', 9980, 395, 350, 165, 'solid'),
    plat('a_a2_wl', 10190, 140, 28, 195, 'wall'),
    plat('a_a2_wr', 10330, 100, 28, 240, 'wall'),
    plat('a_a2_skydeck', 10360, 150, 560, 20, 'oneway'),
    plat('a_a2_lowdeck', 10410, 410, 600, 150, 'solid'),
    plat('a_a2_bounce2', 10910, 395, 76, 18, 'bounce'),

    // === ACTE 3 : Corridor Turbo & Duel Final (11400 -> 17400) ===
    plat('a_a3_1', 11140, 320, 640, 240, 'solid'),
    plat('a_a3_boost1', 11320, 310, 130, 14, 'boost'),
    plat('a_a3_slide1', 11540, 236, 140, 42, 'solid'),

    plat('a_a3_hop1', 11910, 300, 230, 260, 'solid'),
    plat('a_a3_hop2', 12260, 265, 230, 295, 'solid'),
    plat('a_a3_hop3', 12610, 310, 250, 250, 'solid'),

    plat('a_a3_brawl', 12980, 350, 920, 210, 'solid'),
    plat('a_a3_brawl_top', 13180, 210, 480, 18, 'oneway'),
    plat('a_a3_haz1', 13440, 332, 62, 20, 'hazard'),
    plat('a_a3_boost2', 13700, 340, 130, 14, 'boost'),

    plat('a_a3_move1', 14030, 290, 180, 22, 'solid', { moveAxis: 'x', moveAmp: 70, moveSpeed: 2.7, movePhase: 0.2 }),
    plat('a_a3_move2', 14370, 250, 180, 22, 'solid', { moveAxis: 'y', moveAmp: 68, moveSpeed: 2.4, movePhase: 1.7 }),
    plat('a_a3_2', 14680, 330, 640, 230, 'solid'),
    plat('a_a3_bounce1', 15220, 316, 76, 18, 'bounce'),
    plat('a_a3_sky1', 15430, 190, 340, 20, 'oneway'),
    plat('a_a3_low1', 15450, 405, 680, 155, 'solid'),
    plat('a_a3_haz2', 15770, 387, 64, 20, 'hazard'),

    plat('a_a3_pre', 16260, 330, 620, 230, 'solid'),
    plat('a_a3_boost3', 16440, 320, 140, 14, 'boost'),
    plat('a_a3_slide2', 16660, 246, 130, 42, 'solid'),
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
    crate('ac12', 5840, 155),
    crate('ac13', 5910, 290),
    crate('ac14', 6860, 135),
    crate('ac15', 7250, 365),
    crate('ac16', 7960, 165),
    crate('ac17', 8120, 300),
    crate('ac18', 9420, 145),
    crate('ac19', 9500, 280),
    crate('ac20', 10580, 100),
    crate('ac21', 10680, 360),
    crate('ac22', 11420, 265),
    crate('ac23', 12370, 215),
    crate('ac24', 13360, 160),
    crate('ac25', 13560, 300),
    crate('ac26', 14920, 280),
    crate('ac27', 15590, 140),
    crate('ac28', 15940, 355),
    crate('ac29', 16520, 275),
    crate('ac30', 16820, 280),
  ];

  const checkpoints: Checkpoint[] = [
    { x: 150, y: 350 },
    { x: 1350, y: 290 },
    { x: 2290, y: 365 },
    { x: 3000, y: 290 },
    { x: 4180, y: 220 },
    { x: 4840, y: 270 },
    { x: 5540, y: 280 },
    { x: 6820, y: 355 },
    { x: 7660, y: 290 },
    { x: 9100, y: 270 },
    { x: 10470, y: 350 },
    { x: 11200, y: 260 },
    { x: 13050, y: 290 },
    { x: 14740, y: 270 },
    { x: 15520, y: 345 },
    { x: 16320, y: 270 },
  ];

  const finishX = appendMarathonActs('a', 17000, platforms, crates, checkpoints, 'arene');

  return {
    id: 'arene',
    name: 'Arène Chrono',
    subtitle: 'Ultra marathon bagarre · 5 actes, caisses denses & turbo',
    length: finishX,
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

function createDojoEncre(): TrackDefinition {
  const platforms: Platform[] = [
    // Wide pagoda floor
    plat('dj_floor', 160, 450, 780, 40, 'solid'),
    // Twin corner bounce pads for vertical Shoryuken launches
    plat('dj_b_l', 180, 435, 72, 16, 'bounce'),
    plat('dj_b_r', 848, 435, 72, 16, 'bounce'),
    // Stepped pagoda eaves
    plat('dj_eave_l', 80, 330, 210, 18, 'oneway'),
    plat('dj_eave_r', 810, 330, 210, 18, 'oneway'),
    plat('dj_mid', 385, 310, 330, 18, 'oneway'),
    // Top sanctuary ridge
    plat('dj_ridge', 430, 185, 240, 18, 'oneway'),
    // Wall-jump dojo columns
    plat('dj_pil_l', 35, 165, 24, 195, 'wall'),
    plat('dj_pil_r', 1041, 165, 24, 195, 'wall'),
  ];

  const crates: TrapCrate[] = [
    crate('djc1', 550, 140),
    crate('djc2', 550, 265),
    crate('djc3', 185, 285),
    crate('djc4', 915, 285),
    crate('djc5', 550, 405),
  ];

  return {
    id: 'dojo_encre',
    name: "Dojo d'Encre",
    subtitle: 'Pagode multi-niveaux · Ressorts latéraux & duels aériens',
    isArena: true,
    arenaBounds: { minX: -120, maxX: 1220, minY: 30, maxY: 660 },
    arenaSpawns: [
      { x: 310, y: 400 },
      { x: 790, y: 400 },
      { x: 190, y: 285 },
      { x: 910, y: 285 },
    ],
    length: 1100,
    spawnX: 310,
    spawnY: 400,
    deathY: 660,
    theme: 'studio',
    platforms,
    crates,
    checkpoints: [{ x: 550, y: 390 }],
  };
}

function createUsineRessorts(): TrackDefinition {
  const platforms: Platform[] = [
    // Three split steel decks with 4 bounce springs
    plat('ur_l', 60, 445, 260, 36, 'solid'),
    plat('ur_c', 420, 465, 260, 36, 'solid'),
    plat('ur_r', 780, 445, 260, 36, 'solid'),
    plat('ur_b1', 120, 430, 74, 16, 'bounce'),
    plat('ur_b2', 513, 450, 74, 16, 'bounce'),
    plat('ur_b3', 906, 430, 74, 16, 'bounce'),
    // Central horizontal shuttle crane
    plat('ur_shuttle', 450, 315, 200, 20, 'solid', { moveAxis: 'x', moveAmp: 145, moveSpeed: 1.9, movePhase: 0 }),
    // High catwalks + top bounce
    plat('ur_top_l', 150, 205, 220, 18, 'oneway'),
    plat('ur_top_r', 730, 205, 220, 18, 'oneway'),
    plat('ur_b4', 515, 298, 70, 16, 'bounce'),
    // Side vertical rebound walls
    plat('ur_wl', 15, 160, 26, 250, 'wall'),
    plat('ur_wr', 1059, 160, 26, 250, 'wall'),
  ];

  const crates: TrapCrate[] = [
    crate('urc1', 260, 160),
    crate('urc2', 840, 160),
    crate('urc3', 550, 210),
    crate('urc4', 190, 395),
    crate('urc5', 910, 395),
  ];

  return {
    id: 'usine_ressorts',
    name: 'Usine Ressorts',
    subtitle: 'Chaos aérien · 4 ressorts géants & nacelle mobile',
    isArena: true,
    arenaBounds: { minX: -110, maxX: 1210, minY: 20, maxY: 660 },
    arenaSpawns: [
      { x: 185, y: 395 },
      { x: 915, y: 395 },
      { x: 550, y: 410 },
      { x: 260, y: 165 },
    ],
    length: 1100,
    spawnX: 185,
    spawnY: 395,
    deathY: 660,
    theme: 'blueprint',
    platforms,
    crates,
    checkpoints: [{ x: 550, y: 405 }],
  };
}

function createSommetCroquis(): TrackDefinition {
  const platforms: Platform[] = [
    // Stepped alpine peak silhouette
    plat('sc_peak', 390, 340, 320, 44, 'solid'),
    plat('sc_flank_l', 130, 425, 240, 36, 'solid'),
    plat('sc_flank_r', 730, 425, 240, 36, 'solid'),
    // Twin opposing turbo strips launching toward the summit
    plat('sc_boost_l', 165, 414, 110, 12, 'boost'),
    plat('sc_boost_r', 825, 414, 110, 12, 'boost'),
    // Dual vertical elevators on outer flanks
    plat('sc_lift_l', -15, 290, 125, 18, 'solid', { moveAxis: 'y', moveAmp: 80, moveSpeed: 2.0, movePhase: 0 }),
    plat('sc_lift_r', 990, 290, 125, 18, 'solid', { moveAxis: 'y', moveAmp: 80, moveSpeed: 2.0, movePhase: Math.PI }),
    // Sky cloud platforms
    plat('sc_cloud_l', 235, 210, 185, 18, 'oneway'),
    plat('sc_cloud_r', 680, 210, 185, 18, 'oneway'),
    plat('sc_crown', 475, 145, 150, 18, 'oneway'),
  ];

  const crates: TrapCrate[] = [
    crate('scc1', 550, 100),
    crate('scc2', 550, 295),
    crate('scc3', 325, 165),
    crate('scc4', 775, 165),
    crate('scc5', 250, 380),
    crate('scc6', 850, 380),
  ];

  return {
    id: 'sommet_croquis',
    name: 'Sommet Croquis',
    subtitle: 'Pic vertigineux · Ascenseurs latéraux & tremplins turbo',
    isArena: true,
    arenaBounds: { minX: -140, maxX: 1240, minY: 20, maxY: 650 },
    arenaSpawns: [
      { x: 320, y: 380 },
      { x: 780, y: 380 },
      { x: 460, y: 295 },
      { x: 640, y: 295 },
    ],
    length: 1100,
    spawnX: 320,
    spawnY: 380,
    deathY: 650,
    theme: 'notebook',
    platforms,
    crates,
    checkpoints: [{ x: 550, y: 290 }],
  };
}

export const VECTOR_TRACK_ID: TrackId = 'vector_rooftops';

export const VECTOR_LIST: Array<{ id: TrackId; name: string; subtitle: string }> = [
  { id: 'vector_rooftops', name: 'Toits Nocturnes', subtitle: 'Vector · Sauts-de-loup, glissades & poursuite' },
  { id: 'vector_metro', name: 'Métro Souterrain', subtitle: 'Vector · Tunnels bas, glissades rapides & ressorts' },
  { id: 'vector_skyline', name: 'Gratte-Ciel Express', subtitle: 'Vector · Haute voltige, grues & doubles grappins' },
];

export const TRACK_LIST: Array<{ id: TrackId; name: string; subtitle: string }> = [
  { id: 'cahier', name: 'Cahier Flash', subtitle: 'Marathon technique · Précision, murs & raccourcis' },
  { id: 'chantier', name: 'Chantier', subtitle: 'Marathon technique · Grues mobiles & passerelles' },
  { id: 'arene', name: 'Arène Chrono', subtitle: 'Marathon technique · Combats & sauts serrés' },
];

export const ARENA_LIST: Array<{ id: TrackId; name: string; subtitle: string }> = [
  { id: 'arene_cahier', name: 'Arène Cahier', subtitle: 'Bagarre Stick Fight · Plateformes & éjections' },
  { id: 'tour_echafaud', name: 'Tour Échafaud', subtitle: 'Grue mobile · Pièges en hauteur & fosse centrale' },
  { id: 'pont_suspendu', name: 'Pont Suspendu', subtitle: 'Duel serré · Plateformes mobiles & caisses rapides' },
  { id: 'dojo_encre', name: "Dojo d'Encre", subtitle: 'Pagode multi-niveaux · Ressorts latéraux & duels aériens' },
  { id: 'usine_ressorts', name: 'Usine Ressorts', subtitle: 'Chaos aérien · 4 ressorts géants & nacelle mobile' },
  { id: 'sommet_croquis', name: 'Sommet Croquis', subtitle: 'Pic vertigineux · Ascenseurs latéraux & tremplins turbo' },
];

function enrichRaceWorld(track: TrackDefinition): TrackDefinition {
  const platforms = [...track.platforms];
  const crates = [...track.crates];
  const jetpacks: NonNullable<TrackDefinition['jetpacks']> = [];
  const grapplePoints: NonNullable<TrackDefinition['grapplePoints']> = [];
  const ziplines: NonNullable<TrackDefinition['ziplines']> = [];
  const cannons: NonNullable<TrackDefinition['cannons']> = [];
  const props: NonNullable<TrackDefinition['props']> = [];

  let pSeq = 1;
  let cSeq = 1;
  let jSeq = 1;
  let gSeq = 1;

  // 1. Decorate the starting zone clearly WITHOUT giving away a free Jetpack/Cannon/Zipline skip
  props.push(
    { kind: 'arch', x: track.spawnX + 18, y: track.spawnY + 60, label: 'DÉPART' },
    { kind: 'sign_right', x: track.spawnX + 130, y: track.spawnY + 60, label: 'GO!' },
    { kind: 'tree', x: track.spawnX - 60, y: track.spawnY + 60, scale: 1.05 },
    { kind: 'banner', x: track.spawnX + 260, y: track.spawnY + 60, color: '#E11D48' },
  );

  // 2. Spaced-out multi-route Underground Tunnels, Technical Sky Gauntlets & Precision Sections
  const totalLen = track.length;
  let sector = 0;
  for (let x = 1400; x < totalLen - 1600; x += 3400) {
    sector++;
    const tunnelW = 1480;
    const tunnelY = 650;

    // Underground tunnel alternate route (requires choosing the drop-through hatch)
    props.push({ kind: 'tunnel_bg', x, y: tunnelY - 145, w: tunnelW, h: 170 });
    platforms.push(plat(`${track.id}_tun_${pSeq++}`, x - 40, tunnelY, 560, 44, 'solid'));
    // Gap inside tunnel with a narrow stepping stone & destructible bridge
    platforms.push(plat(`${track.id}_tun_br_${pSeq++}`, x + 560, tunnelY + 6, 170, 22, 'destructible', { hp: 2, maxHp: 2 }));
    platforms.push(plat(`${track.id}_tun_step_${pSeq++}`, x + 790, tunnelY - 22, 120, 22, 'solid'));
    platforms.push(plat(`${track.id}_tun_end_${pSeq++}`, x + 970, tunnelY, 550, 44, 'solid'));

    // Single tactical boost strip & exit spring (not double-boost spam)
    platforms.push(plat(`${track.id}_tun_b_${pSeq++}`, x + 210, tunnelY - 12, 115, 14, 'boost'));
    platforms.push(plat(`${track.id}_tun_ex_${pSeq++}`, x + tunnelW - 110, tunnelY - 16, 92, 18, 'bounce'));
    platforms.push(plat(`${track.id}_tun_ex2_${pSeq++}`, x + tunnelW + 25, tunnelY - 205, 180, 18, 'oneway'));

    // Sparse crates: only every other sector
    if (sector % 2 === 1) {
      crates.push(crate(`${track.id}_tunc_${cSeq++}`, x + 360, tunnelY - 46));
    }

    props.push(
      { kind: 'pipe_in', x: x + 65, y: 418 },
      { kind: 'pipe_out', x: x + tunnelW - 70, y: tunnelY },
      { kind: 'lamp', x: x + 280, y: tunnelY - 138 },
      { kind: 'lamp', x: x + 760, y: tunnelY - 138 },
      { kind: 'lamp', x: x + 1220, y: tunnelY - 138 },
      { kind: 'gear', x: x + 460, y: tunnelY - 68, scale: 0.9 },
      { kind: 'gear', x: x + 1080, y: tunnelY - 72, scale: 1.08 },
      { kind: 'sign_up', x: x + tunnelW - 155, y: tunnelY - 2, label: 'SORTIE' },
    );

    // Surface hatch leading down into the tunnel
    platforms.push(plat(`${track.id}_tun_hatch_${pSeq++}`, x - 10, 420, 175, 18, 'oneway'));

    // Technical Sky Island Expressway: narrower stepping stones, destructible plank & a grapple gap
    const skyY = sector % 2 === 0 ? -50 : 20;
    const skyX = x + 200;
    platforms.push(plat(`${track.id}_sky_${pSeq++}`, skyX, skyY, 210, 20, 'oneway'));
    platforms.push(plat(`${track.id}_sky_d_${pSeq++}`, skyX + 295, skyY - 28, 155, 22, 'destructible', { hp: 2, maxHp: 2 }));
    platforms.push(plat(`${track.id}_sky2_${pSeq++}`, skyX + 540, skyY - 58, 190, 20, 'oneway'));
    platforms.push(
      plat(`${track.id}_sky_mov_${pSeq++}`, skyX + 820, skyY - 20, 130, 18, 'oneway', {
        moveAxis: 'y',
        moveAmp: 58,
        moveSpeed: 1.7,
        movePhase: sector * 0.9,
      }),
    );
    platforms.push(plat(`${track.id}_sky3_${pSeq++}`, skyX + 1045, skyY + 12, 230, 20, 'oneway'));

    if (sector % 2 === 0) {
      crates.push(crate(`${track.id}_skyc_${cSeq++}`, skyX + 610, skyY - 104));
    }

    props.push(
      { kind: 'sign_up', x: x + 120, y: skyY + 210, label: 'HAUT' },
      { kind: 'banner', x: skyX + 28, y: skyY, color: '#2563EB' },
      { kind: 'banner', x: skyX + 1230, y: skyY + 12, color: '#F59E0B' },
      { kind: 'lantern', x: skyX + 540, y: skyY - 28 },
      { kind: 'lantern', x: skyX + 1045, y: skyY + 34 },
    );

    // Tactical grapple rings (spaced so swinging preserves momentum instead of trivializing jumps)
    grapplePoints.push(
      { id: `${track.id}_gp_${gSeq++}`, x: x + 90, y: 120, radius: 18 },
      { id: `${track.id}_gp_${gSeq++}`, x: skyX + 495, y: skyY - 115, radius: 18 },
      { id: `${track.id}_gp_${gSeq++}`, x: x + tunnelW - 40, y: 245, radius: 18 },
    );

    // Technical surface precision gauntlet placed BETWEEN tunnels (every ~3400px)
    const gx = x + 1780;
    if (gx < totalLen - 1700) {
      // Narrow stepping stones over high-risk route + vertical wall-jump chimney
      platforms.push(
        plat(`${track.id}_prec_1_${pSeq++}`, gx, 250, 92, 18, 'oneway'),
        plat(`${track.id}_prec_2_${pSeq++}`, gx + 150, 210, 88, 18, 'oneway'),
        plat(`${track.id}_prec_3_${pSeq++}`, gx + 305, 175, 92, 22, 'destructible', { hp: 2, maxHp: 2 }),
        plat(`${track.id}_prec_4_${pSeq++}`, gx + 470, 145, 110, 18, 'oneway'),
        // Vertical wall-jump chimney leading to a tight upper shortcut
        plat(`${track.id}_chim_l_${pSeq++}`, gx + 700, 110, 26, 210, 'solid'),
        plat(`${track.id}_chim_r_${pSeq++}`, gx + 825, 80, 26, 240, 'solid'),
        plat(`${track.id}_chim_top_${pSeq++}`, gx + 825, 80, 210, 18, 'oneway'),
        // Moving vertical hazard beam between stones
        plat(`${track.id}_haz_m_${pSeq++}`, gx + 1090, 210, 115, 22, 'hazard', {
          moveAxis: 'y',
          moveAmp: 62,
          moveSpeed: 1.9,
          movePhase: sector * 1.1,
        }),
      );
      props.push(
        { kind: 'sign_up', x: gx + 765, y: 315, label: 'MURS' },
        { kind: 'crane', x: gx + 470, y: 145, scale: 0.9 },
        { kind: 'gear', x: gx + 960, y: 155, scale: 0.85 },
      );
    }
  }

  // 3. Tactical Jetpacks spaced roughly every 7500px (NO free start jetpack, capped 1.3s fuel!)
  for (let jx = 4600; jx < totalLen - 3200; jx += 7500) {
    jetpacks.push({
      id: `${track.id}_jp_${jSeq++}`,
      x: jx,
      y: 195,
      fuel: 1.3,
      respawnTimer: 0,
    });
  }
  // Ensure even shorter tracks still have 2 high-altitude tactical jetpacks
  if (jetpacks.length < 2) {
    jetpacks.push(
      { id: `${track.id}_jp_${jSeq++}`, x: Math.round(totalLen * 0.32), y: 175, fuel: 1.3, respawnTimer: 0 },
      { id: `${track.id}_jp_${jSeq++}`, x: Math.round(totalLen * 0.68), y: 175, fuel: 1.3, respawnTimer: 0 },
    );
  }

  // 4. Populate scenic surface props on solid platforms so every stretch feels rich & handcrafted
  for (let i = 0; i < track.platforms.length; i++) {
    const p = track.platforms[i];
    if (p.kind !== 'solid' || p.moveAxis || p.w < 200) continue;

    if (track.theme === 'notebook') {
      if (i % 2 === 0) props.push({ kind: 'tree', x: p.x + 56, y: p.y, scale: 0.9 + (i % 3) * 0.14 });
      if (i % 3 === 1) props.push({ kind: 'banner', x: p.x + p.w - 48, y: p.y, color: i % 2 === 0 ? '#E11D48' : '#2563EB' });
      if (i % 4 === 2) props.push({ kind: 'crate_stack', x: p.x + p.w * 0.72, y: p.y });
      if (i % 3 === 0) props.push({ kind: 'sign_right', x: p.x + p.w - 92, y: p.y, label: '>>' });
    } else if (track.theme === 'blueprint') {
      if (i % 2 === 0) props.push({ kind: 'crane', x: p.x + 68, y: p.y, scale: 1.0 });
      if (i % 3 === 1) props.push({ kind: 'gear', x: p.x + p.w * 0.5, y: p.y + 42, scale: 0.95 });
      if (i % 2 === 1) props.push({ kind: 'crate_stack', x: p.x + p.w - 64, y: p.y });
      if (i % 4 === 0) props.push({ kind: 'lamp', x: p.x + 120, y: p.y - 80 });
    } else {
      if (i % 2 === 0) props.push({ kind: 'lantern', x: p.x + 60, y: p.y - 68 });
      if (i % 3 === 0) props.push({ kind: 'banner', x: p.x + p.w - 50, y: p.y, color: '#E11D48' });
      if (i % 3 === 2) props.push({ kind: 'arch', x: p.x + p.w * 0.5, y: p.y, label: '' });
      if (i % 4 === 1) props.push({ kind: 'tree', x: p.x + p.w - 80, y: p.y, scale: 0.95 });
    }
  }

  // Final stretch celebration props
  props.push(
    { kind: 'arch', x: totalLen, y: 340, label: 'ARRIVÉE' },
    { kind: 'banner', x: totalLen - 120, y: 340, color: '#16A34A' },
    { kind: 'banner', x: totalLen + 140, y: 340, color: '#F59E0B' },
  );

  // Subtle upper optional skill line near start (no free Jetpack/Cannon skip!)
  platforms.push(
    plat(`${track.id}_start_step1`, track.spawnX + 430, 215, 130, 18, 'oneway'),
    plat(`${track.id}_start_dest`, track.spawnX + 690, 195, 155, 22, 'destructible', { hp: 2, maxHp: 2 }),
  );
  grapplePoints.unshift({
    id: `${track.id}_gp_start`,
    x: track.spawnX + 605,
    y: 135,
    radius: 18,
  });

  // 5. Spaced-out Ziplines, Human Cannons, and Destructible Bridges (no start-zone spam!)
  for (let x = 2850; x < totalLen - 2200; x += 4800) {
    ziplines.push({
      id: `${track.id}_zip_${x}`,
      x1: x,
      y1: 120,
      x2: x + 620,
      y2: 220,
    });
    cannons.push({
      id: `${track.id}_can_${x}`,
      x: x + 1650,
      y: 325,
      angle: -0.78,
      power: 980,
      cooldown: 0,
    });
    platforms.push(
      plat(`${track.id}_dest_${x}`, x + 2250, 215, 175, 22, 'destructible', { hp: 2, maxHp: 2 }),
    );
  }

  return {
    ...track,
    deathY: 960,
    minY: -260,
    platforms,
    crates,
    jetpacks,
    grapplePoints,
    ziplines,
    cannons,
    props,
  };
}

function enrichArenaWorld(track: TrackDefinition): TrackDefinition {
  const b = track.arenaBounds ?? { minX: -120, maxX: 1220, minY: 40, maxY: 660 };
  const midX = (b.minX + b.maxX) * 0.5;
  const platforms = [...track.platforms];

  // Add 2 destructible mid-air timber bridges that shatter under heavy attacks & TNT
  platforms.push(
    plat(`${track.id}_adest_l`, midX - 280, 255, 165, 20, 'destructible', { hp: 2, maxHp: 2 }),
    plat(`${track.id}_adest_r`, midX + 115, 255, 165, 20, 'destructible', { hp: 2, maxHp: 2 }),
  );

  // Balanced tactical jetpack placed high up (1.3s fuel) so fighters must earn it
  const jetpacks: NonNullable<TrackDefinition['jetpacks']> = [
    { id: `${track.id}_ajp_1`, x: midX, y: 88, fuel: 1.3, respawnTimer: 0 },
  ];
  const grapplePoints: NonNullable<TrackDefinition['grapplePoints']> = [
    { id: `${track.id}_agp_l`, x: b.minX + 230, y: 165, radius: 18 },
    { id: `${track.id}_agp_r`, x: b.maxX - 230, y: 165, radius: 18 },
    { id: `${track.id}_agp_c`, x: midX, y: 78, radius: 18 },
  ];
  const ziplines: NonNullable<TrackDefinition['ziplines']> = [
    {
      id: `${track.id}_azip_1`,
      x1: b.minX + 250,
      y1: 122,
      x2: b.maxX - 250,
      y2: 158,
    },
  ];
  const cannons: NonNullable<TrackDefinition['cannons']> = [
    {
      id: `${track.id}_acan_l`,
      x: b.minX + 165,
      y: 425,
      angle: -0.92,
      power: 920,
      cooldown: 0,
    },
    {
      id: `${track.id}_acan_r`,
      x: b.maxX - 165,
      y: 425,
      angle: -Math.PI + 0.92,
      power: 920,
      cooldown: 0,
    },
  ];

  const props: NonNullable<TrackDefinition['props']> = [
    { kind: 'banner', x: b.minX + 190, y: 440, color: '#E11D48' },
    { kind: 'banner', x: b.maxX - 190, y: 440, color: '#2563EB' },
    { kind: 'lantern', x: midX - 240, y: 180 },
    { kind: 'lantern', x: midX + 240, y: 180 },
    { kind: 'gear', x: midX, y: 260, scale: 1.25 },
  ];
  if (track.theme === 'notebook') {
    props.push(
      { kind: 'tree', x: b.minX + 260, y: 440, scale: 1.0 },
      { kind: 'tree', x: b.maxX - 260, y: 440, scale: 0.95 },
    );
  } else if (track.theme === 'blueprint') {
    props.push(
      { kind: 'crane', x: b.minX + 210, y: 455, scale: 1.15 },
      { kind: 'crane', x: b.maxX - 210, y: 455, scale: 1.15 },
    );
  } else {
    props.push(
      { kind: 'arch', x: midX, y: 450, label: '' },
    );
  }

  return {
    ...track,
    platforms,
    jetpacks,
    grapplePoints,
    ziplines,
    cannons,
    props,
    minY: -220,
    deathY: 740,
  };
}

export function createVectorRooftops(): TrackDefinition {
  const platforms: Platform[] = [];
  const props: NonNullable<TrackDefinition['props']> = [];
  const grapplePoints: NonNullable<TrackDefinition['grapplePoints']> = [];
  const ziplines: NonNullable<TrackDefinition['ziplines']> = [];
  const checkpoints: Array<{ x: number; y: number }> = [];
  let seq = 1;

  // Opening long rooftop runway so player immediately experiences vaults & slides
  platforms.push(
    plat(`vec_roof_${seq++}`, -180, 420, 1280, 320, 'solid'),
    plat(`vec_vb_${seq++}`, 460, 384, 52, 36, 'vault_box'),
    plat(`vec_ob_${seq++}`, 730, 352, 180, 34, 'overhead_beam'),
  );
  props.push(
    { kind: 'arch', x: 80, y: 420, label: 'FUITE' },
    { kind: 'sign_right', x: 240, y: 420, label: 'VAULT' },
    { kind: 'sign_right', x: 645, y: 420, label: 'GLISSE' },
    { kind: 'banner', x: 1020, y: 420, color: '#E11D48' },
    { kind: 'crane', x: 340, y: 420, scale: 1.05 },
  );
  checkpoints.push({ x: 80, y: 360 });

  // Rhythmic rooftop sequence spanning ~14000px
  const sections = [
    { x: 1210, y: 380, w: 980, vault: [260, 620], beam: [420], gapZip: false },
    { x: 2330, y: 430, w: 1040, vault: [300, 740], beam: [500], gapZip: true },
    { x: 3550, y: 350, w: 880, vault: [230], beam: [480], gapZip: false },
    { x: 4580, y: 390, w: 1120, vault: [260, 560, 860], beam: [380, 710], gapZip: false },
    { x: 5860, y: 440, w: 980, vault: [280, 660], beam: [450], gapZip: true },
    { x: 7020, y: 360, w: 1080, vault: [240, 640], beam: [430, 810], gapZip: false },
    { x: 8260, y: 420, w: 940, vault: [300, 620], beam: [455], gapZip: false },
    { x: 9380, y: 340, w: 1060, vault: [220, 560], beam: [370, 760], gapZip: true },
    { x: 10600, y: 400, w: 1100, vault: [280, 680], beam: [470, 840], gapZip: false },
    { x: 11880, y: 370, w: 1060, vault: [260, 590], beam: [410, 760], gapZip: false },
    { x: 13100, y: 380, w: 1200, vault: [250, 580], beam: [420], gapZip: false },
  ];

  sections.forEach((sec, idx) => {
    platforms.push(plat(`vec_roof_${seq++}`, sec.x, sec.y, sec.w, 340, 'solid'));
    if (idx % 2 === 1) {
      checkpoints.push({ x: sec.x + 80, y: sec.y - 60 });
    }
    sec.vault.forEach((ox) => {
      platforms.push(plat(`vec_vb_${seq++}`, sec.x + ox, sec.y - 36, 52, 36, 'vault_box'));
    });
    sec.beam.forEach((ox) => {
      platforms.push(plat(`vec_ob_${seq++}`, sec.x + ox, sec.y - 68, 175, 34, 'overhead_beam'));
    });

    // Dramatic wall-run tower between select rooftops
    if (idx === 2 || idx === 6 || idx === 9) {
      const wx = sec.x + sec.w - 130;
      platforms.push(plat(`vec_tower_${seq++}`, wx, sec.y - 185, 30, 185, 'solid'));
      props.push({ kind: 'sign_up', x: wx - 42, y: sec.y, label: 'MUR' });
      platforms.push(plat(`vec_upper_${seq++}`, wx + 30, sec.y - 185, 220, 18, 'oneway'));
      grapplePoints.push({ id: `vec_gp_${idx}`, x: wx + 330, y: sec.y - 245, radius: 18 });
    }

    // Zipline spanning wide descent gaps
    if (sec.gapZip && idx + 1 < sections.length) {
      const next = sections[idx + 1];
      ziplines.push({
        id: `vec_zip_${idx}`,
        x1: sec.x + sec.w - 60,
        y1: sec.y - 125,
        x2: next.x + 120,
        y2: next.y - 95,
      });
    }

    // Scenic skyline architecture props
    props.push(
      { kind: idx % 2 === 0 ? 'crane' : 'lamp', x: sec.x + 110, y: sec.y - (idx % 2 === 0 ? 0 : 75), scale: 1.0 },
      { kind: 'banner', x: sec.x + sec.w - 70, y: sec.y, color: idx % 2 === 0 ? '#E11D48' : '#2563EB' },
    );
    if (idx % 3 === 0) {
      props.push({ kind: 'lantern', x: sec.x + sec.w * 0.5, y: sec.y - 128 });
    }
    if (idx % 4 === 1) {
      props.push({ kind: 'gear', x: sec.x + sec.w * 0.35, y: sec.y + 46, scale: 1.1 });
    }
    // High optional glass bridge ledge
    if (idx % 2 === 0 && idx < sections.length - 1) {
      platforms.push(plat(`vec_cat_${seq++}`, sec.x + 310, sec.y - 150, 220, 16, 'oneway'));
    }
  });

  const finishX = 14000;
  props.push(
    { kind: 'arch', x: finishX, y: 380, label: 'ÉVASION' },
    { kind: 'banner', x: finishX - 110, y: 380, color: '#16A34A' },
    { kind: 'banner', x: finishX + 120, y: 380, color: '#F59E0B' },
  );

  return {
    id: 'vector_rooftops',
    name: 'Toits Nocturnes',
    subtitle: 'Mode Vector · Sauts-de-loup, glissades & poursuite',
    theme: 'studio',
    isVector: true,
    length: finishX,
    spawnX: 120,
    spawnY: 360,
    deathY: 900,
    minY: -220,
    platforms,
    crates: [],
    checkpoints,
    jetpacks: [],
    grapplePoints,
    ziplines,
    cannons: [],
    props,
  };
}

export function createVectorMetro(): TrackDefinition {
  const platforms: Platform[] = [];
  const props: NonNullable<TrackDefinition['props']> = [];
  const grapplePoints: NonNullable<TrackDefinition['grapplePoints']> = [];
  const ziplines: NonNullable<TrackDefinition['ziplines']> = [];
  const checkpoints: Array<{ x: number; y: number }> = [];
  let seq = 1;

  // Metro concourse opening with double slide chain & vault box
  platforms.push(
    plat(`vm_floor_${seq++}`, -180, 440, 1340, 260, 'solid'),
    plat(`vm_ceil_${seq++}`, -120, 140, 1280, 34, 'solid'),
    plat(`vm_ob_${seq++}`, 380, 372, 195, 34, 'overhead_beam'),
    plat(`vm_vb_${seq++}`, 720, 404, 52, 36, 'vault_box'),
    plat(`vm_ob_${seq++}`, 880, 372, 165, 34, 'overhead_beam'),
  );
  props.push(
    { kind: 'arch', x: 80, y: 440, label: 'MÉTRO' },
    { kind: 'sign_right', x: 260, y: 440, label: 'GLISSE' },
    { kind: 'sign_right', x: 640, y: 440, label: 'VAULT' },
    { kind: 'tunnel_bg', x: 60, y: 180, w: 1120, h: 250 },
    { kind: 'lamp', x: 460, y: 205 },
    { kind: 'lamp', x: 960, y: 205 },
  );
  checkpoints.push({ x: 80, y: 380 });

  const sections = [
    { x: 1290, y: 420, w: 960, bounceAt: 780, vaults: [230, 520], beams: [350], upper: true },
    { x: 2410, y: 340, w: 1020, bounceAt: 0, vaults: [280, 640], beams: [430, 780], upper: false },
    { x: 3580, y: 440, w: 1120, bounceAt: 920, vaults: [220, 560], beams: [370, 700], upper: true },
    { x: 4860, y: 360, w: 980, bounceAt: 0, vaults: [260, 610], beams: [420], upper: false },
    { x: 6000, y: 430, w: 1140, bounceAt: 940, vaults: [250, 580, 810], beams: [390, 690], upper: true },
    { x: 7300, y: 350, w: 1080, bounceAt: 0, vaults: [270, 640], beams: [430, 780], upper: false },
    { x: 8540, y: 420, w: 1060, bounceAt: 860, vaults: [230, 550], beams: [370, 690], upper: true },
    { x: 9760, y: 370, w: 1220, bounceAt: 0, vaults: [260, 620], beams: [420, 770], upper: false },
  ];

  sections.forEach((sec, idx) => {
    platforms.push(plat(`vm_floor_${seq++}`, sec.x, sec.y, sec.w, 280, 'solid'));
    props.push(
      { kind: 'tunnel_bg', x: sec.x + 40, y: sec.y - 230, w: sec.w - 80, h: 220 },
      { kind: 'lamp', x: sec.x + sec.w * 0.3, y: sec.y - 190 },
      { kind: 'lamp', x: sec.x + sec.w * 0.72, y: sec.y - 190 },
      { kind: 'gear', x: sec.x + sec.w * 0.5, y: sec.y - 120, scale: 1.05 },
    );
    if (idx % 2 === 0) checkpoints.push({ x: sec.x + 90, y: sec.y - 60 });

    sec.vaults.forEach((ox) => {
      platforms.push(plat(`vm_vb_${seq++}`, sec.x + ox, sec.y - 36, 52, 36, 'vault_box'));
    });
    sec.beams.forEach((ox) => {
      platforms.push(plat(`vm_ob_${seq++}`, sec.x + ox, sec.y - 68, 170, 34, 'overhead_beam'));
    });
    if (sec.bounceAt > 0) {
      platforms.push(plat(`vm_bn_${seq++}`, sec.x + sec.bounceAt, sec.y - 16, 84, 16, 'bounce'));
    }
    if (sec.upper) {
      platforms.push(plat(`vm_up_${seq++}`, sec.x + 300, sec.y - 165, 340, 18, 'oneway'));
      grapplePoints.push({ id: `vm_gp_${idx}`, x: sec.x + sec.w + 75, y: sec.y - 180, radius: 18 });
    }
    if (idx === 1 || idx === 5) {
      const next = sections[idx + 1];
      if (next) {
        ziplines.push({
          id: `vm_zip_${idx}`,
          x1: sec.x + sec.w - 70,
          y1: sec.y - 120,
          x2: next.x + 120,
          y2: next.y - 95,
        });
      }
    }
  });

  const finishX = 10720;
  props.push(
    { kind: 'arch', x: finishX, y: 370, label: 'SURFACE' },
    { kind: 'banner', x: finishX - 100, y: 370, color: '#0EA5E9' },
    { kind: 'banner', x: finishX + 100, y: 370, color: '#16A34A' },
  );

  return {
    id: 'vector_metro',
    name: 'Métro Souterrain',
    subtitle: 'Mode Vector · Glissades en chaîne, tunnels & ressorts',
    theme: 'blueprint',
    isVector: true,
    length: finishX,
    spawnX: 120,
    spawnY: 380,
    deathY: 920,
    minY: -220,
    platforms,
    crates: [],
    checkpoints,
    jetpacks: [],
    grapplePoints,
    ziplines,
    cannons: [],
    props,
  };
}

export function createVectorSkyline(): TrackDefinition {
  const platforms: Platform[] = [];
  const props: NonNullable<TrackDefinition['props']> = [];
  const grapplePoints: NonNullable<TrackDefinition['grapplePoints']> = [];
  const ziplines: NonNullable<TrackDefinition['ziplines']> = [];
  const checkpoints: Array<{ x: number; y: number }> = [];
  let seq = 1;

  // High-altitude penthouse launchpad
  platforms.push(
    plat(`vs_roof_${seq++}`, -180, 400, 1180, 340, 'solid'),
    plat(`vs_vb_${seq++}`, 420, 364, 52, 36, 'vault_box'),
    plat(`vs_ob_${seq++}`, 650, 332, 165, 34, 'overhead_beam'),
  );
  props.push(
    { kind: 'arch', x: 80, y: 400, label: 'SKYLINE' },
    { kind: 'crane', x: 320, y: 400, scale: 1.2 },
    { kind: 'banner', x: 920, y: 400, color: '#06B6D4' },
  );
  checkpoints.push({ x: 80, y: 340 });

  const towers = [
    { x: 1180, y: 330, w: 820, destGap: true, zip: false },
    { x: 2240, y: 280, w: 940, destGap: false, zip: true },
    { x: 3420, y: 390, w: 900, destGap: true, zip: false },
    { x: 4580, y: 310, w: 980, destGap: false, zip: true },
    { x: 5820, y: 410, w: 880, destGap: true, zip: false },
    { x: 6960, y: 300, w: 960, destGap: false, zip: true },
    { x: 8180, y: 380, w: 940, destGap: true, zip: false },
    { x: 9380, y: 290, w: 1020, destGap: false, zip: false },
    { x: 10640, y: 340, w: 1220, destGap: false, zip: false },
  ];

  towers.forEach((tw, idx) => {
    platforms.push(plat(`vs_roof_${seq++}`, tw.x, tw.y, tw.w, 380, 'solid'));
    if (idx % 2 === 1) checkpoints.push({ x: tw.x + 80, y: tw.y - 60 });

    platforms.push(
      plat(`vs_vb_${seq++}`, tw.x + 210, tw.y - 36, 52, 36, 'vault_box'),
      plat(`vs_ob_${seq++}`, tw.x + 410, tw.y - 68, 175, 34, 'overhead_beam'),
    );
    if (tw.w >= 920) {
      platforms.push(plat(`vs_vb2_${seq++}`, tw.x + 690, tw.y - 36, 52, 36, 'vault_box'));
    }

    // Destructible glass catwalk or grapple swing across skyscraper gap
    if (tw.destGap) {
      platforms.push(
        plat(`vs_glass_${seq++}`, tw.x + tw.w + 45, tw.y - 25, 165, 20, 'destructible', { hp: 2, maxHp: 2 }),
      );
      grapplePoints.push({ id: `vs_gp_${idx}`, x: tw.x + tw.w + 130, y: tw.y - 165, radius: 18 });
    }
    if (tw.zip && idx + 1 < towers.length) {
      const next = towers[idx + 1];
      ziplines.push({
        id: `vs_zip_${idx}`,
        x1: tw.x + tw.w - 40,
        y1: tw.y - 125,
        x2: next.x + 110,
        y2: next.y - 95,
      });
    }

    // Upper aerial parkour crane bar
    if (idx % 2 === 0 && idx < towers.length - 1) {
      platforms.push(
        plat(`vs_crane_p_${seq++}`, tw.x + 280, tw.y - 160, 210, 18, 'oneway', {
          moveAxis: 'x',
          moveAmp: 65,
          moveSpeed: 1.4,
          movePhase: idx * 0.8,
        }),
      );
    }

    props.push(
      { kind: 'crane', x: tw.x + 120, y: tw.y, scale: 1.1 },
      { kind: 'banner', x: tw.x + tw.w - 60, y: tw.y, color: idx % 2 === 0 ? '#06B6D4' : '#E11D48' },
      { kind: 'lantern', x: tw.x + tw.w * 0.52, y: tw.y - 135 },
    );
  });

  const finishX = 11620;
  props.push(
    { kind: 'arch', x: finishX, y: 340, label: 'SOMMET' },
    { kind: 'banner', x: finishX - 110, y: 340, color: '#16A34A' },
    { kind: 'banner', x: finishX + 110, y: 340, color: '#F59E0B' },
  );

  return {
    id: 'vector_skyline',
    name: 'Gratte-Ciel Express',
    subtitle: 'Mode Vector · Haute voltige, passerelles mobiles & grappins',
    theme: 'studio',
    isVector: true,
    length: finishX,
    spawnX: 120,
    spawnY: 340,
    deathY: 940,
    minY: -260,
    platforms,
    crates: [],
    checkpoints,
    jetpacks: [],
    grapplePoints,
    ziplines,
    cannons: [],
    props,
  };
}

export function createTrainingDojo(): TrackDefinition {
  const platforms: Platform[] = [
    // Wide safe main yard
    plat('trn_floor_main', -60, 440, 1520, 160, 'solid'),
    // Elevated dojo decks
    plat('trn_deck_l', 90, 305, 240, 18, 'oneway'),
    plat('trn_deck_r', 1020, 295, 260, 18, 'oneway'),
    plat('trn_deck_high', 520, 180, 320, 18, 'oneway'),
    // Destructible timber bridge to practice breaking
    plat('trn_dest_1', 420, 305, 210, 22, 'destructible', { hp: 2, maxHp: 2 }),
    plat('trn_dest_2', 740, 305, 210, 22, 'destructible', { hp: 2, maxHp: 2 }),
    // Bounce pad & boost strip
    plat('trn_bounce', 155, 424, 86, 18, 'bounce'),
    plat('trn_boost', 610, 428, 150, 14, 'boost'),
    // Walls for wall-jump practice
    plat('trn_wall_l', -60, 120, 38, 320, 'solid'),
    plat('trn_wall_r', 1422, 120, 38, 320, 'solid'),
  ];

  return {
    id: 'dojo_training',
    name: 'Dojo d\'Entraînement',
    subtitle: 'Teste tes combos, le grappin pendulaire, la tyrolienne et les canons',
    theme: 'studio',
    isArena: true,
    isTraining: true,
    length: 1460,
    spawnX: 240,
    spawnY: 380,
    arenaBounds: { minX: -60, maxX: 1460, minY: -120, maxY: 640 },
    arenaSpawns: [
      { x: 240, y: 380 },
      { x: 960, y: 380 },
    ],
    deathY: 760,
    minY: -220,
    platforms,
    crates: [
      crate('trn_c1', 350, 405),
      crate('trn_c2', 1120, 260),
    ],
    checkpoints: [{ x: 240, y: 380 }],
    jetpacks: [
      { id: 'trn_jp', x: 680, y: 140, fuel: 1.8, respawnTimer: 0 },
    ],
    grapplePoints: [
      { id: 'trn_gp_1', x: 470, y: 120, radius: 20 },
      { id: 'trn_gp_2', x: 890, y: 120, radius: 20 },
    ],
    ziplines: [
      { id: 'trn_zip_1', x1: 180, y1: 160, x2: 1200, y2: 230 },
    ],
    cannons: [
      { id: 'trn_can_1', x: 1290, y: 424, angle: -2.28, power: 980, cooldown: 0 },
    ],
    props: [
      { kind: 'arch', x: 680, y: 440, label: 'DOJO' },
      { kind: 'banner', x: 110, y: 440, color: '#E11D48' },
      { kind: 'banner', x: 1260, y: 440, color: '#2563EB' },
      { kind: 'lantern', x: 420, y: 165 },
      { kind: 'lantern', x: 940, y: 165 },
      { kind: 'tree', x: 40, y: 440, scale: 1.05 },
    ],
  };
}

export function buildTrack(id: TrackId, customTrack?: TrackDefinition): TrackDefinition {
  if (id === 'custom' && customTrack) {
    // Deep-clone mutable runtime state (platforms, crates, jetpacks, cannons)
    return {
      ...customTrack,
      platforms: customTrack.platforms.map((p) => ({ ...p, broken: false, respawnTimer: 0, shakeTimer: 0 })),
      crates: customTrack.crates.map((c) => ({ ...c, respawnTimer: 0 })),
      jetpacks: customTrack.jetpacks?.map((j) => ({ ...j, respawnTimer: 0 })),
      cannons: customTrack.cannons?.map((c) => ({ ...c, cooldown: 0 })),
      ziplines: customTrack.ziplines?.map((z) => ({ ...z })),
      grapplePoints: customTrack.grapplePoints?.map((g) => ({ ...g })),
      props: customTrack.props?.map((pr) => ({ ...pr })),
    };
  }
  if (id === 'vector_rooftops') return createVectorRooftops();
  if (id === 'vector_metro') return createVectorMetro();
  if (id === 'vector_skyline') return createVectorSkyline();
  if (id === 'dojo_training') return createTrainingDojo();
  if (id === 'chantier') return enrichRaceWorld(createChantierTrack());
  if (id === 'arene') return enrichRaceWorld(createAreneTrack());
  if (id === 'arene_cahier') return enrichArenaWorld(createArenaCahier());
  if (id === 'tour_echafaud') return enrichArenaWorld(createTourEchafaud());
  if (id === 'pont_suspendu') return enrichArenaWorld(createPontSuspendu());
  if (id === 'dojo_encre') return enrichArenaWorld(createDojoEncre());
  if (id === 'usine_ressorts') return enrichArenaWorld(createUsineRessorts());
  if (id === 'sommet_croquis') return enrichArenaWorld(createSommetCroquis());
  return enrichRaceWorld(createCahierTrack());
}
