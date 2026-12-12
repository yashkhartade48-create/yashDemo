import test from 'node:test';
import assert from 'node:assert/strict';
import { createSampleWorldBlueprint, MAX_INK } from '../src/data/items.js';
import {
  clearWorld,
  createInitialBuildWorld,
  createPlayWorld,
  eraseAt,
  loadWorldBlueprint,
  placeItemAt,
  toggleLaw,
  toggleRuleEnabled,
  undoBuild,
  validateCanBreatheLife
} from '../src/engine/rules.js';
import { drawEmergencyPlatform } from '../src/engine/physics.js';
import { stepFrame } from '../src/engine/loop.js';

test('Build mode: 3-tile packs, full refund erase, undo, and ink cap', () => {
  let world = createInitialBuildWorld();
  assert.equal(world.inkLeft, MAX_INK);

  world = placeItemAt(world, 'soil', 1, 14, true).world;
  assert.equal(world.inkLeft, 99);
  world = placeItemAt(world, 'soil', 2, 14, false).world;
  assert.equal(world.inkLeft, 99);
  world = placeItemAt(world, 'soil', 3, 14, false).world;
  assert.equal(world.inkLeft, 99);

  world = placeItemAt(world, 'soil', 4, 14, true).world;
  assert.equal(world.inkLeft, 98);

  world = eraseAt(world, 4, 14, true).world;
  assert.equal(world.inkLeft, 99);

  world = undoBuild(world);
  assert.equal(world.inkLeft, 98);

  world = clearWorld(world);
  assert.equal(world.inkLeft, MAX_INK);
});

test('Breathe Life validation requires soil/rock and at least 3 plants', () => {
  let world = createInitialBuildWorld();
  assert.equal(validateCanBreatheLife(world).ok, false);

  world = placeItemAt(world, 'soil', 2, 14).world;
  world = placeItemAt(world, 'plant', 2, 13).world;
  world = placeItemAt(world, 'plant', 3, 13).world;
  assert.equal(validateCanBreatheLife(world).ok, false);

  world = placeItemAt(world, 'plant', 4, 13).world;
  assert.equal(validateCanBreatheLife(world).ok, true);
});

test('Ecosystem: plants grow with Sun + Water/Cloud and drop seeds every 12s', () => {
  const world = loadWorldBlueprint(createInitialBuildWorld(), createSampleWorldBlueprint());
  const play = createPlayWorld(world);
  const blankInput = { left: false, right: false, jumpHeld: false, jumpPressed: false, jumpReleased: false };

  for (let i = 0; i < 16 * 60; i++) {
    stepFrame(play, world, blankInput, {});
  }

  assert.ok(play.plants.some((p) => p.grown), 'Plants should mature with sun + water/cloud');
  assert.ok(play.seeds.length >= 3, `Expected >= 3 seeds dropped, got ${play.seeds.length}`);
});

test('Play mode: emergency 3-tile platform costs 4 ink and fades after 5s', () => {
  const world = loadWorldBlueprint(createInitialBuildWorld(), createSampleWorldBlueprint());
  const play = createPlayWorld(world);
  const startInk = play.inkLeft;

  const res = drawEmergencyPlatform(play, 15, 10);
  assert.equal(res.ok, true);
  assert.equal(play.inkLeft, startInk - 4);
  assert.equal(play.tempPlatforms.length, 1);

  const blankInput = { left: false, right: false, jumpHeld: false, jumpPressed: false, jumpReleased: false };
  for (let i = 0; i < 6 * 60; i++) {
    stepFrame(play, world, blankInput, {});
  }
  assert.equal(play.tempPlatforms.length, 0, 'Platform should fade after 5s');
});

test('Laws and Flipped Gravity Rule fire and invert physics + jumping cleanly', () => {
  let world = loadWorldBlueprint(createInitialBuildWorld(), createSampleWorldBlueprint());
  world = toggleLaw(world, 'lowGravity').world;
  world.rule.when = 'every_15s';
  world.rule.then = 'flip_gravity';
  world = toggleRuleEnabled(world).world;

  for (let c = 1; c <= 4; c++) {
    world = placeItemAt(world, 'rock', c, 5, true).world;
  }
  const play = createPlayWorld(world);

  const blankInput = { left: false, right: false, jumpHeld: false, jumpPressed: false, jumpReleased: false };
  let ruleFired = false;
  for (let i = 0; i < 16 * 60; i++) {
    stepFrame(play, world, blankInput, {
      onMarginNote: (msg) => {
        if (msg.includes('Gravity flipped')) ruleFired = true;
      }
    });
  }

  assert.equal(ruleFired, true, '15s rule should trigger gravity flip');
  assert.ok(play.effects.gravityFlippedTimer > 0, 'Gravity should remain flipped');

  for (let i = 0; i < 90; i++) {
    stepFrame(play, world, blankInput, {});
  }
  assert.ok(play.player.grounded, 'Player should land on ceiling underside under flipped gravity');

  const jumpInput = { left: false, right: false, jumpHeld: true, jumpPressed: true, jumpReleased: false };
  stepFrame(play, world, jumpInput, {});
  assert.ok(play.player.vy > 0, 'Jumping under flipped gravity should accelerate downward');
});

test('Win condition: collect 3 seeds and reach door returns win result', () => {
  const world = loadWorldBlueprint(createInitialBuildWorld(), createSampleWorldBlueprint());
  const play = createPlayWorld(world);
  play.seedsCollected = 3;
  play.player.x = play.door.x;
  play.player.y = play.door.y;

  const blankInput = { left: false, right: false, jumpHeld: false, jumpPressed: false, jumpReleased: false };
  const result = stepFrame(play, world, blankInput, {});
  assert.ok(result, 'Should return game result on win');
  assert.equal(result.won, true);
  assert.ok(result.score > 0);
});

test('Ecosystem rules: no Sun prevents growth; Grazer starves after 20s without food', () => {
  let world = createInitialBuildWorld();
  for (let c = 1; c <= 10; c++) world = placeItemAt(world, 'soil', c, 14).world;
  world = placeItemAt(world, 'water', 5, 14).world; // water at col 5
  world = placeItemAt(world, 'plant', 4, 13).world;
  world = placeItemAt(world, 'plant', 6, 13).world;
  world = placeItemAt(world, 'plant', 7, 13).world;
  // No Sun placed!
  const playNoSun = createPlayWorld(world);
  const blankInput = { left: false, right: false, jumpHeld: false, jumpPressed: false, jumpReleased: false };

  for (let i = 0; i < 6 * 60; i++) stepFrame(playNoSun, world, blankInput, {});
  assert.equal(playNoSun.plants.every((p) => !p.grown), true, 'Plants must not grow without a Sun');

  // Add Sun, remove plants, add isolated Grazer -> starves at 20s
  let starveWorld = createInitialBuildWorld();
  for (let c = 1; c <= 10; c++) starveWorld = placeItemAt(starveWorld, 'soil', c, 14).world;
  starveWorld = placeItemAt(starveWorld, 'grazer', 5, 13).world;
  const playStarve = createPlayWorld(starveWorld);

  for (let i = 0; i < 19 * 60; i++) stepFrame(playStarve, starveWorld, blankInput, {});
  assert.equal(playStarve.grazers[0].alive, true, 'Grazer should still be alive before 20s');

  for (let i = 0; i < 2 * 60; i++) stepFrame(playStarve, starveWorld, blankInput, {});
  assert.equal(playStarve.grazers[0].alive, false, 'Grazer must starve after 20s without food');
});

test('Hunter chases closer target (grazer vs player) and touching player costs 10s', () => {
  let world = createInitialBuildWorld();
  for (let c = 1; c <= 20; c++) world = placeItemAt(world, 'soil', c, 14).world;
  world = placeItemAt(world, 'grazer', 16, 13).world;
  world = placeItemAt(world, 'hunter', 6, 13).world;
  // Spawn is at col 1 (x=45), hunter at col 6 (x=195, dist=150), grazer at col 16 (x=495, dist=300)
  const play = createPlayWorld(world);
  const blankInput = { left: false, right: false, jumpHeld: false, jumpPressed: false, jumpReleased: false };

  // Step 0.5s: player is closer (150 vs 300), so hunter moves left toward player
  const startHunterX = play.hunters[0].x;
  for (let i = 0; i < 30; i++) stepFrame(play, world, blankInput, {});
  assert.ok(play.hunters[0].x < startHunterX, 'Hunter should chase closer player');

  // Place hunter directly on player -> contact costs 10s
  const timeBeforeHit = play.timeLeft;
  play.hunters[0].x = play.player.x;
  play.hunters[0].y = play.player.y;
  stepFrame(play, world, blankInput, {});
  assert.ok(play.timeLeft <= timeBeforeHit - 10, 'Hunter contact must cost 10s');
});

test('Laws (bouncy & slippery) and Rule triggers (player_water->rain, grazer_dies->freeze/grow)', () => {
  // 1. Bouncy + Slippery laws
  let world = createInitialBuildWorld();
  for (let c = 1; c <= 10; c++) world = placeItemAt(world, 'soil', c, 14).world;
  world = toggleLaw(world, 'bouncyGround').world;
  world = toggleLaw(world, 'slipperyGround').world;
  world.rule.when = 'player_water';
  world.rule.then = 'rain';
  world = toggleRuleEnabled(world).world;
  // Place water at col 3, row 14
  world = placeItemAt(world, 'water', 3, 14).world;

  const play = createPlayWorld(world);
  // Test bouncy ground rebound from a drop
  play.player.y = 300;
  play.player.vy = 260;
  const blankInput = { left: false, right: false, jumpHeld: false, jumpPressed: false, jumpReleased: false };
  let bounced = false;
  for (let i = 0; i < 40; i++) {
    stepFrame(play, world, blankInput, {});
    if (play.player.vy < -50) {
      bounced = true;
      break;
    }
  }
  assert.equal(bounced, true, 'Bouncy ground should rebound falling player upward');

  // Test player_water -> rain rule
  let rainNote = '';
  play.player.x = 3 * 30 + 15;
  play.player.y = 14 * 30 + 10;
  stepFrame(play, world, blankInput, { onMarginNote: (m) => { rainNote = m; } });
  assert.ok(play.effects.rainTimer > 0, 'Touching water should activate 5s rain');
  assert.ok(rainNote.includes('rain'), 'Rain rule should emit margin note');

  // 2. grazer_dies -> freeze_creatures + grow_plants
  let world2 = createInitialBuildWorld();
  for (let c = 1; c <= 10; c++) world2 = placeItemAt(world2, 'soil', c, 14).world;
  world2 = placeItemAt(world2, 'plant', 8, 13).world;
  world2 = placeItemAt(world2, 'grazer', 2, 13).world;
  world2.rule.when = 'grazer_dies';
  world2.rule.then = 'freeze_creatures';
  world2 = toggleRuleEnabled(world2).world;

  const play2 = createPlayWorld(world2);
  play2.grazers[0].hungerTimer = 19.99;
  let freezeNote = '';
  stepFrame(play2, world2, blankInput, { onMarginNote: (m) => { freezeNote = m; } });
  assert.ok(play2.effects.freezeTimer > 2.5, 'Grazer death should freeze creatures for 3s');
  assert.ok(freezeNote.includes('frozen'), 'Freeze rule should emit margin note');

  // Test grow_plants action directly via grazer death
  world2.rule.then = 'grow_plants';
  const play3 = createPlayWorld(world2);
  play3.grazers[0].hungerTimer = 19.99;
  stepFrame(play3, world2, blankInput, {});
  assert.equal(play3.plants[0].grown, true, 'grow_plants rule should immediately mature all plants');
});
