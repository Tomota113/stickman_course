import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GameSimulation,
  chooseAttackKind,
  computeComboMultiplier,
  computeRankings,
  createEmptyInput,
  getComboRankLabel,
} from './simulation';
import { solveTwoBoneIK } from './stickmanRenderer';
import { ARENA_LIST, VECTOR_LIST, buildTrack } from './tracks';
import { InputHub, computeJoystickAxes } from './inputHub';
import { advanceTournamentRound, applyTournamentRound, createTournament } from './tournament';
import {
  compileCustomMapToTrack,
  createStarterCustomMap,
  decodeMapCode,
  encodeMapCode,
} from './customMaps';
import type { RaceSummary, TrackId } from './types';

test('racer survives opening seconds without input on safe starting ground', () => {
  const sim = new GameSimulation({ mode: 'solo', trackId: 'cahier' });
  const empty = createEmptyInput();
  // Step through countdown + 3 full seconds with zero input
  for (let i = 0; i < 360; i++) {
    sim.step(1 / 60, [empty, empty]);
  }
  const player = sim.getPrimaryRacer();
  assert.equal(sim.raceStarted, true);
  assert.equal(player.onGround, true);
  assert.equal(player.koTimer, 0);
  assert.equal(player.kosTaken, 0);
});

test('parkour movement: running right advances position and jumping lifts off ground', () => {
  const sim = new GameSimulation({ mode: 'solo', trackId: 'cahier' });
  sim.raceStarted = true;
  sim.countdownTimer = 0;

  const player = sim.getPrimaryRacer();
  const startX = player.x;
  const startY = player.y;

  const runJump = createEmptyInput();
  runJump.right = true;
  runJump.jumpPressed = true;
  runJump.jumpHeld = true;

  sim.step(1 / 60, [runJump, createEmptyInput()]);
  assert.ok(player.vy < -500, 'Jump should impart strong upward velocity');
  assert.equal(player.onGround, false);

  const runHeld = createEmptyInput();
  runHeld.right = true;
  runHeld.jumpHeld = true;
  for (let i = 0; i < 24; i++) {
    sim.step(1 / 60, [runHeld, createEmptyInput()]);
  }
  assert.ok(player.x > startX + 70, 'Running right should advance x significantly');
  assert.ok(player.y < startY, 'Mid-jump y should be higher than startY');
});

test('combat attack hitboxes knock back rival and trigger hitstop & callout', () => {
  const sim = new GameSimulation({ mode: 'local2p', trackId: 'cahier' });
  sim.raceStarted = true;
  sim.countdownTimer = 0;

  const p1 = sim.racers[0];
  const rival = sim.racers[1];
  p1.x = 240;
  p1.y = 420;
  p1.facing = 1;
  rival.x = 274;
  rival.y = 420;

  const attackIn = createEmptyInput();
  attackIn.up = true; // Uppercut (heavy attack)
  attackIn.attackPressed = true;
  assert.equal(chooseAttackKind(p1, attackIn), 'uppercut');

  sim.step(1 / 60, [attackIn, createEmptyInput()]);
  for (let i = 0; i < 8; i++) {
    sim.step(1 / 60, [createEmptyInput(), createEmptyInput()]);
  }

  assert.ok(p1.hitsLanded >= 1, 'Uppercut should connect with adjacent rival');
  assert.ok(rival.stunTimer > 0, 'Hit rival should be stunned');
  assert.ok(rival.vy < -200, 'Uppercut should launch rival upward');
  assert.ok(sim.callouts.length >= 1, 'Hit should spawn a comic callout');
});

test('bear trap roots rival on contact and increments trap hit counter', () => {
  const sim = new GameSimulation({ mode: 'solo', trackId: 'cahier' });
  sim.raceStarted = true;
  sim.countdownTimer = 0;

  const p1 = sim.racers[0];
  const rival = sim.racers[1];
  p1.x = 300;
  p1.y = 420;
  p1.facing = 1;

  const trap = sim.deployTrap(p1, 'bear_trap');
  trap.armTimer = 0;
  trap.grounded = true;
  trap.x = 260;
  trap.y = 420;

  rival.x = 260;
  rival.y = 420;
  sim.step(1 / 60, [createEmptyInput(), createEmptyInput()]);

  assert.equal(trap.triggered, true);
  assert.ok(rival.rootTimer > 0.5, 'Bear trap should root rival');
  assert.equal(p1.trapsHit, 1);
});

test('three AI archetypes produce distinct combat and trap behaviors', () => {
  const sim = new GameSimulation({ mode: 'solo', trackId: 'cahier' });
  sim.raceStarted = true;
  sim.countdownTimer = 0;

  const sprinteur = sim.racers.find((r) => r.aiArchetype === 'sprinteur')!;
  const bagarreur = sim.racers.find((r) => r.aiArchetype === 'bagarreur')!;
  const piegeur = sim.racers.find((r) => r.aiArchetype === 'piegeur')!;
  const target = sim.racers[0];

  // Position target 110px behind piegeur
  piegeur.x = 340;
  piegeur.y = 420;
  piegeur.heldTrap = 'ink_slick';
  target.x = 250;
  target.y = 420;
  const trapperIn = sim.computeAIInput(piegeur);
  assert.equal(trapperIn.trapPressed, true, 'Piégeur drops trap when rival trails behind');

  // Position target 55px in front of bagarreur
  bagarreur.x = 200;
  bagarreur.y = 420;
  target.x = 255;
  target.y = 420;
  const brawlerIn = sim.computeAIInput(bagarreur);
  assert.equal(brawlerIn.attackPressed, true, 'Bagarreur initiates melee attack on nearby rival');

  // Sprinteur dashes on open ground
  sprinteur.x = 180;
  sprinteur.y = 420;
  sprinteur.onGround = true;
  sprinteur.dashCooldown = 0;
  const sprinterIn = sim.computeAIInput(sprinteur);
  assert.equal(sprinterIn.dashPressed, true, 'Sprinteur triggers dash on open runway');
});

test('rankings sort finished racers by finish time ahead of unfinished racers', () => {
  const sim = new GameSimulation({ mode: 'solo', trackId: 'cahier' });
  sim.racers[0].finished = true;
  sim.racers[0].finishTime = 24.5;
  sim.racers[1].finished = true;
  sim.racers[1].finishTime = 22.1;
  sim.racers[2].x = 5000;
  sim.racers[3].x = 1200;

  const ranked = computeRankings(sim.racers, sim.track.length, 'race');
  assert.equal(ranked[0].id, sim.racers[1].id);
  assert.equal(ranked[1].id, sim.racers[0].id);
  assert.equal(ranked[2].id, sim.racers[2].id);
  assert.equal(ranked[3].id, sim.racers[3].id);
});

test('two-bone IK bends knees forward and elbows backward in Canvas +Y down space', () => {
  // Facing right (f = +1): leg uses bendSign = -1 -> knee bends forward (+X)
  const kneeRight = solveTwoBoneIK({ x: 0, y: -24 }, { x: 0, y: -2 }, 14, 14, -1);
  assert.ok(kneeRight.mid.x > 4, `Facing right knee should bend forward (+X), got x=${kneeRight.mid.x}`);

  // Facing left (f = -1): leg uses bendSign = +1 -> knee bends forward (-X)
  const kneeLeft = solveTwoBoneIK({ x: 0, y: -24 }, { x: 0, y: -2 }, 14, 14, 1);
  assert.ok(kneeLeft.mid.x < -4, `Facing left knee should bend forward (-X), got x=${kneeLeft.mid.x}`);

  // Facing right (f = +1): arm uses bendSign = +1 -> elbow bends backward (-X)
  const elbowRight = solveTwoBoneIK({ x: 0, y: -42 }, { x: 2, y: -26 }, 12, 12, 1);
  assert.ok(elbowRight.mid.x < -2, `Facing right elbow should bend backward (-X), got x=${elbowRight.mid.x}`);
});

test('Stick Fight arena mode: melee reduces HP, deducts stocks on KO, and crowns last survivor', () => {
  let finishedSummary: RaceSummary | null = null;
  const sim = new GameSimulation({
    mode: 'local2p',
    matchType: 'arena',
    trackId: 'arene_cahier',
    callbacks: {
      onRaceFinished: (s) => {
        finishedSummary = s;
      },
    },
  });
  sim.raceStarted = true;
  sim.countdownTimer = 0;

  const p1 = sim.racers[0];
  const p2 = sim.racers[1];
  // Eliminate bots so this is a crisp 1v1 KO verification
  sim.racers[2].stocks = 0;
  sim.racers[2].eliminated = true;
  sim.racers[3].stocks = 0;
  sim.racers[3].eliminated = true;

  p1.x = 460;
  p1.y = 420;
  p1.facing = 1;
  p2.x = 492;
  p2.y = 420;
  p2.hp = 20;
  p2.stocks = 1;

  const uppercut = createEmptyInput();
  uppercut.up = true;
  uppercut.attackPressed = true;
  sim.step(1 / 60, [uppercut, createEmptyInput()]);

  for (let i = 0; i < 60; i++) {
    sim.step(1 / 60, [createEmptyInput(), createEmptyInput()]);
  }

  assert.equal(p2.hp, 0, 'Heavy hit should deplete remaining HP');
  assert.equal(p2.stocks, 0, 'KO should deduct last stock');
  assert.equal(p2.eliminated, true, 'Fighter with 0 stocks should be eliminated');
  assert.equal(p1.kosScored, 1, 'Attacker should be credited with 1 K.O.');
  assert.ok(finishedSummary !== null, 'Eliminating last rival should conclude arena match');
  assert.equal((finishedSummary as RaceSummary).matchType, 'arena');
  assert.equal((finishedSummary as RaceSummary).winnerId, p1.id);
});

test('arena AI recovers from edge and pursues rivals in both directions', () => {
  const sim = new GameSimulation({ mode: 'solo', matchType: 'arena', trackId: 'arene_cahier' });
  sim.raceStarted = true;
  sim.countdownTimer = 0;

  const bot = sim.racers[1];
  const player = sim.racers[0];

  // Near left edge of arene_cahier (minX = -120) -> must recover right and jump
  bot.x = -35;
  bot.y = 405;
  bot.onGround = true;
  const edgeInput = sim.computeAIInput(bot);
  assert.equal(edgeInput.right, true, 'Arena AI near left edge should steer right toward stage');
  assert.equal(edgeInput.jumpPressed, true, 'Arena AI near edge should jump to recover');

  // Rival to the left -> AI should steer left
  bot.x = 680;
  bot.y = 420;
  player.x = 420;
  player.y = 420;
  // Move other bots far away so player is nearest
  sim.racers[2].eliminated = true;
  sim.racers[3].eliminated = true;
  const chaseLeft = sim.computeAIInput(bot);
  assert.equal(chaseLeft.left, true, 'Arena AI should pursue rival located to its left');
});

test('shuriken flies horizontally and hits rival for damage & knockback', () => {
  const sim = new GameSimulation({ mode: 'local2p', matchType: 'arena', trackId: 'arene_cahier' });
  sim.raceStarted = true;
  sim.countdownTimer = 0;

  const p1 = sim.racers[0];
  const p2 = sim.racers[1];
  p1.x = 340;
  p1.y = 420;
  p1.facing = 1;
  p2.x = 420;
  p2.y = 420;
  const startHp = p2.hp;

  const shuriken = sim.deployTrap(p1, 'shuriken');
  for (let i = 0; i < 12; i++) {
    sim.step(1 / 60, [createEmptyInput(), createEmptyInput()]);
  }

  assert.equal(shuriken.triggered, true, 'Shuriken should strike rival in flight');
  assert.ok(p2.hp < startHp, 'Shuriken should deal damage in arena mode');
  assert.ok(p2.stunTimer > 0, 'Shuriken should stun rival briefly');
  assert.equal(p1.trapsHit, 1);
});

test('all three parkour race tracks are extended to 5-act marathon length (~30k px) with dense crates and checkpoints', () => {
  const raceTracks: TrackId[] = ['cahier', 'chantier', 'arene'];
  for (const id of raceTracks) {
    const track = buildTrack(id);
    assert.ok(!track.isArena, `Track ${id} should be a parkour race track`);
    assert.ok(track.length >= 29000, `Track ${id} should be >= 29000px long, got ${track.length}`);
    assert.ok(
      track.checkpoints.length >= 22,
      `Track ${id} should have >= 22 checkpoints, got ${track.checkpoints.length}`,
    );
    assert.ok(
      track.crates.length >= 34,
      `Track ${id} should have >= 34 trap crates, got ${track.crates.length}`,
    );
  }
});

test('InputHub supports simultaneous mobile multi-touch actions and AZERTY keyboard keys', () => {
  const hub = new InputHub();

  // Multi-touch: hold Right + tap Jump + tap Attack + hold Down + tap Dash + tap Trap
  hub.setVirtualAction('v_right', true);
  hub.setVirtualAction('v_jump', true);
  hub.setVirtualAction('v_attack', true);
  hub.setVirtualAction('v_down', true);
  hub.setVirtualAction('v_dash', true);
  hub.setVirtualAction('v_trap', true);

  const [frame1] = hub.sampleAndFlush('solo');
  assert.equal(frame1.right, true);
  assert.equal(frame1.jumpPressed, true);
  assert.equal(frame1.jumpHeld, true);
  assert.equal(frame1.attackPressed, true);
  assert.equal(frame1.down, true);
  assert.equal(frame1.dashPressed, true);
  assert.equal(frame1.trapPressed, true);

  // Next frame: held inputs remain true, edge-triggered pressed flags flush to false
  const [frame2] = hub.sampleAndFlush('solo');
  assert.equal(frame2.right, true);
  assert.equal(frame2.jumpHeld, true);
  assert.equal(frame2.jumpPressed, false);
  assert.equal(frame2.attackPressed, false);

  // Releasing right stops movement
  hub.setVirtualAction('v_right', false);
  hub.setVirtualAction('v_jump', false);
  hub.setVirtualAction('v_down', false);
  const [frame3] = hub.sampleAndFlush('solo');
  assert.equal(frame3.right, false);
  assert.equal(frame3.jumpHeld, false);
  assert.equal(frame3.down, false);

  // AZERTY keys: Q = left, Z = up/jump, S = down, D = right (regardless of physical e.code)
  const fakeKey = (code: string, key: string) =>
    ({ code, key, target: null, preventDefault: () => {} }) as unknown as KeyboardEvent;

  hub.handleKeyDown(fakeKey('KeyQ', 'q'));
  hub.handleKeyDown(fakeKey('KeyZ', 'z'));
  const [azerty1] = hub.sampleAndFlush('solo');
  assert.equal(azerty1.left, true, 'AZERTY Q should move left');
  assert.equal(azerty1.up, true, 'AZERTY Z should register up');
  assert.equal(azerty1.jumpPressed, true, 'AZERTY Z should trigger jump');

  hub.handleKeyUp(fakeKey('KeyQ', 'q'));
  hub.handleKeyUp(fakeKey('KeyZ', 'z'));
  hub.handleKeyDown(fakeKey('KeyD', 'd'));
  hub.handleKeyDown(fakeKey('KeyS', 's'));
  const [azerty2] = hub.sampleAndFlush('solo');
  assert.equal(azerty2.left, false);
  assert.equal(azerty2.right, true, 'AZERTY D should move right');
  assert.equal(azerty2.down, true, 'AZERTY S should slide/down');
});

test('stickman animations trigger flip, throw, landing crouch, and localized readable impact bursts', () => {
  const sim = new GameSimulation({ mode: 'solo', matchType: 'arena', trackId: 'arene_cahier' });
  sim.raceStarted = true;
  sim.countdownTimer = 0;

  const p1 = sim.getPrimaryRacer();
  p1.x = 460;
  p1.y = 420;
  p1.onGround = true;
  p1.jumpsRemaining = 2;

  // First jump then double-jump triggers front-flip somersault timer
  const jumpIn = createEmptyInput();
  jumpIn.jumpPressed = true;
  jumpIn.jumpHeld = true;
  sim.step(1 / 60, [jumpIn, createEmptyInput()]);
  sim.step(1 / 60, [jumpIn, createEmptyInput()]);
  assert.ok(p1.flipTimer > 0.25, 'Double-jump should trigger front-flip animation timer');

  // Deploying trap triggers throw flick animation timer
  p1.heldTrap = 'shuriken';
  const throwIn = createEmptyInput();
  throwIn.trapPressed = true;
  sim.step(1 / 60, [throwIn, createEmptyInput()]);
  assert.ok(p1.throwTimer > 0.15, 'Trap deploy should trigger throw arm-flick animation timer');

  // Bot-vs-bot heavy hit spawns localized ImpactBurst without flashing human viewport
  const botA = sim.racers[1];
  const botB = sim.racers[2];
  botA.x = 640;
  botA.y = 420;
  botA.facing = 1;
  botA.attackKind = 'uppercut';
  botA.attackDuration = 0.34;
  botA.attackTimer = 0.22;
  botA.attackHitIds = [];
  botB.x = 670;
  botB.y = 420;
  botB.invulnTimer = 0;
  sim.impactFlashTimer = 0;
  sim.impactBursts = [];

  sim.step(1 / 60, [createEmptyInput(), createEmptyInput()]);
  assert.ok(sim.impactBursts.length >= 1, 'Heavy melee hit should spawn localized world-space ImpactBurst');
  assert.equal(sim.impactFlashTimer, 0, 'Bot-vs-bot arena hit should not flash full screen');
});

test('computeJoystickAxes maps deadzone, directional steering, diagonal slide, uppercut, and circular clamping', () => {
  const maxR = 46;

  // Inside deadzone -> neutral
  const neutral = computeJoystickAxes(4, -5, maxR);
  assert.equal(neutral.active, false);
  assert.equal(neutral.left, false);
  assert.equal(neutral.right, false);
  assert.equal(neutral.up, false);
  assert.equal(neutral.down, false);

  // Far right -> right only, clamped within maxR
  const right = computeJoystickAxes(120, 0, maxR);
  assert.equal(right.active, true);
  assert.equal(right.right, true);
  assert.equal(right.left, false);
  assert.equal(right.up, false);
  assert.equal(right.down, false);
  assert.ok(Math.abs(right.clampedX - maxR) < 0.01);
  assert.equal(right.clampedY, 0);

  // Diagonal down-right -> running right + sliding down simultaneously
  const slideRight = computeJoystickAxes(35, 32, maxR);
  assert.equal(slideRight.right, true);
  assert.equal(slideRight.down, true);
  assert.equal(slideRight.left, false);
  assert.ok(Math.hypot(slideRight.clampedX, slideRight.clampedY) <= maxR + 0.01);

  // Straight up -> uppercut modifier only (does not steer left/right)
  const upOnly = computeJoystickAxes(2, -40, maxR);
  assert.equal(upOnly.up, true);
  assert.equal(upOnly.left, false);
  assert.equal(upOnly.right, false);
  assert.equal(upOnly.down, false);

  // Straight left
  const left = computeJoystickAxes(-36, 4, maxR);
  assert.equal(left.left, true);
  assert.equal(left.right, false);
  assert.equal(left.down, false);
});

test('holding attack charges and unleashes rising Shoryuken with heavy launch & damage, while quick tap stays normal jab', () => {
  const sounds: string[] = [];
  const sim = new GameSimulation({
    mode: 'local2p',
    matchType: 'arena',
    trackId: 'dojo_encre',
    callbacks: { onSound: (s) => sounds.push(s) },
  });
  sim.raceStarted = true;
  sim.countdownTimer = 0;

  const p1 = sim.racers[0];
  const p2 = sim.racers[1];
  for (let i = 2; i < sim.racers.length; i++) sim.racers[i].eliminated = true;
  p1.x = 460;
  p1.y = 450;
  p1.facing = 1;
  p1.onGround = true;
  p2.x = 505;
  p2.y = 450;
  p2.hp = 100;

  // Hold attack for ~0.65s (40 frames at 60fps) -> builds full charge
  const holdAttack = createEmptyInput();
  holdAttack.attackHeld = true;
  for (let i = 0; i < 40; i++) {
    sim.step(1 / 60, [holdAttack, createEmptyInput()]);
  }
  assert.ok(p1.attackCharge >= 0.95, `Holding attack should charge Shoryuken, got ${p1.attackCharge}`);
  assert.ok(sounds.includes('charge_ready'), 'Full Shoryuken charge should emit charge_ready cue');

  // Release attack -> erupts skyward into Shoryuken and launches adjacent rival!
  sim.step(1 / 60, [createEmptyInput(), createEmptyInput()]);
  assert.equal(p1.attackKind, 'shoryuken', 'Releasing full charge should unleash shoryuken');
  assert.ok(p1.vy < -650, `Shoryuken should launch attacker skyward, got vy=${p1.vy}`);
  assert.ok(sounds.includes('shoryuken'), 'Shoryuken release should emit shoryuken sound');

  // Step active frames to confirm massive damage & knockback on rival
  for (let i = 0; i < 8; i++) {
    sim.step(1 / 60, [createEmptyInput(), createEmptyInput()]);
  }
  assert.ok(p2.hp <= 62, `Shoryuken should deal heavy arena damage (>=38), rival HP=${p2.hp}`);
  assert.ok(p2.vy < -500, `Shoryuken should sky-launch rival, got vy=${p2.vy}`);
});

test('all 6 Stick Fight arenas build cleanly with 4 spawns and safe starting positions', () => {
  assert.equal(ARENA_LIST.length, 6, 'Should expose 6 distinct Stick Fight arenas');
  for (const meta of ARENA_LIST) {
    const track = buildTrack(meta.id);
    assert.equal(track.isArena, true, `Arena ${meta.id} must have isArena=true`);
    assert.ok((track.arenaSpawns?.length ?? 0) >= 4, `Arena ${meta.id} needs >= 4 spawns`);
    assert.ok(track.crates.length >= 4, `Arena ${meta.id} needs >= 4 weapon/trap crates`);

    // Verify fighters survive opening 1.5s without input on every arena
    const sim = new GameSimulation({ mode: 'solo', matchType: 'arena', trackId: meta.id });
    sim.raceStarted = true;
    sim.countdownTimer = 0;
    const empty = createEmptyInput();
    for (let i = 0; i < 90; i++) {
      sim.step(1 / 60, [empty, empty]);
    }
    const p1 = sim.getPrimaryRacer();
    assert.equal(p1.stocks, 3, `Primary fighter should stay alive with 3 stocks at start of ${meta.id}`);
  }
});

test('consecutive hits build combo count, unlock combo_finisher, scale damage, and decay cleanly in both Arena and Race modes', () => {
  assert.equal(computeComboMultiplier(1), 1);
  assert.ok(computeComboMultiplier(4) > computeComboMultiplier(2));
  assert.equal(getComboRankLabel(2), 'COMBO!');
  assert.equal(getComboRankLabel(3), 'FURIE!');
  assert.equal(getComboRankLabel(4), 'BRUTAL!');
  assert.equal(getComboRankLabel(6), 'LÉGENDE!');

  for (const matchType of ['arena', 'race'] as const) {
    const comboEvents: number[] = [];
    const sim = new GameSimulation({
      mode: 'local2p',
      matchType,
      trackId: matchType === 'arena' ? 'arene_cahier' : 'cahier',
      callbacks: { onComboHit: (n) => comboEvents.push(n) },
    });
    sim.raceStarted = true;
    sim.countdownTimer = 0;

    const p1 = sim.racers[0];
    const p2 = sim.racers[1];
    sim.barrels = [];
    for (let i = 2; i < sim.racers.length; i++) {
      sim.racers[i].eliminated = true;
    }
    const floorY = matchType === 'arena' ? 440 : 420;

    // Land 4 consecutive melee hits within the combo window
    const landedKinds: string[] = [];
    for (let hit = 0; hit < 4; hit++) {
      sim.hitstopTimer = 0;
      p1.x = 340;
      p1.y = floorY;
      p1.vx = 0;
      p1.vy = 0;
      p1.facing = 1;
      p1.onGround = true;
      p1.attackKind = null;
      p1.attackTimer = 0;
      p1.attackCooldown = 0;
      p1.stunTimer = 0;

      p2.x = 376;
      p2.y = floorY;
      p2.vx = 0;
      p2.vy = 0;
      p2.hp = 100;
      p2.invulnTimer = 0;
      p2.koTimer = 0;

      // On the 4th hit with comboCount === 3 and comboStep === 2, verify combo_finisher triggers!
      if (hit === 3) {
        p1.comboStep = 2;
        p1.comboResetTimer = 0.85;
      }

      const atk = createEmptyInput();
      atk.attackPressed = true;
      sim.step(1 / 60, [atk, createEmptyInput()]);
      landedKinds.push(p1.attackKind ?? 'none');
      for (let f = 0; f < 8; f++) {
        sim.step(1 / 60, [createEmptyInput(), createEmptyInput()]);
      }
    }

    assert.equal(p1.comboCount, 4, `${matchType}: 4 consecutive hits should build comboCount=4, got ${p1.comboCount}`);
    assert.equal(p1.maxCombo, 4, `${matchType}: maxCombo should track peak streak`);
    assert.deepEqual(comboEvents, [2, 3, 4], `${matchType}: should emit onComboHit for 2x, 3x, 4x`);
    assert.equal(landedKinds[3], 'combo_finisher', `${matchType}: 4th hit at step 2 should unleash combo_finisher`);
    assert.ok(
      sim.callouts.some((c) => c.text.includes('4x BRUTAL!')),
      `${matchType}: should spawn combo rank callout`,
    );

    // Let combo window expire (>2.5s) -> comboCount resets to 0 while maxCombo persists
    for (let i = 0; i < 180; i++) {
      sim.step(1 / 60, [createEmptyInput(), createEmptyInput()]);
    }
    assert.equal(p1.comboCount, 0, `${matchType}: comboCount should reset after combo window expires`);
    assert.equal(p1.maxCombo, 4, `${matchType}: maxCombo should persist after decay`);
  }
});

test('jumps, double-jumps, landings, and heavy impacts emit ink_drop and dust particles', () => {
  const sim = new GameSimulation({ mode: 'local2p', matchType: 'arena', trackId: 'arene_cahier' });
  sim.raceStarted = true;
  sim.countdownTimer = 0;
  const p1 = sim.racers[0];
  const p2 = sim.racers[1];
  for (let i = 2; i < sim.racers.length; i++) {
    sim.racers[i].eliminated = true;
  }

  // Put p1 cleanly on main floor (y=440)
  p1.x = 340;
  p1.y = 440;
  p1.vx = 0;
  p1.vy = 0;
  p1.onGround = true;

  // 1. Ground jump -> emits both dust and ink_drop
  sim.particles.clear();
  const jump = createEmptyInput();
  jump.jumpPressed = true;
  jump.jumpHeld = true;
  sim.step(1 / 60, [jump, createEmptyInput()]);
  assert.ok(sim.particles.countActive('dust') >= 4, 'Ground jump should emit dust puffs');
  assert.ok(sim.particles.countActive('ink_drop') >= 3, 'Ground jump should emit ink droplets');

  // 2. Double jump in mid-air -> emits ring, dust, and ink_drop
  sim.particles.clear();
  sim.step(1 / 60, [createEmptyInput(), createEmptyInput()]);
  sim.step(1 / 60, [jump, createEmptyInput()]);
  assert.ok(sim.particles.countActive('ring') >= 1, 'Double jump should emit air ring');
  assert.ok(sim.particles.countActive('dust') >= 4, 'Double jump should emit air dust');
  assert.ok(sim.particles.countActive('ink_drop') >= 3, 'Double jump should emit ink flecks');

  // 3. Hard landing -> emits dust and ink_drop
  sim.particles.clear();
  p1.x = 340;
  p1.y = 434;
  p1.vy = 580;
  p1.onGround = false;
  sim.step(1 / 60, [createEmptyInput(), createEmptyInput()]);
  assert.equal(p1.onGround, true, 'Fighter should land on solid arena floor');
  assert.ok(sim.particles.countActive('dust') >= 5, 'Landing should emit dust clouds');
  assert.ok(sim.particles.countActive('ink_drop') >= 3, 'Landing should emit ink droplets');

  // 4. Heavy melee impact -> emits directional ink_drop splatters + dust shockwave + rings
  sim.particles.clear();
  sim.hitstopTimer = 0;
  p1.x = 340;
  p1.y = 440;
  p1.vx = 0;
  p1.vy = 0;
  p1.onGround = true;
  p1.facing = 1;
  p1.comboStep = 2; // spin_kick (heavy)
  p1.comboResetTimer = 0.85;
  p1.attackKind = null;
  p1.attackCooldown = 0;
  p2.x = 378;
  p2.y = 440;
  p2.vx = 0;
  p2.vy = 0;
  p2.hp = 100;
  p2.invulnTimer = 0;

  const heavyAtk = createEmptyInput();
  heavyAtk.attackPressed = true;
  sim.step(1 / 60, [heavyAtk, createEmptyInput()]);
  for (let i = 0; i < 8; i++) {
    sim.step(1 / 60, [createEmptyInput(), createEmptyInput()]);
  }
  assert.ok(sim.particles.countActive('ink_drop') >= 12, 'Heavy impact should emit rich ink_drop splatter');
  assert.ok(sim.particles.countActive('dust') >= 5, 'Heavy impact should emit shockwave dust clouds');
  assert.ok(sim.particles.countActive('ring') >= 2, 'Heavy impact should emit expanding shockwave rings');
});

test('dropped Stick Fight weapons (katana, hammer, cannon, grapple) equip on pickup, fire/hit, and expend ammo', () => {
  const sounds: string[] = [];
  const sim = new GameSimulation({
    mode: 'local2p',
    matchType: 'arena',
    trackId: 'arene_cahier',
    callbacks: { onSound: (s) => sounds.push(s) },
  });
  sim.raceStarted = true;
  sim.countdownTimer = 0;

  const p1 = sim.racers[0];
  const p2 = sim.racers[1];
  for (let i = 2; i < sim.racers.length; i++) {
    sim.racers[i].eliminated = true;
  }

  // 1. Picking up a weapon pickup equips it with ammo
  p1.x = 340;
  p1.y = 440;
  p1.onGround = true;
  p1.facing = 1;
  sim.barrels = [];
  sim.weaponPickups = [
    {
      id: 'wp_test_katana',
      kind: 'katana',
      x: 342,
      y: 416,
      vy: 0,
      grounded: true,
      lifeTimer: 20,
      bobPhase: 0,
    },
  ];
  sim.step(1 / 60, [createEmptyInput(), createEmptyInput()]);
  assert.equal(p1.heldWeapon, 'katana');
  assert.ok(p1.weaponAmmo > 0);

  // 2. Katana slash hits rival and increments weaponHitsLanded
  p2.x = 408;
  p2.y = 440;
  p2.hp = 100;
  const atk = createEmptyInput();
  atk.attackPressed = true;
  const ammoBefore = p1.weaponAmmo;
  sim.step(1 / 60, [atk, createEmptyInput()]);
  assert.equal(p1.attackKind, 'katana_slash');
  assert.equal(p1.weaponAmmo, ammoBefore - 1);
  assert.ok(sounds.includes('katana'));
  for (let i = 0; i < 6; i++) {
    sim.step(1 / 60, [createEmptyInput(), createEmptyInput()]);
  }
  assert.ok(p1.weaponHitsLanded >= 1, 'Katana should connect at long reach');
  assert.ok(p2.hp < 100);

  // 3. Cannon fires cannonball with recoil and clears heldWeapon when last ammo spent
  sim.hitstopTimer = 0;
  p1.attackKind = null;
  p1.attackTimer = 0;
  p1.attackCooldown = 0;
  p1.heldWeapon = 'cannon';
  p1.weaponAmmo = 1;
  p1.weaponMaxAmmo = 3;
  p1.x = 320;
  p1.y = 440;
  p1.vx = 0;
  p1.facing = 1;
  p2.x = 470;
  p2.y = 440;
  p2.vx = 0;
  p2.vy = 0;
  p2.hp = 100;
  p2.invulnTimer = 0;
  p2.stunTimer = 0;
  sim.step(1 / 60, [atk, createEmptyInput()]);
  assert.equal(p1.heldWeapon, null, 'Spending last cannon ammo should clear heldWeapon');
  assert.ok(p1.vx < -100, 'Cannon shot should apply recoil impulse');
  assert.ok(sounds.includes('cannon'));
  assert.ok(sim.weaponProjectiles.some((pr) => pr.kind === 'cannonball'));
  for (let i = 0; i < 20; i++) {
    sim.step(1 / 60, [createEmptyInput(), createEmptyInput()]);
  }
  assert.ok(p2.hp < 100, 'Explosive cannonball should damage distant rival');

  // 4. Grapple hook yanks distant rival toward attacker
  sim.hitstopTimer = 0;
  p1.attackKind = null;
  p1.attackTimer = 0;
  p1.attackCooldown = 0;
  p1.heldWeapon = 'grapple';
  p1.weaponAmmo = 2;
  p1.weaponMaxAmmo = 4;
  p1.x = 280;
  p1.y = 440;
  p1.vx = 0;
  p1.facing = 1;
  p2.x = 460;
  p2.y = 440;
  p2.vx = 0;
  p2.hp = 100;
  p2.invulnTimer = 0;
  sim.step(1 / 60, [atk, createEmptyInput()]);
  assert.ok(sounds.includes('grapple'));
  for (let i = 0; i < 18; i++) {
    sim.step(1 / 60, [createEmptyInput(), createEmptyInput()]);
  }
  assert.ok(p2.x < 455, `Grapple hook should yank rival toward attacker, rival x=${p2.x}`);
});

test('explosive TNT barrels detonate on melee hit, trigger chain reactions, and activate K.O. camera zoom on KO', () => {
  const sim = new GameSimulation({
    mode: 'local2p',
    matchType: 'arena',
    trackId: 'arene_cahier',
  });
  sim.raceStarted = true;
  sim.countdownTimer = 0;

  const p1 = sim.racers[0];
  const p2 = sim.racers[1];
  for (let i = 2; i < sim.racers.length; i++) {
    sim.racers[i].eliminated = true;
  }

  p1.x = 310;
  p1.y = 440;
  p1.facing = 1;
  p1.onGround = true;

  p2.x = 415;
  p2.y = 440;
  p2.hp = 25;
  p2.stocks = 2;
  p2.invulnTimer = 0;

  // Two adjacent TNT barrels: p1 strikes barrel_a, which chain-detonates barrel_b and KOs p2!
  sim.barrels = [
    {
      id: 'barrel_a',
      x: 350,
      y: 440,
      hp: 1,
      exploded: false,
      respawnTimer: 0,
      hitFlash: 0,
    },
    {
      id: 'barrel_b',
      x: 410,
      y: 440,
      hp: 1,
      exploded: false,
      respawnTimer: 0,
      hitFlash: 0,
    },
  ];

  const atk = createEmptyInput();
  atk.attackPressed = true;
  sim.step(1 / 60, [atk, createEmptyInput()]);
  for (let i = 0; i < 12; i++) {
    sim.step(1 / 60, [createEmptyInput(), createEmptyInput()]);
  }

  assert.equal(sim.barrels[0].exploded, true, 'First TNT barrel should explode on melee hit');
  assert.equal(sim.barrels[1].exploded, true, 'Adjacent TNT barrel should chain-detonate');
  assert.ok(p1.barrelsExploded >= 1, 'Attacker should be credited for detonating TNT barrel');
  assert.ok(p2.stocks < 2 || p2.hp < 25, 'TNT blast should heavily damage or KO nearby rival');
  assert.ok(sim.koZoomTimer > 0 || p2.stocks === 1, 'Arena KO should trigger dramatic K.O. camera zoom');
});

test('enriched race tracks include underground tunnels, sky islands, jetpacks, grapple rings, and rich props', () => {
  const sim = new GameSimulation({ mode: 'solo', matchType: 'race', trackId: 'cahier' });
  assert.ok(sim.track.deathY >= 900, `Expected expanded deathY >= 900, got ${sim.track.deathY}`);
  assert.ok((sim.track.minY ?? 0) <= -200, 'Expected sky headroom minY <= -200');
  assert.ok((sim.track.jetpacks?.length ?? 0) >= 2, 'Expected multiple Jetpack pickups');
  assert.ok((sim.track.grapplePoints?.length ?? 0) >= 3, 'Expected multiple Grapple rings');
  assert.ok((sim.track.props?.length ?? 0) >= 20, 'Expected dense hand-drawn props');
  assert.ok(
    sim.track.platforms.some((p) => p.y >= 600),
    'Expected underground tunnel platforms at y >= 600',
  );
  assert.ok(
    sim.track.platforms.some((p) => p.y <= 50),
    'Expected high sky island platforms at y <= 50',
  );
});

test('botDifficulty scales AI sprint speed between easy and hard', () => {
  const easySim = new GameSimulation({
    mode: 'solo',
    matchType: 'race',
    trackId: 'cahier',
    botDifficulty: 'easy',
  });
  const hardSim = new GameSimulation({
    mode: 'solo',
    matchType: 'race',
    trackId: 'cahier',
    botDifficulty: 'hard',
  });
  easySim.raceStarted = true;
  easySim.countdownTimer = 0;
  hardSim.raceStarted = true;
  hardSim.countdownTimer = 0;

  // Put bots on a clean flat runway with no boost pads or rival collision interference
  const flatFloor = [{ id: 'flat', x: 0, y: 420, baseX: 0, baseY: 420, w: 4000, h: 40, kind: 'solid' as const }];
  easySim.track.platforms = flatFloor.map((p) => ({ ...p }));
  hardSim.track.platforms = flatFloor.map((p) => ({ ...p }));
  easySim.racers[0].eliminated = true;
  hardSim.racers[0].eliminated = true;
  for (let i = 2; i < easySim.racers.length; i++) {
    easySim.racers[i].eliminated = true;
    hardSim.racers[i].eliminated = true;
  }

  for (let i = 0; i < 90; i++) {
    easySim.step(1 / 60, [createEmptyInput(), createEmptyInput()]);
    hardSim.step(1 / 60, [createEmptyInput(), createEmptyInput()]);
  }

  const easyBotX = easySim.racers[1].x;
  const hardBotX = hardSim.racers[1].x;
  assert.ok(
    hardBotX > easyBotX + 80,
    `Expected hard bot (${hardBotX.toFixed(1)}) to significantly outpace easy bot (${easyBotX.toFixed(1)})`,
  );
});

test('jetpack pickup grants rebalanced fuel (capped at 1.3s, 22s respawn) and lifts upward airborne', () => {
  const sim = new GameSimulation({ mode: 'solo', matchType: 'race', trackId: 'cahier' });
  sim.raceStarted = true;
  sim.countdownTimer = 0;
  const p = sim.racers[0];
  for (let i = 1; i < sim.racers.length; i++) sim.racers[i].eliminated = true;

  sim.track.jetpacks = [{ id: 'test_jp', x: p.x + 20, y: p.y - 24, fuel: 3.0, respawnTimer: 0 }];
  sim.step(1 / 60, [createEmptyInput(), createEmptyInput()]);
  assert.equal(p.jetpackFuel, 1.3, 'Jetpack pickup should cap fuel at balanced 1.3s');
  assert.equal(sim.track.jetpacks[0].respawnTimer, 22.0, 'Jetpack respawn should be 22s');

  // Become airborne and hold Jump -> jetpackActive lifts stickman up
  p.onGround = false;
  p.coyoteTimer = 0;
  p.vy = 180;
  p.y = 320;
  const holdJump = createEmptyInput();
  holdJump.jumpHeld = true;
  const startFuel = p.jetpackFuel;
  for (let i = 0; i < 16; i++) {
    sim.step(1 / 60, [holdJump, createEmptyInput()]);
  }
  assert.equal(p.jetpackActive, true, 'Holding Jump airborne with fuel should activate jetpack');
  assert.ok(p.vy < 0, `Jetpack thrust should lift stickman upward, vy=${p.vy}`);
  assert.ok(p.jetpackFuel < startFuel, 'Jetpack thrust should consume fuel');
});

test('grapple rings latch into momentum-preserving pendulum swing and slingshot forward on release', () => {
  const sim = new GameSimulation({ mode: 'solo', matchType: 'race', trackId: 'cahier' });
  sim.raceStarted = true;
  sim.countdownTimer = 0;
  const p = sim.racers[0];
  for (let i = 1; i < sim.racers.length; i++) sim.racers[i].eliminated = true;

  p.x = 300;
  p.y = 350;
  p.vx = 400; // Running fast right before latching!
  p.vy = 20;
  p.onGround = false;
  p.coyoteTimer = 0;
  p.jumpsRemaining = 0; // Verify grapple works even after air jumps!
  sim.track.grapplePoints = [{ id: 'gp_test', x: 390, y: 190, radius: 18 }];

  const holdJump = createEmptyInput();
  holdJump.jumpPressed = true;
  holdJump.jumpHeld = true;
  holdJump.right = true;
  sim.step(1 / 60, [holdJump, createEmptyInput()]);

  assert.equal(p.grappleActive, true, 'Grapple ring latch should activate pendulum swing');
  assert.ok(p.vx >= 350, `Pendulum swing should preserve forward momentum (no dead stop), vx=${p.vx}`);

  // Swing along the rope arc while holding jump
  const swingHold = createEmptyInput();
  swingHold.jumpHeld = true;
  swingHold.right = true;
  for (let i = 0; i < 12; i++) {
    sim.step(1 / 60, [swingHold, createEmptyInput()]);
  }
  assert.equal(p.grappleActive, true, 'Stickman should remain swinging while holding Jump');
  const vxBeforeRelease = p.vx;

  // Release Jump -> slingshot momentum boost!
  sim.step(1 / 60, [createEmptyInput(), createEmptyInput()]);
  assert.equal(p.grappleActive, false, 'Releasing Jump should detach from pendulum rope');
  assert.ok(p.vx > vxBeforeRelease, `Slingshot release should boost horizontal momentum (${p.vx} > ${vxBeforeRelease})`);
});

test('1-tap Down on oneway platform drops stickman straight through into lower route', () => {
  const sim = new GameSimulation({ mode: 'solo', matchType: 'race', trackId: 'cahier' });
  sim.raceStarted = true;
  sim.countdownTimer = 0;
  const p = sim.racers[0];
  for (let i = 1; i < sim.racers.length; i++) sim.racers[i].eliminated = true;

  sim.track.platforms = [
    { id: 'top_oneway', x: 0, y: 360, baseX: 0, baseY: 360, w: 600, h: 18, kind: 'oneway' },
    { id: 'lower_tunnel', x: 0, y: 640, baseX: 0, baseY: 640, w: 600, h: 40, kind: 'solid' },
  ];
  p.x = 200;
  p.y = 360;
  p.onGround = true;
  p.vx = 0;
  p.vy = 0;

  const down = createEmptyInput();
  down.down = true;
  sim.step(1 / 60, [down, createEmptyInput()]);
  assert.ok(p.dropThroughTimer > 0, 'Tapping Down on oneway platform should set dropThroughTimer');

  for (let i = 0; i < 20; i++) {
    sim.step(1 / 60, [createEmptyInput(), createEmptyInput()]);
  }
  assert.ok(p.y > 410, `Stickman should drop smoothly through oneway platform, y=${p.y}`);
});

test('3-second opening truce blocks attacks and traps at match start and unlocks after 3 seconds', () => {
  const sim = new GameSimulation({ mode: 'local2p', matchType: 'arena', trackId: 'arene_cahier' });
  const empty = createEmptyInput();
  // Step just past countdown (2.6s -> 160 frames) so GO! starts the 3.0s truce
  for (let i = 0; i < 160; i++) {
    sim.step(1 / 60, [empty, empty]);
  }
  assert.equal(sim.raceStarted, true);
  assert.ok(sim.combatTruceTimer > 2.5 && sim.combatTruceTimer <= 3.0, `Expected ~3s truce on GO!, got ${sim.combatTruceTimer}`);

  const p1 = sim.racers[0];
  const p2 = sim.racers[1];
  p1.x = 340;
  p1.y = 440;
  p1.facing = 1;
  p1.heldTrap = 'shuriken';
  p2.x = 374;
  p2.y = 440;
  p2.hp = 100;

  const tryAttackAndTrap = createEmptyInput();
  tryAttackAndTrap.attackPressed = true;
  tryAttackAndTrap.trapPressed = true;
  sim.step(1 / 60, [tryAttackAndTrap, empty]);

  assert.equal(p1.attackKind, null, 'Melee attack must be blocked during 3s opening truce');
  assert.equal(p1.heldTrap, 'shuriken', 'Trap placement must be blocked during 3s opening truce');
  assert.equal(sim.traps.length, 0, 'No traps should spawn during truce');

  // Advance 3.1s (190 frames) so truce expires
  for (let i = 0; i < 190; i++) {
    sim.step(1 / 60, [empty, empty]);
  }
  assert.equal(sim.combatTruceTimer, 0, 'Truce should reach 0 after 3 seconds');

  sim.step(1 / 60, [tryAttackAndTrap, empty]);
  assert.ok(p1.attackKind !== null, 'Melee attack should work once truce expires');
  assert.equal(p1.heldTrap, null, 'Trap should deploy once truce expires');
});

test('Perfect Dodge during Dash negates incoming hit, resets dash cooldown, and increments perfectDodges', () => {
  const sounds: string[] = [];
  const sim = new GameSimulation({
    mode: 'local2p',
    matchType: 'arena',
    trackId: 'arene_cahier',
    callbacks: { onSound: (s) => sounds.push(s) },
  });
  sim.raceStarted = true;
  sim.countdownTimer = 0;
  for (let i = 2; i < sim.racers.length; i++) sim.racers[i].eliminated = true;

  const p1 = sim.racers[0];
  const p2 = sim.racers[1];
  p1.x = 340;
  p1.y = 440;
  p1.facing = 1;
  p2.x = 376;
  p2.y = 440;
  p2.facing = -1;
  p2.hp = 100;

  // p2 dashes right as p1 swings an uppercut -> Perfect Dodge!
  const atk = createEmptyInput();
  atk.up = true;
  atk.attackPressed = true;
  const dash = createEmptyInput();
  dash.dashPressed = true;

  sim.step(1 / 60, [atk, dash]);
  // Re-align during active frames so hitboxes overlap while p2 still has dodgeWindowTimer > 0
  for (let i = 0; i < 5; i++) {
    p2.x = p1.x + 34;
    sim.step(1 / 60, [createEmptyInput(), createEmptyInput()]);
  }

  assert.equal(p2.hp, 100, 'Perfect Dodge must negate all incoming damage');
  assert.equal(p2.perfectDodges, 1, 'Perfect Dodge counter should increment');
  assert.equal(p2.dashCooldown, 0, 'Perfect Dodge should immediately reset dash cooldown');
  assert.ok(p2.perfectDodgeBoostTimer > 0, 'Perfect Dodge should grant speed boost timer');
  assert.ok(sounds.includes('perfect_dodge'), 'Perfect Dodge should trigger audio cue');
});

test('K.O. spawns Verlet ragdoll body that tumbles under gravity', () => {
  const sim = new GameSimulation({ mode: 'local2p', matchType: 'arena', trackId: 'arene_cahier' });
  sim.raceStarted = true;
  sim.countdownTimer = 0;
  for (let i = 2; i < sim.racers.length; i++) sim.racers[i].eliminated = true;

  const p1 = sim.racers[0];
  const p2 = sim.racers[1];
  p1.x = 340;
  p1.y = 440;
  p1.facing = 1;
  p2.x = 374;
  p2.y = 440;
  p2.hp = 10;
  p2.stocks = 2;

  const atk = createEmptyInput();
  atk.up = true;
  atk.attackPressed = true;
  sim.step(1 / 60, [atk, createEmptyInput()]);
  for (let i = 0; i < 10; i++) {
    sim.step(1 / 60, [createEmptyInput(), createEmptyInput()]);
  }

  assert.ok(sim.ragdolls.length >= 1, 'K.O. should spawn a Verlet ragdoll body');
  const headYBefore = sim.ragdolls[0].nodes[0].y;
  for (let i = 0; i < 15; i++) {
    sim.step(1 / 60, [createEmptyInput(), createEmptyInput()]);
  }
  assert.notEqual(sim.ragdolls[0].nodes[0].y, headYBefore, 'Ragdoll nodes should integrate under Verlet physics');
});

test('destructible platforms shatter on heavy attack, ziplines glide, and human cannons launch stickman', () => {
  const sim = new GameSimulation({ mode: 'solo', matchType: 'race', trackId: 'cahier' });
  sim.raceStarted = true;
  sim.countdownTimer = 0;
  const p = sim.racers[0];
  for (let i = 1; i < sim.racers.length; i++) sim.racers[i].eliminated = true;

  // 1. Destructible platform shattered by TNT explosion
  sim.track.platforms = [
    { id: 'floor', x: 0, y: 460, baseX: 0, baseY: 460, w: 1200, h: 40, kind: 'solid' },
    { id: 'wood_bridge', x: 240, y: 400, baseX: 240, baseY: 400, w: 180, h: 20, kind: 'destructible', hp: 2, maxHp: 2 },
  ];
  sim.barrels = [{ id: 'b1', x: 310, y: 400, hp: 1, exploded: false, respawnTimer: 0, hitFlash: 0 }];
  p.x = 275;
  p.y = 400;
  p.facing = 1;
  const atk = createEmptyInput();
  atk.attackPressed = true;
  sim.step(1 / 60, [atk, createEmptyInput()]);
  for (let i = 0; i < 8; i++) sim.step(1 / 60, [createEmptyInput(), createEmptyInput()]);
  const bridge = sim.track.platforms.find((pl) => pl.id === 'wood_bridge')!;
  assert.equal(bridge.broken, true, 'Destructible platform should break under TNT blast');
  assert.ok((bridge.respawnTimer ?? 0) > 4, 'Broken platform should schedule respawn');

  // 2. Zipline catches airborne stickman and glides across
  sim.track.ziplines = [{ id: 'zip_1', x1: 200, y1: 220, x2: 700, y2: 300 }];
  p.x = 240;
  p.y = 266; // hands near cable y=226
  p.vx = 100;
  p.vy = 20;
  p.onGround = false;
  p.stunTimer = 0;
  p.ziplineCooldown = 0;
  sim.step(1 / 60, [createEmptyInput(), createEmptyInput()]);
  assert.equal(p.ziplineId, 'zip_1', 'Airborne stickman near cable should grab zipline');
  const xStart = p.x;
  for (let i = 0; i < 15; i++) sim.step(1 / 60, [createEmptyInput(), createEmptyInput()]);
  assert.ok(p.x > xStart + 100, `Zipline should glide stickman rapidly rightward (${p.x} > ${xStart + 100})`);

  // 3. Human Cannon captures stickman and blasts along angle
  p.ziplineId = null;
  sim.track.ziplines = [];
  sim.track.cannons = [{ id: 'can_1', x: 600, y: 440, angle: -0.78, power: 1000, cooldown: 0 }];
  p.x = 600;
  p.y = 450;
  p.vx = 0;
  p.vy = 0;
  sim.step(1 / 60, [createEmptyInput(), createEmptyInput()]);
  assert.equal(p.cannonId, 'can_1', 'Walking into Human Cannon should load stickman inside barrel');
  let firedVx = 0;
  let firedVy = 0;
  for (let i = 0; i < 24; i++) {
    sim.step(1 / 60, [createEmptyInput(), createEmptyInput()]);
    if (p.cannonId === null && firedVx === 0) {
      firedVx = p.vx;
      firedVy = p.vy;
    }
  }
  assert.equal(p.cannonId, null, 'Human Cannon should fire stickman after brief fuse');
  assert.ok(firedVx > 450 && firedVy < -450, `Human Cannon should launch stickman strongly (vx=${firedVx}, vy=${firedVy})`);
});

test('4 Stickman Classes apply distinct perks (Titan HP, Acrobate triple-jump, Ninja dash cooldown)', () => {
  const titanSim = new GameSimulation({ mode: 'solo', matchType: 'arena', trackId: 'arene_cahier', localClass: 'titan' });
  const acroSim = new GameSimulation({ mode: 'solo', matchType: 'arena', trackId: 'arene_cahier', localClass: 'acrobate' });
  const ninjaSim = new GameSimulation({ mode: 'solo', matchType: 'arena', trackId: 'arene_cahier', localClass: 'ninja' });

  assert.equal(titanSim.getPrimaryRacer().maxHp, 125, 'Titan should start with 125 max HP');
  assert.equal(acroSim.getPrimaryRacer().jumpsRemaining, 3, 'Acrobate should start with 3 jumps');

  ninjaSim.raceStarted = true;
  ninjaSim.countdownTimer = 0;
  titanSim.raceStarted = true;
  titanSim.countdownTimer = 0;
  const dash = createEmptyInput();
  dash.dashPressed = true;
  ninjaSim.step(1 / 60, [dash, createEmptyInput()]);
  titanSim.step(1 / 60, [dash, createEmptyInput()]);
  assert.ok(
    ninjaSim.getPrimaryRacer().dashCooldown < titanSim.getPrimaryRacer().dashCooldown,
    'Ninja should have a shorter dash cooldown than Titan',
  );
});

test('Survival mode advances waves and spawns giant Boss on Wave 3', () => {
  const sim = new GameSimulation({ mode: 'solo', matchType: 'survival', trackId: 'arene_cahier' });
  sim.raceStarted = true;
  sim.countdownTimer = 0;
  assert.equal(sim.survivalWave, 1);

  // Clear Wave 1 enemies -> triggers Wave 2
  for (const r of sim.racers) {
    if (!r.isHuman) {
      r.stocks = 0;
      r.eliminated = true;
    }
  }
  for (let i = 0; i < 110; i++) sim.step(1 / 60, [createEmptyInput(), createEmptyInput()]);
  assert.equal(sim.survivalWave, 2, 'Clearing Wave 1 should advance to Wave 2');

  // Clear Wave 2 enemies -> triggers Wave 3 Boss Wave!
  for (const r of sim.racers) {
    if (!r.isHuman) {
      r.stocks = 0;
      r.eliminated = true;
    }
  }
  for (let i = 0; i < 110; i++) sim.step(1 / 60, [createEmptyInput(), createEmptyInput()]);
  assert.equal(sim.survivalWave, 3, 'Clearing Wave 2 should advance to Boss Wave 3');
  const boss = sim.racers.find((r) => r.isBoss && !r.eliminated);
  assert.ok(boss, 'Wave 3 must spawn a giant Boss');
  assert.ok((boss?.bossScale ?? 1) >= 1.5, 'Boss should have giant scale >= 1.5');
  assert.equal(boss?.heldWeapon, 'hammer', 'Boss should wield giant Hammer');
});

test('Tournament accumulates 3-round points and Custom Map editor compiles playable TrackDefinition', () => {
  let t = createTournament();
  assert.equal(t.stages.length, 3);
  assert.equal(t.completed, false);

  const mockSummary = (winnerId: string): RaceSummary => ({
    mode: 'solo',
    matchType: 'race',
    trackId: 'cahier',
    winnerId,
    duration: 30,
    isNewRecord: false,
    bestTime: null,
    rankings: [
      { id: winnerId, name: winnerId, colorIndex: 0, isHuman: winnerId === 'p1', rank: 1, finishTime: 30, progress: 1, hitsLanded: 1, trapsHit: 0, kosScored: 1, stocks: 3, maxCombo: 2, weaponHitsLanded: 0, barrelsExploded: 0 },
      { id: winnerId === 'p1' ? 'bot1' : 'p1', name: 'Rival', colorIndex: 1, isHuman: winnerId !== 'p1', rank: 2, finishTime: 32, progress: 0.9, hitsLanded: 0, trapsHit: 0, kosScored: 0, stocks: 2, maxCombo: 1, weaponHitsLanded: 0, barrelsExploded: 0 },
    ],
  });

  t = applyTournamentRound(t, mockSummary('p1'));
  t = advanceTournamentRound(t);
  t = applyTournamentRound(t, mockSummary('bot1'));
  t = advanceTournamentRound(t);
  t = applyTournamentRound(t, mockSummary('p1'));

  assert.equal(t.completed, true);
  assert.equal(t.entries[0].id, 'p1');
  assert.equal(t.entries[0].points, 26); // 10 + 6 + 10
  assert.equal(t.entries[1].points, 22); // 6 + 10 + 6

  // Custom maps compile cleanly for both Race and Arena
  const raceMap = compileCustomMapToTrack(createStarterCustomMap(false));
  const arenaMap = compileCustomMapToTrack(createStarterCustomMap(true));
  assert.equal(raceMap.isArena, false);
  assert.ok(raceMap.ziplines && raceMap.ziplines.length >= 1);
  assert.ok(raceMap.cannons && raceMap.cannons.length >= 1);
  assert.equal(arenaMap.isArena, true);
  assert.ok(arenaMap.platforms.some((pl) => pl.kind === 'destructible'));
});

test('isMobilePortraitViewport flags vertical phones and allows mobile landscape and desktop', async () => {
  const { isMobilePortraitViewport } = await import('../components/LandscapeGuard');
  assert.equal(isMobilePortraitViewport(390, 844, true), true, 'Vertical phone must prompt landscape');
  assert.equal(isMobilePortraitViewport(390, 844, false), true, 'Narrow vertical viewport must prompt landscape');
  assert.equal(isMobilePortraitViewport(844, 390, true), false, 'Landscape phone must NOT show portrait blocker');
  assert.equal(isMobilePortraitViewport(1440, 900, false), false, 'Desktop viewport must NOT show portrait blocker');
});

test('active parry deflects melee hit, stuns attacker, and grants +25 ultimate energy', () => {
  const sounds: string[] = [];
  const sim = new GameSimulation({
    mode: 'local2p',
    matchType: 'arena',
    trackId: 'arene_cahier',
    callbacks: { onSound: (s) => sounds.push(s) },
  });
  sim.raceStarted = true;
  sim.countdownTimer = 0;
  for (let i = 2; i < sim.racers.length; i++) sim.racers[i].eliminated = true;

  const p1 = sim.racers[0];
  const p2 = sim.racers[1];
  p1.x = 340;
  p1.y = 440;
  p1.facing = 1;
  p2.x = 374;
  p2.y = 440;
  p2.facing = -1;
  p2.hp = 100;
  p2.ultimateEnergy = 0;

  const atk = createEmptyInput();
  atk.attackPressed = true;
  const parry = createEmptyInput();
  parry.parryPressed = true;
  sim.step(1 / 60, [atk, parry]);
  for (let i = 0; i < 6; i++) {
    sim.step(1 / 60, [createEmptyInput(), createEmptyInput()]);
  }

  assert.equal(p2.hp, 100, 'Parry should block incoming melee damage');
  assert.ok(p1.stunTimer > 0.3, 'Parried attacker should be stunned');
  assert.ok(p2.ultimateEnergy >= 25, `Parry should award >=25 ultimate energy, got ${p2.ultimateEnergy}`);
  assert.ok(sounds.includes('parry'), 'Parry should play parry SFX');
});

test('simultaneous melee attacks trigger attack clash with hitstop and pushback', () => {
  const sounds: string[] = [];
  const sim = new GameSimulation({
    mode: 'local2p',
    matchType: 'arena',
    trackId: 'arene_cahier',
    callbacks: { onSound: (s) => sounds.push(s) },
  });
  sim.raceStarted = true;
  sim.countdownTimer = 0;
  for (let i = 2; i < sim.racers.length; i++) sim.racers[i].eliminated = true;

  const p1 = sim.racers[0];
  const p2 = sim.racers[1];
  p1.x = 340;
  p1.y = 440;
  p1.facing = 1;
  p1.hp = 100;
  p2.x = 374;
  p2.y = 440;
  p2.facing = -1;
  p2.hp = 100;

  const atk = createEmptyInput();
  atk.attackPressed = true;
  sim.step(1 / 60, [atk, atk]);
  for (let i = 0; i < 6; i++) {
    sim.step(1 / 60, [createEmptyInput(), createEmptyInput()]);
  }

  assert.ok(sounds.includes('clash'), 'Simultaneous attacks should trigger clash SFX');
  assert.equal(p1.hp, 100, 'Clash should cancel damage on p1');
  assert.equal(p2.hp, 100, 'Clash should cancel damage on p2');
});

test('class ultimate fires at 100 energy, resets gauge, and deals balanced damage (24-30)', () => {
  const sounds: string[] = [];
  const sim = new GameSimulation({
    mode: 'local2p',
    matchType: 'arena',
    trackId: 'arene_cahier',
    localClass: 'titan',
    callbacks: { onSound: (s) => sounds.push(s) },
  });
  sim.raceStarted = true;
  sim.countdownTimer = 0;
  sim.barrels = [];
  for (let i = 2; i < sim.racers.length; i++) sim.racers[i].eliminated = true;

  const p1 = sim.racers[0];
  const p2 = sim.racers[1];
  p1.x = 340;
  p1.y = 440;
  p1.facing = 1;
  p1.ultimateEnergy = 100;
  p2.x = 400;
  p2.y = 440;
  p2.hp = 100;

  const ult = createEmptyInput();
  ult.ultPressed = true;
  sim.step(1 / 60, [ult, createEmptyInput()]);
  assert.equal(p1.ultimateEnergy, 0, 'Ultimate should consume 100 energy');
  assert.equal(p1.attackKind, 'ult_titan');
  for (let i = 0; i < 12; i++) {
    sim.step(1 / 60, [createEmptyInput(), createEmptyInput()]);
  }
  assert.ok(p2.hp >= 60 && p2.hp <= 76, `Ultimate damage should stay balanced (24-30ish), hp=${p2.hp}`);
  assert.ok(sounds.includes('ultimate'));
});

test('wall-bounce triggers when stunned fighter slams fast into a wall', () => {
  const sounds: string[] = [];
  const sim = new GameSimulation({
    mode: 'solo',
    matchType: 'arena',
    trackId: 'arene_cahier',
    callbacks: { onSound: (s) => sounds.push(s) },
  });
  sim.raceStarted = true;
  sim.countdownTimer = 0;
  const p = sim.racers[0];
  for (let i = 1; i < sim.racers.length; i++) sim.racers[i].eliminated = true;

  sim.track.platforms = [
    { id: 'floor', x: 0, y: 440, baseX: 0, baseY: 440, w: 800, h: 40, kind: 'solid' },
    { id: 'wall', x: 400, y: 200, baseX: 400, baseY: 200, w: 30, h: 240, kind: 'wall' },
  ];
  p.x = 382;
  p.y = 420;
  p.vx = 520;
  p.stunTimer = 0.5;
  p.hp = 100;
  sim.step(1 / 60, [createEmptyInput(), createEmptyInput()]);
  assert.ok(p.vx < -150, `Wall-bounce should invert velocity, got vx=${p.vx}`);
  assert.equal(p.hp, 92, 'Wall-bounce should apply balanced 8 bonus damage in arena');
  assert.ok(sounds.includes('wall_bounce'));
});

test('whip weapon pulls distant rival and shield weapon blocks 2 hits', () => {
  const sim = new GameSimulation({ mode: 'local2p', matchType: 'arena', trackId: 'arene_cahier' });
  sim.raceStarted = true;
  sim.countdownTimer = 0;
  sim.barrels = [];
  for (let i = 2; i < sim.racers.length; i++) sim.racers[i].eliminated = true;

  const p1 = sim.racers[0];
  const p2 = sim.racers[1];
  p1.x = 300;
  p1.y = 440;
  p1.facing = 1;
  p1.heldWeapon = 'whip';
  p1.weaponAmmo = 4;
  p1.weaponMaxAmmo = 4;

  p2.x = 408;
  p2.y = 440;
  p2.facing = -1;
  p2.hp = 100;

  const atk = createEmptyInput();
  atk.attackPressed = true;
  sim.step(1 / 60, [atk, createEmptyInput()]);
  assert.equal(p1.attackKind, 'whip_lash');
  for (let i = 0; i < 8; i++) sim.step(1 / 60, [createEmptyInput(), createEmptyInput()]);
  assert.ok(p2.x < 408, `Whip lash should pull rival closer, x=${p2.x}`);

  // Shield pickup gives 2 defensive charges that absorb incoming hits
  sim.hitstopTimer = 0;
  p1.attackKind = null;
  p1.attackTimer = 0;
  p1.attackCooldown = 0;
  p2.heldWeapon = 'shield';
  p2.shieldCharges = 2;
  p2.hp = 100;
  p2.invulnTimer = 0;
  p2.stunTimer = 0;
  p2.x = 340;
  p2.y = 440;
  p2.vx = 0;
  p2.vy = 0;
  p1.x = 300;
  p1.y = 440;
  p1.vx = 0;
  p1.vy = 0;
  sim.step(1 / 60, [atk, createEmptyInput()]);
  for (let i = 0; i < 8; i++) sim.step(1 / 60, [createEmptyInput(), createEmptyInput()]);
  assert.equal(p2.shieldCharges, 1, 'Shield should absorb 1 hit charge');
  assert.equal(p2.hp, 100, 'Shield block should prevent HP loss');
});

test('Vector mode loads rooftops course with vault_box, overhead_beam, Chaser hunter, and vault action', async () => {
  const { sampleGhostFrame } = await import('./ghost');
  const sim = new GameSimulation({ mode: 'solo', matchType: 'vector', trackId: 'vector_rooftops' });
  assert.equal(sim.track.isVector, true);
  assert.ok(sim.track.platforms.some((pl) => pl.kind === 'vault_box'), 'Vector course needs vault_box obstacles');
  assert.ok(sim.track.platforms.some((pl) => pl.kind === 'overhead_beam'), 'Vector course needs overhead_beam obstacles');
  assert.ok(sim.racers.some((r) => r.isChaser), 'Vector mode must spawn a Chaser hunter');

  sim.raceStarted = true;
  sim.countdownTimer = 0;
  const p = sim.getPrimaryRacer();
  sim.track.platforms = [
    { id: 'floor', x: 0, y: 420, baseX: 0, baseY: 420, w: 2000, h: 40, kind: 'solid' },
    { id: 'vbox', x: 260, y: 386, baseX: 260, baseY: 386, w: 48, h: 34, kind: 'vault_box' },
  ];
  p.x = 248;
  p.y = 420;
  p.vx = 260;
  p.onGround = true;
  const right = createEmptyInput();
  right.right = true;
  sim.step(1 / 60, [right, createEmptyInput()]);
  assert.ok(p.vaultTimer > 0, 'Running into a vault_box should trigger vault animation');
  assert.ok(p.vy < -200, 'Vault should launch player cleanly over the obstacle');

  // Ghost frame interpolation sanity check
  const sample = sampleGhostFrame(
    {
      trackId: 'vector_rooftops',
      finishTime: 10,
      frames: [
        { t: 0, x: 100, y: 400, facing: 1, onGround: true, sliding: false, vaulting: false, rolling: false },
        { t: 1, x: 200, y: 380, facing: 1, onGround: false, sliding: false, vaulting: true, rolling: false },
      ],
    },
    0.5,
  );
  assert.ok(sample && Math.abs(sample.x - 150) < 1 && Math.abs(sample.y - 390) < 1);
});

test('tactical stamina drains on dash/attack, triggers fatigue on depletion, and refunds +35 on parry', () => {
  const sim = new GameSimulation({ mode: 'local2p', matchType: 'arena', trackId: 'arene_cahier' });
  sim.raceStarted = true;
  sim.countdownTimer = 0;
  for (let i = 2; i < sim.racers.length; i++) sim.racers[i].eliminated = true;

  const p1 = sim.racers[0];
  const p2 = sim.racers[1];
  p1.x = 320;
  p1.y = 440;
  p1.facing = 1;
  p1.stamina = 22;

  const dash = createEmptyInput();
  dash.right = true;
  dash.dashPressed = true;
  sim.step(1 / 60, [dash, createEmptyInput()]);
  assert.equal(p1.stamina, 0, 'Dash should drain remaining stamina to 0');
  assert.ok(p1.exhaustedTimer > 0.5, 'Depleting stamina should trigger exhausted fatigue timer');

  // Active parry refunds +35 stamina on successful deflect
  p1.exhaustedTimer = 0;
  p1.stamina = 100;
  p1.dashTimer = 0;
  p1.x = 340;
  p1.y = 440;
  p1.facing = 1;
  p2.x = 374;
  p2.y = 440;
  p2.facing = -1;
  p2.stamina = 40;

  const atk = createEmptyInput();
  atk.attackPressed = true;
  const parry = createEmptyInput();
  parry.parryPressed = true;
  sim.step(1 / 60, [atk, parry]);
  for (let i = 0; i < 6; i++) {
    sim.step(1 / 60, [createEmptyInput(), createEmptyInput()]);
  }
  assert.ok(p2.stamina >= 55, `Successful parry should refund stamina (+35), got ${p2.stamina}`);
});

test('dynamic weather (wind, ice, lightning) applies physics shifts and telegraphed lightning strikes', () => {
  const windSim = new GameSimulation({ mode: 'solo', matchType: 'race', trackId: 'cahier', weather: 'wind' });
  windSim.raceStarted = true;
  windSim.countdownTimer = 0;
  for (let i = 0; i < 30; i++) windSim.step(1 / 60, [createEmptyInput(), createEmptyInput()]);
  assert.ok(Math.abs(windSim.windForce) > 10, 'Wind weather should produce active windForce');

  const clearSim = new GameSimulation({ mode: 'solo', matchType: 'race', trackId: 'cahier', weather: 'clear' });
  const iceSim = new GameSimulation({ mode: 'solo', matchType: 'race', trackId: 'cahier', weather: 'ice' });
  clearSim.raceStarted = iceSim.raceStarted = true;
  clearSim.countdownTimer = iceSim.countdownTimer = 0;
  clearSim.racers[0].vx = 300;
  iceSim.racers[0].vx = 300;
  for (let i = 0; i < 15; i++) {
    clearSim.step(1 / 60, [createEmptyInput(), createEmptyInput()]);
    iceSim.step(1 / 60, [createEmptyInput(), createEmptyInput()]);
  }
  assert.ok(
    iceSim.racers[0].vx > clearSim.racers[0].vx + 20,
    `Ice weather should reduce ground friction (ice vx=${iceSim.racers[0].vx}, clear vx=${clearSim.racers[0].vx})`,
  );

  const sounds: string[] = [];
  const boltSim = new GameSimulation({
    mode: 'solo',
    matchType: 'arena',
    trackId: 'arene_cahier',
    weather: 'lightning',
    callbacks: { onSound: (s) => sounds.push(s) },
  });
  boltSim.raceStarted = true;
  boltSim.countdownTimer = 0;
  for (let i = 0; i < 420; i++) {
    boltSim.step(1 / 60, [createEmptyInput(), createEmptyInput()]);
  }
  assert.ok(sounds.includes('thunder'), 'Lightning weather should telegraph and fire thunder strikes');
});

test('match modifiers (lowGravity, infiniteWeapons, oneHitKO) change physics, ammo, and lethal damage', () => {
  const normalSim = new GameSimulation({ mode: 'solo', matchType: 'arena', trackId: 'arene_cahier' });
  const lowGravSim = new GameSimulation({
    mode: 'solo',
    matchType: 'arena',
    trackId: 'arene_cahier',
    modifiers: { lowGravity: true, infiniteWeapons: true, oneHitKO: true },
  });
  normalSim.raceStarted = lowGravSim.raceStarted = true;
  normalSim.countdownTimer = lowGravSim.countdownTimer = 0;

  const jump = createEmptyInput();
  jump.jumpPressed = true;
  jump.jumpHeld = true;
  normalSim.step(1 / 60, [jump, createEmptyInput()]);
  lowGravSim.step(1 / 60, [jump, createEmptyInput()]);
  for (let i = 0; i < 20; i++) {
    normalSim.step(1 / 60, [createEmptyInput(), createEmptyInput()]);
    lowGravSim.step(1 / 60, [createEmptyInput(), createEmptyInput()]);
  }
  assert.ok(
    lowGravSim.racers[0].y < normalSim.racers[0].y - 12,
    'Low gravity modifier should keep jumper higher in the air',
  );

  // Infinite weapons preserves ammo & oneHitKO instantly KOs on melee hit
  const p1 = lowGravSim.racers[0];
  const p2 = lowGravSim.racers[1];
  for (let i = 2; i < lowGravSim.racers.length; i++) lowGravSim.racers[i].eliminated = true;
  p1.x = 340;
  p1.y = 440;
  p1.facing = 1;
  p1.heldWeapon = 'katana';
  p1.weaponAmmo = 6;
  p1.weaponMaxAmmo = 6;
  p2.x = 385;
  p2.y = 440;
  p2.facing = -1;
  p2.hp = 100;
  p2.stocks = 2;

  const atk = createEmptyInput();
  atk.attackPressed = true;
  lowGravSim.step(1 / 60, [atk, createEmptyInput()]);
  for (let i = 0; i < 8; i++) lowGravSim.step(1 / 60, [createEmptyInput(), createEmptyInput()]);

  assert.equal(p1.weaponAmmo, 6, 'Infinite weapons modifier should never decrement ammo');
  assert.equal(p2.stocks, 1, 'One-hit KO modifier should immediately deduct a stock on hit');
});

test('Raid Boss co-op mode enforces ally friendly-fire immunity and sets raidWon when Boss falls', () => {
  let summary: RaceSummary | null = null;
  const sim = new GameSimulation({
    mode: 'solo',
    matchType: 'raid',
    trackId: 'arene_cahier',
    callbacks: {
      onRaceFinished: (s) => {
        summary = s;
      },
    },
  });
  sim.raceStarted = true;
  sim.countdownTimer = 0;

  const player = sim.racers.find((r) => r.isHuman)!;
  const ally = sim.racers.find((r) => r.isAlly && !r.isHuman)!;
  const boss = sim.racers.find((r) => r.isBoss)!;
  assert.ok(player && ally && boss, 'Raid mode should spawn human, AI ally, and Titan Boss');
  assert.ok(boss.maxHp >= 300, 'Raid Boss should have high boss HP pool');

  // Ally friendly-fire immunity
  player.x = 300;
  player.y = 420;
  player.facing = 1;
  ally.x = 335;
  ally.y = 420;
  ally.hp = ally.maxHp;
  boss.x = 900;
  const atk = createEmptyInput();
  atk.attackPressed = true;
  sim.step(1 / 60, [atk, createEmptyInput()]);
  for (let i = 0; i < 8; i++) sim.step(1 / 60, [createEmptyInput(), createEmptyInput()]);
  assert.equal(ally.hp, ally.maxHp, 'Allies must never take friendly-fire damage in Raid mode');

  // Defeating Boss concludes Raid with raidWon = true
  boss.x = 345;
  boss.y = 420;
  boss.hp = 10;
  boss.stocks = 1;
  player.attackKind = null;
  player.attackTimer = 0;
  player.attackCooldown = 0;
  sim.step(1 / 60, [atk, createEmptyInput()]);
  for (let i = 0; i < 70; i++) sim.step(1 / 60, [createEmptyInput(), createEmptyInput()]);
  assert.equal(boss.eliminated, true, 'Raid Boss should be eliminated when HP reaches 0');
  assert.ok(summary !== null && (summary as RaceSummary).raidWon === true, 'Defeating Raid Boss must set raidWon=true');
});

test('all 3 Vector courses build cleanly, Flow combo tracks points, emotes fire, and SRMAP1 codes round-trip', () => {
  assert.equal(VECTOR_LIST.length, 3);
  for (const v of VECTOR_LIST) {
    const tr = buildTrack(v.id as TrackId);
    assert.equal(tr.isVector, true, `${v.id} should be a Vector track`);
    assert.ok(tr.platforms.some((p) => p.kind === 'vault_box'), `${v.id} should contain vault_box`);
    assert.ok(tr.platforms.some((p) => p.kind === 'overhead_beam'), `${v.id} should contain overhead_beam`);
  }

  const sim = new GameSimulation({ mode: 'solo', matchType: 'vector', trackId: 'vector_skyline' });
  sim.raceStarted = true;
  sim.countdownTimer = 0;
  const p = sim.getPrimaryRacer();

  // Emote activation
  sim.triggerEmote(p.id, 'crown');
  assert.equal(p.activeEmote, 'crown');
  assert.ok(p.emoteTimer > 1.5);

  // Vault triggers Flow combo & score
  sim.track.platforms = [
    { id: 'floor', x: 0, y: 420, baseX: 0, baseY: 420, w: 2000, h: 40, kind: 'solid' },
    { id: 'vbox', x: 260, y: 386, baseX: 260, baseY: 386, w: 48, h: 34, kind: 'vault_box' },
  ];
  p.x = 248;
  p.y = 420;
  p.vx = 250;
  p.onGround = true;
  const right = createEmptyInput();
  right.right = true;
  sim.step(1 / 60, [right, createEmptyInput()]);
  assert.ok(p.flowCombo >= 1 && p.flowScore > 0, `Vault should build Vector Flow score, got ${p.flowScore}`);

  // Custom map SRMAP1 share code round-trip with vault_box, overhead_beam, and worldTheme
  const map = createStarterCustomMap(false);
  map.worldTheme = 'neon_night';
  map.items.push(
    { id: 'vb1', kind: 'vault_box', x: 400, y: 380, w: 46, h: 36 },
    { id: 'ob1', kind: 'overhead_beam', x: 600, y: 350, w: 120, h: 24 },
  );
  const code = encodeMapCode(map);
  assert.ok(code.startsWith('SRMAP1:'), 'Map code must use SRMAP1 prefix');
  const decoded = decodeMapCode(code);
  assert.ok(decoded !== null, 'Valid SRMAP1 code should decode');
  assert.equal(decoded!.worldTheme, 'neon_night');
  assert.ok(decoded!.items.some((e) => e.kind === 'vault_box'));
  assert.ok(decoded!.items.some((e) => e.kind === 'overhead_beam'));
  assert.equal(decodeMapCode('INVALID_CODE'), null);
});



