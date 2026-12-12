import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  COLORS,
  GRID_COLS,
  GRID_ROWS,
  ITEM_CONFIG,
  SEEDS_TO_WIN,
  TEMP_PLATFORM_COST,
  TILE_SIZE
} from '../data/items.js';
import { findSpawnAndDoor, getPlacementDeltaCost } from './rules.js';

function hash2D(a, b) {
  const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function sketchLine(ctx, x1, y1, x2, y2, seed = 1, amp = 1.2) {
  const dist = Math.hypot(x2 - x1, y2 - y1);
  const steps = Math.max(2, Math.min(8, Math.ceil(dist / 12)));
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  const nx = dist > 0 ? -(y2 - y1) / dist : 0;
  const ny = dist > 0 ? (x2 - x1) / dist : 0;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const jitter = (hash2D(seed + i * 3.1, seed * 1.7 + i) - 0.5) * 2 * amp;
    ctx.lineTo(x1 + (x2 - x1) * t + nx * jitter, y1 + (y2 - y1) * t + ny * jitter);
  }
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function sketchRect(ctx, x, y, w, h, seed = 1, amp = 1.1) {
  sketchLine(ctx, x, y, x + w, y, seed + 1, amp);
  sketchLine(ctx, x + w, y, x + w, y + h, seed + 2, amp);
  sketchLine(ctx, x + w, y + h, x, y + h, seed + 3, amp);
  sketchLine(ctx, x, y + h, x, y, seed + 4, amp);
}

function sketchCircle(ctx, cx, cy, r, seed = 1, amp = 1.1, segments = 12) {
  ctx.beginPath();
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    const jitter = (hash2D(seed + i * 2.3, seed + i * 0.7) - 0.5) * 2 * amp;
    const px = cx + Math.cos(a) * (r + jitter);
    const py = cy + Math.sin(a) * (r + jitter);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
}

function drawPaperGrid(ctx, isBuildMode) {
  ctx.fillStyle = COLORS.paper;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  ctx.strokeStyle = COLORS.secondary;
  ctx.lineWidth = isBuildMode ? 0.55 : 0.3;
  ctx.globalAlpha = isBuildMode ? 0.35 : 0.16;

  ctx.beginPath();
  for (let c = 1; c < GRID_COLS; c++) {
    const x = c * TILE_SIZE;
    ctx.moveTo(x, 0);
    ctx.lineTo(x, CANVAS_HEIGHT);
  }
  for (let r = 1; r < GRID_ROWS; r++) {
    const y = r * TILE_SIZE;
    ctx.moveTo(0, y);
    ctx.lineTo(CANVAS_WIDTH, y);
  }
  ctx.stroke();

  ctx.globalAlpha = 0.25;
  ctx.strokeStyle = COLORS.danger;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(28, 0);
  ctx.lineTo(28, CANVAS_HEIGHT);
  ctx.stroke();

  ctx.globalAlpha = 1;
}

function drawSoilTile(ctx, col, row, grid) {
  const x = col * TILE_SIZE;
  const y = row * TILE_SIZE;
  const s = col * 37 + row * 91;

  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = 1.5;

  const topExposed = row === 0 || grid[row - 1][col] !== 'soil';
  if (topExposed) {
    sketchLine(ctx, x, y + 1, x + TILE_SIZE, y + 1, s, 1.0);
    ctx.lineWidth = 1.1;
    for (let i = 0; i < 4; i++) {
      const gx = x + 4 + i * 7 + hash2D(s + i, 9) * 2;
      const gh = 4 + hash2D(s, i + 3) * 3;
      sketchLine(ctx, gx, y + 1, gx - 1, y - gh, s + i, 0.4);
    }
  }

  ctx.lineWidth = 1.3;
  if (row === GRID_ROWS - 1 || grid[row + 1][col] !== 'soil') {
    sketchLine(ctx, x, y + TILE_SIZE - 1, x + TILE_SIZE, y + TILE_SIZE - 1, s + 5, 0.9);
  }
  if (col === 0 || grid[row][col - 1] !== 'soil') {
    sketchLine(ctx, x + 1, y, x + 1, y + TILE_SIZE, s + 6, 0.9);
  }
  if (col === GRID_COLS - 1 || grid[row][col + 1] !== 'soil') {
    sketchLine(ctx, x + TILE_SIZE - 1, y, x + TILE_SIZE - 1, y + TILE_SIZE, s + 7, 0.9);
  }

  ctx.strokeStyle = COLORS.secondary;
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    const px = x + 5 + hash2D(s + i * 3, 1) * 18;
    const py = y + 7 + hash2D(s + i * 5, 2) * 16;
    sketchLine(ctx, px, py, px + 4, py + 2, s + i, 0.3);
  }
  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = 1.1;
  sketchLine(ctx, x + 4, y + 8, x + 11, y + 4, s + 11, 0.4);
  sketchLine(ctx, x + 16, y + 22, x + 24, y + 16, s + 12, 0.4);
}

function drawRockTile(ctx, col, row) {
  const x = col * TILE_SIZE;
  const y = row * TILE_SIZE;
  const s = col * 53 + row * 71;

  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = 1.6;
  sketchRect(ctx, x + 2, y + 2, TILE_SIZE - 4, TILE_SIZE - 4, s, 1.3);

  ctx.lineWidth = 1;
  ctx.strokeStyle = COLORS.secondary;
  sketchLine(ctx, x + 4, y + 10, x + 14, y + 4, s + 1, 0.5);
  sketchLine(ctx, x + 6, y + 24, x + 25, y + 8, s + 2, 0.6);
  sketchLine(ctx, x + 15, y + 26, x + 26, y + 16, s + 3, 0.5);

  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = 1.1;
  sketchLine(ctx, x + 4, y + 18, x + 16, y + 13, s + 4, 0.5);
  sketchLine(ctx, x + 16, y + 13, x + 26, y + 22, s + 5, 0.5);
}

function drawWaterTile(ctx, col, row, timeSec) {
  const x = col * TILE_SIZE;
  const y = row * TILE_SIZE;
  const s = col * 19 + row * 43;

  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = 1.25;
  for (let rowIdx = 0; rowIdx < 3; rowIdx++) {
    const baseY = y + 7 + rowIdx * 8;
    ctx.beginPath();
    for (let px = 0; px <= TILE_SIZE; px += 5) {
      const wave = Math.sin((col * TILE_SIZE + px) * 0.14 + timeSec * 3.2 + rowIdx * 1.6) * 2.1;
      if (px === 0) ctx.moveTo(x + px, baseY + wave);
      else ctx.lineTo(x + px, baseY + wave);
    }
    ctx.stroke();
  }

  ctx.strokeStyle = COLORS.secondary;
  ctx.lineWidth = 0.8;
  sketchLine(ctx, x + 4, y + 27, x + TILE_SIZE - 4, y + 27, s, 0.5);
}

function drawTempPlatform(ctx, plat) {
  const ratio = Math.max(0, plat.ttl / plat.maxTtl);
  ctx.save();
  ctx.globalAlpha = 0.25 + ratio * 0.75;
  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = ratio < 0.3 ? 1.1 : 1.7;
  if (ratio < 0.35) {
    ctx.setLineDash([4, 3]);
  }

  for (const t of plat.tiles) {
    const x = t.col * TILE_SIZE;
    const y = t.row * TILE_SIZE;
    const s = t.col * 13 + t.row * 29;
    sketchRect(ctx, x + 1, y + 3, TILE_SIZE - 2, 10, s, 0.9);
    sketchLine(ctx, x + 4, y + 8, x + TILE_SIZE - 4, y + 8, s + 2, 0.5);
  }
  ctx.restore();

  if (plat.tiles.length > 0) {
    const mid = plat.tiles[Math.floor(plat.tiles.length / 2)];
    ctx.fillStyle = COLORS.secondary;
    ctx.font = '10px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${plat.ttl.toFixed(1)}s`, mid.col * TILE_SIZE + 15, mid.row * TILE_SIZE + 24);
  }
}

function drawSun(ctx, x, y, timeSec) {
  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = 1.6;
  sketchCircle(ctx, x, y, 11, 77, 0.9, 14);
  ctx.lineWidth = 1.0;
  sketchCircle(ctx, x, y, 7, 88, 0.6, 10);

  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + Math.sin(timeSec * 0.6) * 0.05;
    const r1 = 14;
    const r2 = i % 2 === 0 ? 22 : 18;
    sketchLine(
      ctx,
      x + Math.cos(a) * r1,
      y + Math.sin(a) * r1,
      x + Math.cos(a) * r2,
      y + Math.sin(a) * r2,
      i * 17,
      0.5
    );
  }
}

function drawRainCloud(ctx, x, y, timeSec, isActivePlay) {
  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = 1.5;

  ctx.fillStyle = COLORS.paper;
  ctx.beginPath();
  ctx.arc(x - 12, y + 2, 9, Math.PI * 0.5, Math.PI * 1.6);
  ctx.arc(x, y - 5, 11, Math.PI * 1.05, Math.PI * 1.95);
  ctx.arc(x + 13, y + 2, 8, Math.PI * 1.4, Math.PI * 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = COLORS.secondary;
  ctx.lineWidth = 1.1;
  const span = 34;
  for (let i = -2; i <= 2; i++) {
    const rx = x + i * (span / 2.2);
    const offset = isActivePlay ? (timeSec * 70 + i * 19) % 42 : (i % 2) * 8;
    const ry = y + 14 + offset * 0.65;
    sketchLine(ctx, rx, ry, rx - 3, ry + 8, i * 11 + 3, 0.3);
  }
}

function drawGlobalRain(ctx, timeSec) {
  ctx.strokeStyle = COLORS.secondary;
  ctx.lineWidth = 1.0;
  for (let i = 0; i < 42; i++) {
    const rx = (hash2D(i, 7) * CANVAS_WIDTH + timeSec * -35) % CANVAS_WIDTH;
    const finalX = rx < 0 ? rx + CANVAS_WIDTH : rx;
    const ry = (hash2D(i, 19) * CANVAS_HEIGHT + timeSec * 240) % CANVAS_HEIGHT;
    ctx.beginPath();
    ctx.moveTo(finalX, ry);
    ctx.lineTo(finalX - 5, ry + 13);
    ctx.stroke();
  }
}

function drawPlant(ctx, x, y, growRatio, grown, nourished, isBuildMode) {
  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = 1.5;

  const baseY = y + 14;
  const height = isBuildMode ? 18 : 8 + growRatio * 14;

  sketchLine(ctx, x, baseY, x + (grown ? 1 : 0), baseY - height, Math.round(x), 0.7);

  const leafScale = isBuildMode ? 1 : 0.45 + growRatio * 0.65;
  ctx.lineWidth = 1.3;
  sketchLine(ctx, x, baseY - height * 0.45, x - 7 * leafScale, baseY - height * 0.7, 21, 0.5);
  sketchLine(ctx, x, baseY - height * 0.55, x + 7 * leafScale, baseY - height * 0.8, 22, 0.5);

  if (grown || isBuildMode) {
    ctx.fillStyle = COLORS.paper;
    ctx.beginPath();
    ctx.arc(x, baseY - height - 2, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = COLORS.ink;
    ctx.beginPath();
    ctx.arc(x, baseY - height - 2, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  if (!isBuildMode) {
    ctx.fillStyle = nourished ? COLORS.ink : COLORS.secondary;
    ctx.font = '10px ui-monospace, monospace';
    ctx.textAlign = 'center';
    if (grown) {
      ctx.fillText('*', x, baseY - height - 10);
    } else if (!nourished) {
      ctx.fillText('~', x, baseY - height - 7);
    }
  }
}

function drawSeed(ctx, seed) {
  const y = seed.y + Math.sin(seed.bobPhase) * 2;
  ctx.fillStyle = COLORS.paper;
  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = 1.5;

  ctx.beginPath();
  ctx.moveTo(seed.x, y - 6);
  ctx.quadraticCurveTo(seed.x + 6, y + 1, seed.x, y + 5);
  ctx.quadraticCurveTo(seed.x - 6, y + 1, seed.x, y - 6);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = COLORS.danger;
  ctx.beginPath();
  ctx.arc(seed.x, y + 0.5, 2, 0, Math.PI * 2);
  ctx.fill();
}

function getCreatureMark(state, frozen) {
  if (frozen) return 'z';
  if (state === 'seek') return '!';
  if (state === 'eat') return '*';
  if (state === 'starve') return 'x';
  return '~';
}

function drawGrazer(ctx, x, y, dir, wobblePhase, state, frozen, isBuildMode) {
  const wobbleY = isBuildMode ? 0 : Math.sin(wobblePhase) * 1.6;
  const legSwing = isBuildMode ? 0 : Math.cos(wobblePhase) * 3;

  ctx.save();
  ctx.translate(x, y + wobbleY);
  ctx.scale(dir, 1);

  ctx.strokeStyle = COLORS.ink;
  ctx.fillStyle = COLORS.paper;
  ctx.lineWidth = 1.5;

  sketchLine(ctx, -4, 4, -5 - legSwing, 9, 1, 0.3);
  sketchLine(ctx, 4, 4, 5 + legSwing, 9, 2, 0.3);

  ctx.beginPath();
  ctx.ellipse(0, 0, 9, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  sketchLine(ctx, 4, -5, 7, -9, 3, 0.3);
  ctx.fillStyle = COLORS.ink;
  ctx.beginPath();
  ctx.arc(5, -1, 1.3, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  if (!isBuildMode) {
    ctx.fillStyle = state === 'starve' ? COLORS.danger : COLORS.ink;
    ctx.font = 'bold 11px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(getCreatureMark(state, frozen), x, y - 13);
  }
}

function drawHunter(ctx, x, y, dir, wobblePhase, state, frozen, isBuildMode) {
  const wobbleY = isBuildMode ? 0 : Math.sin(wobblePhase) * 2.0;
  const stride = isBuildMode ? 0 : Math.cos(wobblePhase) * 4;

  ctx.save();
  ctx.translate(x, y + wobbleY);
  ctx.scale(dir, 1);

  ctx.strokeStyle = COLORS.ink;
  ctx.fillStyle = COLORS.paper;
  ctx.lineWidth = 1.6;

  sketchLine(ctx, -6, 4, -8 - stride, 10, 11, 0.4);
  sketchLine(ctx, 5, 4, 7 + stride, 10, 12, 0.4);

  ctx.beginPath();
  ctx.moveTo(-11, 2);
  ctx.lineTo(-4, -7);
  ctx.lineTo(0, -4);
  ctx.lineTo(5, -8);
  ctx.lineTo(12, 0);
  ctx.lineTo(6, 5);
  ctx.lineTo(-8, 5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = COLORS.danger;
  ctx.beginPath();
  ctx.arc(6, -2, 1.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  if (!isBuildMode) {
    ctx.fillStyle = state === 'seek' || state === 'starve' ? COLORS.danger : COLORS.ink;
    ctx.font = 'bold 11px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(getCreatureMark(state, frozen), x, y - 14);
  }
}

function drawDoor(ctx, door, seedsCollected, isBuildMode) {
  const unlocked = !isBuildMode && seedsCollected >= SEEDS_TO_WIN;
  const x = door.x - door.w * 0.5;
  const y = door.y - door.h * 0.5 - 6;

  ctx.strokeStyle = COLORS.ink;
  ctx.fillStyle = unlocked ? COLORS.ink : COLORS.paper;
  ctx.lineWidth = 1.8;

  ctx.beginPath();
  ctx.moveTo(x, y + door.h);
  ctx.lineTo(x, y + 10);
  ctx.arc(door.x, y + 10, door.w * 0.5, Math.PI, 0);
  ctx.lineTo(x + door.w, y + door.h);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (!unlocked) {
    ctx.strokeStyle = COLORS.secondary;
    ctx.lineWidth = 1;
    sketchLine(ctx, x + 5, y + 16, x + door.w - 5, y + 16, 31, 0.4);
    sketchLine(ctx, x + 5, y + 26, x + door.w - 5, y + 26, 32, 0.4);
    sketchLine(ctx, x + 5, y + 36, x + door.w - 5, y + 36, 33, 0.4);
  } else {
    ctx.strokeStyle = COLORS.paper;
    ctx.lineWidth = 1.4;
    sketchLine(ctx, door.x - 4, y + 18, door.x + 4, y + 18, 34, 0.3);
  }

  ctx.fillStyle = unlocked ? COLORS.ink : COLORS.secondary;
  ctx.font = '10px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(unlocked ? 'DOOR OPEN' : `DOOR ${seedsCollected}/${SEEDS_TO_WIN}`, door.x, y - 5);
}

function drawPlayer(ctx, player, gravityFlipped) {
  ctx.save();
  ctx.translate(player.x, player.y);
  if (gravityFlipped) {
    ctx.scale(player.facing * player.squashX, -player.squashY);
  } else {
    ctx.scale(player.facing * player.squashX, player.squashY);
  }

  const hurtFlash = player.hurtCooldown > 0 && Math.floor(player.hurtCooldown * 12) % 2 === 0;
  const strokeCol = hurtFlash ? COLORS.danger : COLORS.ink;
  const legStep = player.grounded && Math.abs(player.vx) > 15 ? Math.sin(player.walkPhase) * 3.5 : 0;

  ctx.strokeStyle = strokeCol;
  ctx.fillStyle = COLORS.paper;
  ctx.lineWidth = 1.8;

  sketchLine(ctx, -3, 6, -4 - legStep, 12, 41, 0.3);
  sketchLine(ctx, 3, 6, 4 + legStep, 12, 42, 0.3);

  ctx.beginPath();
  ctx.moveTo(-6, -3);
  ctx.lineTo(6, -3);
  ctx.lineTo(7, 7);
  ctx.lineTo(-7, 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, -7, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  sketchLine(ctx, -8, -10, 8, -10, 43, 0.4);
  sketchLine(ctx, -4, -10, -2, -14, 44, 0.3);
  sketchLine(ctx, -2, -14, 3, -14, 45, 0.3);
  sketchLine(ctx, 3, -14, 4, -10, 46, 0.3);

  ctx.fillStyle = strokeCol;
  ctx.beginPath();
  ctx.arc(2.5, -7, 1.1, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawSpawnMarker(ctx, spawn) {
  ctx.strokeStyle = COLORS.secondary;
  ctx.lineWidth = 1.2;
  ctx.setLineDash([3, 3]);
  ctx.strokeRect(spawn.x - 8, spawn.y - 12, 16, 24);
  ctx.setLineDash([]);
  ctx.fillStyle = COLORS.secondary;
  ctx.font = '9px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.fillText('START', spawn.x, spawn.y - 16);
}

function drawBuildGhost(ctx, buildWorld, uiView, hover) {
  const { col: hoverCol, row: hoverRow } = hover;
  if (hoverCol < 0 || hoverCol >= GRID_COLS || hoverRow < 0 || hoverRow >= GRID_ROWS) return;
  if (uiView.selectedCategory === 'laws' || uiView.selectedCategory === 'rule') return;

  const item = ITEM_CONFIG[uiView.selectedItem];
  if (!item) return;

  const check = getPlacementDeltaCost(buildWorld, uiView.selectedItem, hoverCol, hoverRow);
  const x = hoverCol * TILE_SIZE;
  const y = hoverRow * TILE_SIZE;
  const cx = x + TILE_SIZE * 0.5;
  const cy = y + TILE_SIZE * 0.5;

  ctx.save();
  // Faint preview silhouette inside hover tile
  if (check.valid) {
    ctx.globalAlpha = 0.45;
    if (item.id === 'soil') drawSoilTile(ctx, hoverCol, hoverRow, buildWorld.grid);
    else if (item.id === 'rock') drawRockTile(ctx, hoverCol, hoverRow);
    else if (item.id === 'water') drawWaterTile(ctx, hoverCol, hoverRow, 0);
    else if (item.id === 'sun') drawSun(ctx, cx, cy, 0);
    else if (item.id === 'cloud') drawRainCloud(ctx, cx, cy, 0, false);
    else if (item.id === 'plant') drawPlant(ctx, cx, cy, 1, true, true, true);
    else if (item.id === 'grazer') drawGrazer(ctx, cx, cy, 1, 0, 'wander', false, true);
    else if (item.id === 'hunter') drawHunter(ctx, cx, cy, 1, 0, 'wander', false, true);
    ctx.globalAlpha = 1;
  }

  ctx.strokeStyle = check.valid ? COLORS.ink : COLORS.danger;
  ctx.lineWidth = 1.4;
  ctx.setLineDash([4, 3]);
  ctx.strokeRect(x + 2, y + 2, TILE_SIZE - 4, TILE_SIZE - 4);
  ctx.setLineDash([]);

  const label = check.valid ? `${item.name} (${check.cost} ink)` : check.reason || 'Blocked';
  const labelX = Math.min(CANVAS_WIDTH - 70, Math.max(60, x + 15));
  const labelY = y < 28 ? y + TILE_SIZE + 14 : y - 6;

  ctx.fillStyle = COLORS.paper;
  ctx.fillRect(labelX - 52, labelY - 11, 104, 14);
  ctx.strokeStyle = check.valid ? COLORS.secondary : COLORS.danger;
  ctx.lineWidth = 1;
  ctx.strokeRect(labelX - 52, labelY - 11, 104, 14);

  ctx.fillStyle = check.valid ? COLORS.ink : COLORS.danger;
  ctx.font = '10px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(label, labelX, labelY - 1);
  ctx.restore();
}

function drawPlayGhost(ctx, playWorld, hover) {
  const { col: hoverCol, row: hoverRow } = hover;
  if (hoverCol < 0 || hoverCol >= GRID_COLS || hoverRow < 0 || hoverRow >= GRID_ROWS) return;
  if (!playWorld) return;

  const canAfford = playWorld.inkLeft >= TEMP_PLATFORM_COST;
  const startCol = Math.max(0, hoverCol - 1);
  const endCol = Math.min(GRID_COLS - 1, hoverCol + 1);
  const x = startCol * TILE_SIZE;
  const y = hoverRow * TILE_SIZE + 3;
  const w = (endCol - startCol + 1) * TILE_SIZE;

  ctx.save();
  ctx.strokeStyle = canAfford ? COLORS.ink : COLORS.danger;
  ctx.lineWidth = 1.2;
  ctx.setLineDash([4, 3]);
  ctx.strokeRect(x + 1, y, w - 2, 10);
  ctx.setLineDash([]);

  ctx.fillStyle = canAfford ? COLORS.secondary : COLORS.danger;
  ctx.font = '10px ui-monospace, monospace';
  ctx.textAlign = 'center';
  const label = canAfford ? `Draw · ${TEMP_PLATFORM_COST} ink` : 'Low ink';
  ctx.fillText(label, x + w * 0.5, y > 18 ? y - 4 : y + 22);
  ctx.restore();
}

export function renderWorld(ctx, { buildWorld, playWorld, uiView, hover, placePulse, timeSec }) {
  const isPlay = uiView.mode === 'play' && playWorld;
  const grid = isPlay ? playWorld.grid : buildWorld.grid;

  ctx.save();

  if (isPlay && playWorld.effects.cameraTrauma > 0) {
    const t = playWorld.effects.cameraTrauma;
    const shake = t * t * 9;
    ctx.translate(Math.sin(timeSec * 47) * shake, Math.cos(timeSec * 53) * shake);
  }

  drawPaperGrid(ctx, !isPlay);

  if (isPlay && playWorld.effects.rainTimer > 0) {
    drawGlobalRain(ctx, timeSec);
  }

  const skyList = isPlay ? playWorld.sky : buildWorld.sky;
  for (const s of skyList) {
    const sx = isPlay ? s.x : s.col * TILE_SIZE + TILE_SIZE * 0.5;
    const sy = isPlay ? s.y : s.row * TILE_SIZE + TILE_SIZE * 0.5;
    if (s.type === 'sun') drawSun(ctx, sx, sy, timeSec);
    else if (s.type === 'cloud') drawRainCloud(ctx, sx, sy, timeSec, isPlay);
  }

  for (let r = 0; r < GRID_ROWS; r++) {
    for (let c = 0; c < GRID_COLS; c++) {
      const t = grid[r][c];
      if (t === 'soil') drawSoilTile(ctx, c, r, grid);
      else if (t === 'rock') drawRockTile(ctx, c, r);
      else if (t === 'water') drawWaterTile(ctx, c, r, timeSec);
    }
  }

  if (isPlay) {
    for (const plat of playWorld.tempPlatforms) {
      drawTempPlatform(ctx, plat);
    }
    drawDoor(ctx, playWorld.door, playWorld.seedsCollected, false);

    const frozen = playWorld.effects.freezeTimer > 0;
    for (const p of playWorld.plants) {
      if (!p.alive) continue;
      drawPlant(ctx, p.x, p.y, p.growProgress / 3.0, p.grown, p.nourished, false);
    }
    for (const seed of playWorld.seeds) {
      if (!seed.collected) drawSeed(ctx, seed);
    }
    for (const g of playWorld.grazers) {
      if (!g.alive) continue;
      drawGrazer(ctx, g.x, g.y, g.dir, g.wobblePhase, g.state, frozen, false);
    }
    for (const h of playWorld.hunters) {
      if (!h.alive) continue;
      drawHunter(ctx, h.x, h.y, h.dir, h.wobblePhase, h.state, frozen, false);
    }

    drawPlayer(ctx, playWorld.player, playWorld.effects.gravityFlippedTimer > 0);

    for (const pt of playWorld.effects.inkParticles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.danger ? COLORS.danger : COLORS.ink;
      ctx.fillRect(pt.x, pt.y, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;

    drawPlayGhost(ctx, playWorld, hover);
  } else {
    const { spawn, door } = findSpawnAndDoor(buildWorld.grid);
    drawSpawnMarker(ctx, spawn);
    drawDoor(ctx, door, 0, true);

    for (const item of buildWorld.life) {
      const lx = item.col * TILE_SIZE + TILE_SIZE * 0.5;
      const ly = item.row * TILE_SIZE + TILE_SIZE * 0.5;
      if (item.type === 'plant') drawPlant(ctx, lx, ly, 1, true, true, true);
      else if (item.type === 'grazer') drawGrazer(ctx, lx, ly, 1, 0, 'wander', false, true);
      else if (item.type === 'hunter') drawHunter(ctx, lx, ly, 1, 0, 'wander', false, true);
    }

    drawBuildGhost(ctx, buildWorld, uiView, hover);

    if (placePulse && placePulse.ttl > 0) {
      const pRatio = placePulse.ttl / placePulse.maxTtl;
      const expand = (1 - pRatio) * 6;
      ctx.save();
      ctx.globalAlpha = pRatio;
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(
        placePulse.col * TILE_SIZE - expand,
        placePulse.row * TILE_SIZE - expand,
        TILE_SIZE + expand * 2,
        TILE_SIZE + expand * 2
      );
      ctx.restore();
    }
  }

  ctx.restore();
}
