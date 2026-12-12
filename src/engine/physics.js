import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  GRID_COLS,
  GRID_ROWS,
  PHYSICS_DEFAULTS,
  TEMP_PLATFORM_COST,
  TEMP_PLATFORM_DURATION,
  TEMP_PLATFORM_TILES,
  TILE_SIZE
} from '../data/items.js';
import { firePlayerRule } from './rules.js';

export function isSolidTile(play, col, row) {
  if (col < 0 || col >= GRID_COLS) return true;
  if (row < 0 || row >= GRID_ROWS) return false;
  const tile = play.grid[row][col];
  if (tile === 'soil' || tile === 'rock') return true;
  for (const plat of play.tempPlatforms) {
    if (plat.ttl > 0 && plat.tiles.some((t) => t.col === col && t.row === row)) {
      return true;
    }
  }
  return false;
}

export function isWaterTile(play, col, row) {
  if (col < 0 || col >= GRID_COLS || row < 0 || row >= GRID_ROWS) return false;
  return play.grid[row][col] === 'water';
}

export function drawEmergencyPlatform(play, centerCol, row) {
  if (play.inkLeft < TEMP_PLATFORM_COST) {
    return { ok: false, reason: 'no_ink' };
  }
  if (row < 0 || row >= GRID_ROWS || centerCol < 0 || centerCol >= GRID_COLS) {
    return { ok: false, reason: 'bounds' };
  }

  const candidateCols = [centerCol - 1, centerCol, centerCol + 1].filter(
    (c) => c >= 0 && c < GRID_COLS
  );
  const tiles = [];
  for (const c of candidateCols) {
    if (!isSolidTile(play, c, row) && !isWaterTile(play, c, row)) {
      tiles.push({ col: c, row });
    }
  }
  if (tiles.length === 0) {
    return { ok: false, reason: 'blocked' };
  }

  play.inkLeft -= TEMP_PLATFORM_COST;
  play.tempPlatforms.push({
    id: `temp_${Date.now()}_${Math.random()}`,
    tiles: tiles.slice(0, TEMP_PLATFORM_TILES),
    ttl: TEMP_PLATFORM_DURATION,
    maxTtl: TEMP_PLATFORM_DURATION
  });

  return { ok: true };
}

export function moveAndCollideBox(play, entity, dx, dy, bounce = 0, gravitySign = 1) {
  const halfW = entity.w * 0.5;
  const halfH = entity.h * 0.5;

  entity.x += dx;
  if (entity.x - halfW < 0) {
    entity.x = halfW;
    entity.vx = 0;
  } else if (entity.x + halfW > CANVAS_WIDTH) {
    entity.x = CANVAS_WIDTH - halfW;
    entity.vx = 0;
  }

  let minRow = Math.max(0, Math.floor((entity.y - halfH + 1) / TILE_SIZE));
  let maxRow = Math.min(GRID_ROWS - 1, Math.floor((entity.y + halfH - 1) / TILE_SIZE));
  let minCol = Math.max(0, Math.floor((entity.x - halfW) / TILE_SIZE));
  let maxCol = Math.min(GRID_COLS - 1, Math.floor((entity.x + halfW) / TILE_SIZE));

  let hitWallX = false;
  for (let r = minRow; r <= maxRow; r++) {
    for (let c = minCol; c <= maxCol; c++) {
      if (isSolidTile(play, c, r)) {
        if (dx > 0) {
          entity.x = c * TILE_SIZE - halfW - 0.01;
          hitWallX = true;
        } else if (dx < 0) {
          entity.x = (c + 1) * TILE_SIZE + halfW + 0.01;
          hitWallX = true;
        }
        entity.vx = 0;
      }
    }
  }

  entity.y += dy;
  let hitGround = false;

  minCol = Math.max(0, Math.floor((entity.x - halfW + 1) / TILE_SIZE));
  maxCol = Math.min(GRID_COLS - 1, Math.floor((entity.x + halfW - 1) / TILE_SIZE));
  minRow = Math.max(0, Math.floor((entity.y - halfH) / TILE_SIZE));
  maxRow = Math.min(GRID_ROWS - 1, Math.floor((entity.y + halfH) / TILE_SIZE));

  for (let r = minRow; r <= maxRow; r++) {
    for (let c = minCol; c <= maxCol; c++) {
      if (isSolidTile(play, c, r)) {
        if (dy > 0) {
          entity.y = r * TILE_SIZE - halfH - 0.01;
          if (gravitySign === 1) hitGround = true;
          if (bounce > 0 && Math.abs(entity.vy) > 95) {
            entity.vy = -entity.vy * bounce;
            if (gravitySign === 1) hitGround = true;
          } else {
            entity.vy = 0;
          }
        } else if (dy < 0) {
          entity.y = (r + 1) * TILE_SIZE + halfH + 0.01;
          if (gravitySign === -1) hitGround = true;
          if (bounce > 0 && Math.abs(entity.vy) > 95) {
            entity.vy = -entity.vy * bounce;
            if (gravitySign === -1) hitGround = true;
          } else {
            entity.vy = 0;
          }
        }
      }
    }
  }

  return { hitWallX, hitGround };
}

export function overlapsWater(play, entity) {
  const halfW = entity.w * 0.45;
  const halfH = entity.h * 0.45;
  const minCol = Math.max(0, Math.floor((entity.x - halfW) / TILE_SIZE));
  const maxCol = Math.min(GRID_COLS - 1, Math.floor((entity.x + halfW) / TILE_SIZE));
  const minRow = Math.max(0, Math.floor((entity.y - halfH) / TILE_SIZE));
  const maxRow = Math.min(GRID_ROWS - 1, Math.floor((entity.y + halfH) / TILE_SIZE));

  for (let r = minRow; r <= maxRow; r++) {
    for (let c = minCol; c <= maxCol; c++) {
      if (isWaterTile(play, c, r)) return true;
    }
  }
  return false;
}

export function stepPhysics(play, buildWorld, input, dt, callbacks) {
  const player = play.player;
  const laws = buildWorld.laws;

  const gSign = play.effects.gravityFlippedTimer > 0 ? -1 : 1;
  const gravBase =
    PHYSICS_DEFAULTS.gravity * (laws.lowGravity ? PHYSICS_DEFAULTS.lowGravityFactor : 1);
  const gravity = gravBase * gSign;
  const friction = laws.slipperyGround
    ? PHYSICS_DEFAULTS.slipperyFriction
    : PHYSICS_DEFAULTS.normalFriction;
  const bounce = laws.bouncyGround
    ? PHYSICS_DEFAULTS.bouncyGroundBounce
    : PHYSICS_DEFAULTS.normalBounce;

  if (player.hurtCooldown > 0) {
    player.hurtCooldown = Math.max(0, player.hurtCooldown - dt);
  }

  player.wasInWater = player.inWater;
  player.inWater = overlapsWater(play, player);

  if (
    buildWorld.rule.enabled &&
    buildWorld.rule.when === 'player_water' &&
    player.inWater &&
    !player.wasInWater &&
    play.effects.waterRuleCooldown <= 0
  ) {
    play.effects.waterRuleCooldown = 4.0;
    firePlayerRule(play, buildWorld, callbacks);
  }

  const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (moveDir !== 0) {
    player.facing = moveDir;
    const accel = PHYSICS_DEFAULTS.moveAccel * (player.grounded ? 1 : PHYSICS_DEFAULTS.airControl);
    player.vx += moveDir * accel * dt;
  } else if (player.grounded) {
    player.vx *= friction;
    if (Math.abs(player.vx) < 4) player.vx = 0;
  } else {
    player.vx *= 0.94;
  }

  const maxVx =
    PHYSICS_DEFAULTS.maxSpeedX * (player.inWater ? PHYSICS_DEFAULTS.waterSpeedMultiplier : 1);
  if (player.vx > maxVx) player.vx = maxVx;
  if (player.vx < -maxVx) player.vx = -maxVx;

  if (player.grounded) {
    player.coyoteTicks = 6;
  } else if (player.coyoteTicks > 0) {
    player.coyoteTicks--;
  }

  if (input.jumpPressed) {
    player.jumpBufferTicks = 7;
  } else if (player.jumpBufferTicks > 0) {
    player.jumpBufferTicks--;
  }

  if (player.jumpBufferTicks > 0 && player.coyoteTicks > 0) {
    player.vy = -PHYSICS_DEFAULTS.jumpSpeed * gSign;
    player.grounded = false;
    player.coyoteTicks = 0;
    player.jumpBufferTicks = 0;
    player.squashX = 0.78;
    player.squashY = 1.24;
    callbacks?.onSound?.('jump');
    if (!input.jumpHeld) {
      player.vy *= 0.55;
    }
  }

  if (input.jumpReleased && player.vy * gSign < 0) {
    player.vy *= 0.52;
  }

  const waterGravScale = player.inWater ? 0.55 : 1.0;
  player.vy += gravity * waterGravScale * dt;
  if (player.inWater) {
    player.vy *= 0.94;
  }

  const maxFall = PHYSICS_DEFAULTS.maxFallSpeed * (player.inWater ? 0.5 : 1);
  if (player.vy > maxFall) player.vy = maxFall;
  if (player.vy < -maxFall) player.vy = -maxFall;

  const wasGrounded = player.grounded;
  const colResult = moveAndCollideBox(play, player, player.vx * dt, player.vy * dt, bounce, gSign);
  player.grounded = colResult.hitGround;

  if (!wasGrounded && player.grounded) {
    player.squashX = 1.22;
    player.squashY = 0.8;
  }

  player.squashX += (1 - player.squashX) * 0.25;
  player.squashY += (1 - player.squashY) * 0.25;
  if (player.grounded && Math.abs(player.vx) > 15) {
    player.walkPhase += dt * 12;
  }

  if (player.y > CANVAS_HEIGHT + 28 || player.y < -32) {
    play.timeLeft = Math.max(0, play.timeLeft - 5);
    player.x = play.spawn.x;
    player.y = play.spawn.y;
    player.vx = 0;
    player.vy = 0;
    player.hurtCooldown = 1.0;
    play.effects.cameraTrauma = Math.min(1, play.effects.cameraTrauma + 0.55);
    callbacks?.onMarginNote?.('Fell off paper edge (-5s)');
    callbacks?.onSound?.('hurt');
  }
}
