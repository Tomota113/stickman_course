import test from 'node:test';
import assert from 'node:assert/strict';
import { GameSimulation, chooseAttackKind, computeRankings, createEmptyInput } from './simulation';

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
  for (let i = 0; i < 20; i++) {
    sim.step(1 / 60, [runHeld, createEmptyInput()]);
  }
  assert.ok(player.x > startX + 80, 'Running right should advance x significantly');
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

  const ranked = computeRankings(sim.racers, sim.track.length);
  assert.equal(ranked[0].id, sim.racers[1].id);
  assert.equal(ranked[1].id, sim.racers[0].id);
  assert.equal(ranked[2].id, sim.racers[2].id);
  assert.equal(ranked[3].id, sim.racers[3].id);
});
