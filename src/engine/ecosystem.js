import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  GRID_COLS,
  GRID_ROWS,
  PHYSICS_DEFAULTS,
  SEEDS_TO_WIN,
  TILE_SIZE
} from '../data/items.js';
import { isSolidTile, isWaterTile, moveAndCollideBox } from './physics.js';
import { firePlayerRule, spawnInkBurst } from './rules.js';

export function stepEcosystem(play, buildWorld, dt, callbacks) {
  for (const s of play.sky) {
    if (s.type === 'cloud') {
      const minX = Math.max(45, (s.homeX ?? s.x) - 45);
      const maxX = Math.min(CANVAS_WIDTH - 45, (s.homeX ?? s.x) + 45);
      s.x += s.driftDir * 12 * dt;
      if (s.x <= minX) {
        s.x = minX;
        s.driftDir = 1;
      } else if (s.x >= maxX) {
        s.x = maxX;
        s.driftDir = -1;
      }
      s.col = Math.floor(s.x / TILE_SIZE);
    }
  }

  const hasSun = play.sky.some((s) => s.type === 'sun');
  const globalRain = play.effects.rainTimer > 0;
  const frozen = play.effects.freezeTimer > 0;

  // 1. Plants
  for (const plant of play.plants) {
    if (!plant.alive) continue;

    let nearWater = false;
    for (let r = Math.max(0, plant.row - 4); r <= Math.min(GRID_ROWS - 1, plant.row + 4); r++) {
      for (let c = Math.max(0, plant.col - 4); c <= Math.min(GRID_COLS - 1, plant.col + 4); c++) {
        if (isWaterTile(play, c, r) && Math.hypot(c - plant.col, r - plant.row) <= 4.0) {
          nearWater = true;
          break;
        }
      }
      if (nearWater) break;
    }

    let underCloud = false;
    for (const s of play.sky) {
      if (s.type === 'cloud' && Math.abs(s.x - plant.x) <= TILE_SIZE * 2.5 && plant.y > s.y) {
        underCloud = true;
        break;
      }
    }

    plant.nourished = hasSun && (nearWater || underCloud || globalRain);

    if (plant.nourished && !frozen) {
      if (!plant.grown) {
        plant.growProgress += dt;
        if (plant.growProgress >= 3.0) {
          plant.growProgress = 3.0;
          plant.grown = true;
          plant.seedTimer = 0;
        }
      } else {
        plant.seedTimer += dt;
        if (plant.seedTimer >= 12.0) {
          plant.seedTimer -= 12.0;
          play.seeds.push({
            id: `seed_${Date.now()}_${Math.random()}`,
            x: plant.x + (Math.random() * 14 - 7),
            y: plant.y - 10,
            vy: -40,
            collected: false,
            bobPhase: Math.random() * Math.PI * 2
          });
          spawnInkBurst(play, plant.x, plant.y - 8, 5, false);
        }
      }
    }
  }

  // Dropped Seeds
  for (const seed of play.seeds) {
    if (seed.collected) continue;
    seed.bobPhase += dt * 4;
    seed.vy = Math.min(300, seed.vy + 500 * dt);
    const nextY = seed.y + seed.vy * dt;
    const col = Math.max(0, Math.min(GRID_COLS - 1, Math.floor(seed.x / TILE_SIZE)));
    const row = Math.max(0, Math.min(GRID_ROWS - 1, Math.floor((nextY + 6) / TILE_SIZE)));
    if (isSolidTile(play, col, row)) {
      seed.y = row * TILE_SIZE - 6;
      seed.vy = 0;
    } else {
      seed.y = Math.min(CANVAS_HEIGHT - 12, nextY);
    }

    if (Math.hypot(play.player.x - seed.x, play.player.y - seed.y) < 22) {
      seed.collected = true;
      play.seedsCollected += 1;
      spawnInkBurst(play, seed.x, seed.y, 8, false);
      callbacks?.onSound?.('seed');
      callbacks?.onMarginNote?.(`Seed gathered (${play.seedsCollected}/${SEEDS_TO_WIN})`);
    }
  }

  if (frozen) return;

  const gSign = play.effects.gravityFlippedTimer > 0 ? -1 : 1;
  const grav =
    PHYSICS_DEFAULTS.gravity *
    (buildWorld.laws.lowGravity ? PHYSICS_DEFAULTS.lowGravityFactor : 1) *
    gSign;

  // 2. Grazers
  for (const g of play.grazers) {
    if (!g.alive) continue;

    g.hungerTimer += dt;
    if (g.hungerTimer >= 20.0) {
      g.alive = false;
      g.state = 'starve';
      spawnInkBurst(play, g.x, g.y, 8, true);
      if (buildWorld.rule.enabled && buildWorld.rule.when === 'grazer_dies') {
        firePlayerRule(play, buildWorld, callbacks);
      } else {
        callbacks?.onMarginNote?.('A grazer starved');
      }
      continue;
    }

    if (g.eatTimer > 0) {
      g.eatTimer -= dt;
      g.state = 'eat';
      g.vx = 0;
    } else {
      let nearestPlant = null;
      let bestDist = Infinity;
      for (const p of play.plants) {
        if (!p.alive) continue;
        const d = Math.hypot(p.x - g.x, p.y - g.y);
        if (d < bestDist) {
          bestDist = d;
          nearestPlant = p;
        }
      }

      if (nearestPlant) {
        g.state = 'seek';
        const dx = nearestPlant.x - g.x;
        if (Math.abs(dx) > 6) {
          g.dir = dx > 0 ? 1 : -1;
          g.vx = g.dir * 58;
        }
        if (bestDist < 22) {
          nearestPlant.alive = false;
          g.hungerTimer = 0;
          g.eatTimer = 0.65;
          g.state = 'eat';
          spawnInkBurst(play, nearestPlant.x, nearestPlant.y, 6, false);
        }
      } else {
        g.state = g.hungerTimer > 13 ? 'starve' : 'wander';
        if (Math.abs(g.vx) < 10) g.vx = g.dir * 42;
      }
    }

    g.vy = Math.max(-420, Math.min(420, g.vy + grav * dt));
    const box = { x: g.x, y: g.y, vx: g.vx, vy: g.vy, w: 18, h: 16 };
    const res = moveAndCollideBox(play, box, g.vx * dt, g.vy * dt, 0, gSign);
    g.x = box.x;
    g.y = box.y;
    g.vy = box.vy;

    if (res.hitWallX) {
      if (res.hitGround || g.vy === 0) {
        g.vy = -250 * gSign;
      }
      if (g.state === 'wander') {
        g.dir *= -1;
        g.vx = g.dir * 42;
      }
    }
    if (Math.abs(g.vx) > 5) g.wobblePhase += dt * 10;
  }

  // 3. Hunters
  for (const h of play.hunters) {
    if (!h.alive) continue;

    h.hungerTimer += dt;
    if (h.hungerTimer >= 28.0) {
      h.alive = false;
      h.state = 'starve';
      spawnInkBurst(play, h.x, h.y, 8, true);
      continue;
    }

    if (h.eatTimer > 0) {
      h.eatTimer -= dt;
      h.state = 'eat';
      h.vx = 0;
    } else {
      let targetGrazer = null;
      let grazerDist = Infinity;
      for (const g of play.grazers) {
        if (!g.alive) continue;
        const d = Math.hypot(g.x - h.x, g.y - h.y);
        if (d < grazerDist) {
          grazerDist = d;
          targetGrazer = g;
        }
      }

      const playerDist = Math.hypot(play.player.x - h.x, play.player.y - h.y);
      let target = null;
      let targetIsPlayer = false;

      if (targetGrazer && grazerDist <= playerDist) {
        target = targetGrazer;
      } else {
        target = play.player;
        targetIsPlayer = true;
      }

      if (target) {
        h.state = 'seek';
        const dx = target.x - h.x;
        if (Math.abs(dx) > 4) {
          h.dir = dx > 0 ? 1 : -1;
          h.vx = h.dir * (targetIsPlayer ? 88 : 95);
        }

        if (!targetIsPlayer && grazerDist < 22) {
          targetGrazer.alive = false;
          h.hungerTimer = 0;
          h.eatTimer = 0.7;
          h.state = 'eat';
          spawnInkBurst(play, targetGrazer.x, targetGrazer.y, 10, true);
          if (buildWorld.rule.enabled && buildWorld.rule.when === 'grazer_dies') {
            firePlayerRule(play, buildWorld, callbacks);
          } else {
            callbacks?.onMarginNote?.('Hunter caught a grazer');
          }
        }

        if (targetIsPlayer && playerDist < 22 && play.player.hurtCooldown <= 0) {
          play.timeLeft = Math.max(0, play.timeLeft - 10);
          play.player.hurtCooldown = 1.6;
          play.player.vx = h.dir * 180;
          play.player.vy = -210 * gSign;
          play.effects.cameraTrauma = Math.min(1, play.effects.cameraTrauma + 0.7);
          spawnInkBurst(play, play.player.x, play.player.y, 12, true);
          callbacks?.onMarginNote?.('Hunter attack (-10s)');
          callbacks?.onSound?.('hurt');
        }
      } else {
        h.state = h.hungerTimer > 20 ? 'starve' : 'wander';
        if (Math.abs(h.vx) < 10) h.vx = h.dir * 52;
      }
    }

    h.vy = Math.max(-420, Math.min(420, h.vy + grav * dt));
    const box = { x: h.x, y: h.y, vx: h.vx, vy: h.vy, w: 22, h: 18 };
    const res = moveAndCollideBox(play, box, h.vx * dt, h.vy * dt, 0, gSign);
    h.x = box.x;
    h.y = box.y;
    h.vy = box.vy;

    if (res.hitWallX) {
      if (res.hitGround || h.vy === 0) {
        h.vy = -270 * gSign;
      }
      if (h.state === 'wander') {
        h.dir *= -1;
        h.vx = h.dir * 52;
      }
    }
    if (Math.abs(h.vx) > 5) h.wobblePhase += dt * 12;
  }
}
