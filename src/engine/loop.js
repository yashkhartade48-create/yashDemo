import { SEEDS_TO_WIN } from '../data/items.js';
import { stepEcosystem } from './ecosystem.js';
import { stepPhysics } from './physics.js';
import { stepRules } from './rules.js';

export const FIXED_DT = 1 / 60;

function buildResultSummary(play, buildWorld, won) {
  const survivingPlants = play.plants.filter((p) => p.alive).length;
  const survivingGrazers = play.grazers.filter((g) => g.alive).length;
  const survivingHunters = play.hunters.filter((h) => h.alive).length;

  const timeScore = won ? Math.round(play.timeLeft * 100) : 0;
  const inkBonus = won ? play.inkLeft * 25 : 0;
  const ecoBonus = won ? (survivingPlants + survivingGrazers + survivingHunters) * 40 : 0;

  return {
    won,
    worldName: buildWorld.worldName,
    timeLeft: play.timeLeft,
    inkLeft: play.inkLeft,
    seedsCollected: play.seedsCollected,
    survivingPlants,
    survivingGrazers,
    survivingHunters,
    score: timeScore + inkBonus + ecoBonus
  };
}

export function checkWinLose(play, buildWorld) {
  if (play.timeLeft <= 0) {
    play.timeLeft = 0;
    play.outcome = 'lose';
    return buildResultSummary(play, buildWorld, false);
  }

  const d = play.door;
  const p = play.player;
  if (
    play.seedsCollected >= SEEDS_TO_WIN &&
    Math.abs(p.x - d.x) < 22 &&
    Math.abs(p.y - d.y) < 30
  ) {
    play.outcome = 'win';
    return buildResultSummary(play, buildWorld, true);
  }

  return null;
}

// 60Hz Fixed Step: input -> rules -> physics -> creatures -> win/lose
export function stepFrame(play, buildWorld, input, callbacks) {
  if (play.outcome) return null;

  play.tickCount += 1;
  play.elapsed += FIXED_DT;
  play.timeLeft = Math.max(0, play.timeLeft - FIXED_DT);

  stepRules(play, buildWorld, FIXED_DT, callbacks);
  stepPhysics(play, buildWorld, input, FIXED_DT, callbacks);
  stepEcosystem(play, buildWorld, FIXED_DT, callbacks);

  return checkWinLose(play, buildWorld);
}

// Plain JS RAF fixed-timestep driver (no React imports, StrictMode-safe)
export function startGameLoop(onFrame) {
  let active = true;
  let rafId = 0;
  let lastTime = performance.now();
  let accumulator = 0;

  const tick = (now) => {
    if (!active) return;
    const frameDt = Math.min(0.1, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;
    accumulator = onFrame(frameDt, accumulator, now / 1000);
    if (active) {
      rafId = requestAnimationFrame(tick);
    }
  };

  rafId = requestAnimationFrame(tick);
  return () => {
    active = false;
    cancelAnimationFrame(rafId);
  };
}
