import {
  GRID_COLS,
  GRID_ROWS,
  ITEM_CONFIG,
  LAWS_CONFIG,
  MAX_INK,
  PLAY_TIME_SECONDS,
  RULE_COST,
  TILE_SIZE,
  WORLD_NAMES
} from '../data/items.js';

export function createEmptyGrid() {
  return Array.from({ length: GRID_ROWS }, () => Array(GRID_COLS).fill(null));
}

export function cloneGrid(grid) {
  return grid.map((row) => [...row]);
}

export function createInitialBuildWorld(worldIndex = 0) {
  return {
    worldName: WORLD_NAMES[worldIndex % WORLD_NAMES.length],
    inkLeft: MAX_INK,
    grid: createEmptyGrid(),
    sky: [],
    life: [],
    laws: {
      lowGravity: false,
      bouncyGround: false,
      slipperyGround: false
    },
    rule: {
      enabled: false,
      when: 'every_15s',
      then: 'rain'
    },
    undoStack: [],
    nextId: 1
  };
}

export function findSpawnAndDoor(grid) {
  let spawn = { col: 2, row: 13 };
  let door = { col: 28, row: 12 };

  // Bottom-up scan per column ensures player spawns under roofs, not on top
  outerSpawn: for (let c = 1; c < GRID_COLS - 2; c++) {
    for (let r = GRID_ROWS - 1; r >= 2; r--) {
      const t = grid[r][c];
      if ((t === 'soil' || t === 'rock') && grid[r - 1][c] === null && grid[r - 2][c] === null) {
        spawn = { col: c, row: r - 1 };
        break outerSpawn;
      }
    }
  }

  outerDoor: for (let c = GRID_COLS - 2; c >= 1; c--) {
    for (let r = GRID_ROWS - 1; r >= 2; r--) {
      const t = grid[r][c];
      if ((t === 'soil' || t === 'rock') && grid[r - 1][c] === null && grid[r - 2][c] === null) {
        door = { col: c, row: r - 1 };
        break outerDoor;
      }
    }
  }

  if (door.col === spawn.col && door.row === spawn.row) {
    door = { col: Math.min(GRID_COLS - 2, spawn.col + 2), row: spawn.row };
  }

  return {
    spawn: {
      x: spawn.col * TILE_SIZE + TILE_SIZE * 0.5,
      y: spawn.row * TILE_SIZE + TILE_SIZE * 0.5
    },
    door: {
      col: door.col,
      row: door.row,
      x: door.col * TILE_SIZE + TILE_SIZE * 0.5,
      y: door.row * TILE_SIZE + TILE_SIZE * 0.5,
      w: 24,
      h: 44
    }
  };
}

export function createPlayWorld(buildWorld) {
  const grid = cloneGrid(buildWorld.grid);
  const { spawn, door } = findSpawnAndDoor(grid);

  const plants = [];
  const grazers = [];
  const hunters = [];

  for (const item of buildWorld.life) {
    const x = item.col * TILE_SIZE + TILE_SIZE * 0.5;
    const y = item.row * TILE_SIZE + TILE_SIZE * 0.5;
    if (item.type === 'plant') {
      plants.push({
        id: item.id,
        col: item.col,
        row: item.row,
        x,
        y,
        growProgress: 0,
        grown: false,
        seedTimer: 0,
        nourished: false,
        alive: true
      });
    } else if (item.type === 'grazer') {
      grazers.push({
        id: item.id,
        x,
        y,
        vx: (Math.random() > 0.5 ? 1 : -1) * 48,
        vy: 0,
        dir: 1,
        state: 'wander',
        hungerTimer: 0,
        eatTimer: 0,
        wobblePhase: Math.random() * Math.PI * 2,
        alive: true
      });
    } else if (item.type === 'hunter') {
      hunters.push({
        id: item.id,
        x,
        y,
        vx: (Math.random() > 0.5 ? 1 : -1) * 65,
        vy: 0,
        dir: 1,
        state: 'wander',
        hungerTimer: 0,
        eatTimer: 0,
        wobblePhase: Math.random() * Math.PI * 2,
        alive: true
      });
    }
  }

  return {
    timeLeft: PLAY_TIME_SECONDS,
    elapsed: 0,
    inkLeft: buildWorld.inkLeft,
    seedsCollected: 0,
    seeds: [],
    tempPlatforms: [],
    grid,
    sky: buildWorld.sky.map((s) => ({
      ...s,
      homeX: s.col * TILE_SIZE + TILE_SIZE * 0.5,
      x: s.col * TILE_SIZE + TILE_SIZE * 0.5,
      y: s.row * TILE_SIZE + TILE_SIZE * 0.5,
      driftDir: 1
    })),
    plants,
    grazers,
    hunters,
    spawn,
    door,
    player: {
      x: spawn.x,
      y: spawn.y,
      vx: 0,
      vy: 0,
      w: 18,
      h: 24,
      facing: 1,
      grounded: false,
      coyoteTicks: 0,
      jumpBufferTicks: 0,
      inWater: false,
      wasInWater: false,
      hurtCooldown: 0,
      squashX: 1,
      squashY: 1,
      walkPhase: 0
    },
    effects: {
      gravityFlippedTimer: 0,
      rainTimer: 0,
      freezeTimer: 0,
      ruleCooldown15: 15.0,
      waterRuleCooldown: 0,
      cameraTrauma: 0,
      inkParticles: []
    },
    tickCount: 0,
    outcome: null
  };
}

export function computeInkBreakdown(buildWorld) {
  let soilCount = 0;
  let rockCount = 0;
  let waterCount = 0;

  for (let r = 0; r < GRID_ROWS; r++) {
    for (let c = 0; c < GRID_COLS; c++) {
      const t = buildWorld.grid[r][c];
      if (t === 'soil') soilCount++;
      else if (t === 'rock') rockCount++;
      else if (t === 'water') waterCount++;
    }
  }

  const landCost =
    Math.ceil(soilCount / ITEM_CONFIG.soil.packSize) * ITEM_CONFIG.soil.cost +
    Math.ceil(rockCount / ITEM_CONFIG.rock.packSize) * ITEM_CONFIG.rock.cost +
    Math.ceil(waterCount / ITEM_CONFIG.water.packSize) * ITEM_CONFIG.water.cost;

  let skyCost = 0;
  for (const s of buildWorld.sky) {
    skyCost += ITEM_CONFIG[s.type].cost;
  }

  let lifeCost = 0;
  for (const l of buildWorld.life) {
    lifeCost += ITEM_CONFIG[l.type].cost;
  }

  let lawsCost = 0;
  for (const law of LAWS_CONFIG) {
    if (buildWorld.laws[law.id]) lawsCost += law.cost;
  }

  const ruleCost = buildWorld.rule.enabled ? RULE_COST : 0;
  const totalSpent = landCost + skyCost + lifeCost + lawsCost + ruleCost;

  return {
    soilCount,
    rockCount,
    waterCount,
    landCost,
    skyCost,
    lifeCost,
    lawsCost,
    ruleCost,
    totalSpent,
    inkLeft: Math.max(0, MAX_INK - totalSpent)
  };
}

export function getLandPackRemainder(counts, type) {
  if (type !== 'soil' && type !== 'rock' && type !== 'water') return 0;
  const count =
    type === 'soil' ? counts.soilCount : type === 'rock' ? counts.rockCount : counts.waterCount;
  const mod = count % 3;
  return mod === 0 ? 0 : 3 - mod;
}

export function getPlacementDeltaCost(buildWorld, itemId, col, row) {
  const item = ITEM_CONFIG[itemId];
  if (!item) return { valid: false, cost: 0, reason: 'Unknown item' };
  if (col < 0 || col >= GRID_COLS || row < 0 || row >= GRID_ROWS) {
    return { valid: false, cost: 0, reason: 'Out of bounds' };
  }

  if (item.category === 'land') {
    if (buildWorld.grid[row][col] === itemId) {
      return { valid: false, cost: 0, reason: 'Same tile' };
    }
    const nextGrid = cloneGrid(buildWorld.grid);
    nextGrid[row][col] = itemId;
    const before = computeInkBreakdown(buildWorld);
    const after = computeInkBreakdown({ ...buildWorld, grid: nextGrid });
    const delta = after.totalSpent - before.totalSpent;
    return {
      valid: after.totalSpent <= MAX_INK,
      cost: Math.max(0, delta),
      reason: after.totalSpent > MAX_INK ? 'Not enough ink' : ''
    };
  }

  if (item.category === 'sky') {
    if (buildWorld.sky.some((s) => s.col === col && s.row === row)) {
      return { valid: false, cost: 0, reason: 'Tile occupied' };
    }
    const before = computeInkBreakdown(buildWorld);
    return {
      valid: before.inkLeft >= item.cost,
      cost: item.cost,
      reason: before.inkLeft < item.cost ? 'Not enough ink' : ''
    };
  }

  if (item.category === 'life') {
    if (buildWorld.grid[row][col] !== null) {
      return { valid: false, cost: 0, reason: 'Blocked by terrain' };
    }
    if (buildWorld.life.some((l) => l.col === col && l.row === row)) {
      return { valid: false, cost: 0, reason: 'Tile occupied' };
    }
    const before = computeInkBreakdown(buildWorld);
    return {
      valid: before.inkLeft >= item.cost,
      cost: item.cost,
      reason: before.inkLeft < item.cost ? 'Not enough ink' : ''
    };
  }

  return { valid: false, cost: 0, reason: '' };
}

function createSnapshot(buildWorld) {
  return {
    grid: cloneGrid(buildWorld.grid),
    sky: buildWorld.sky.map((s) => ({ ...s })),
    life: buildWorld.life.map((l) => ({ ...l })),
    laws: { ...buildWorld.laws },
    rule: { ...buildWorld.rule }
  };
}

function pushUndoSnapshot(buildWorld) {
  const stack = [...buildWorld.undoStack, createSnapshot(buildWorld)];
  if (stack.length > 40) stack.shift();
  return stack;
}

export function placeItemAt(buildWorld, itemId, col, row, recordUndo = true) {
  const check = getPlacementDeltaCost(buildWorld, itemId, col, row);
  if (!check.valid) {
    return { changed: false, insufficientInk: check.reason === 'Not enough ink', world: buildWorld };
  }

  const item = ITEM_CONFIG[itemId];
  const undoStack = recordUndo ? pushUndoSnapshot(buildWorld) : buildWorld.undoStack;
  const next = { ...buildWorld, undoStack };

  if (item.category === 'land') {
    const nextGrid = cloneGrid(buildWorld.grid);
    nextGrid[row][col] = itemId;
    next.grid = nextGrid;
  } else if (item.category === 'sky') {
    next.sky = [...buildWorld.sky, { id: `sky_${buildWorld.nextId}`, type: itemId, col, row }];
    next.nextId = buildWorld.nextId + 1;
  } else if (item.category === 'life') {
    next.life = [...buildWorld.life, { id: `life_${buildWorld.nextId}`, type: itemId, col, row }];
    next.nextId = buildWorld.nextId + 1;
  }

  next.inkLeft = computeInkBreakdown(next).inkLeft;
  return { changed: true, insufficientInk: false, world: next };
}

export function eraseAt(buildWorld, col, row, recordUndo = true) {
  if (col < 0 || col >= GRID_COLS || row < 0 || row >= GRID_ROWS) {
    return { changed: false, world: buildWorld };
  }

  const hasLife = buildWorld.life.some((l) => l.col === col && l.row === row);
  const hasSky = buildWorld.sky.some((s) => s.col === col && s.row === row);
  const hasTile = buildWorld.grid[row][col] !== null;
  if (!hasLife && !hasSky && !hasTile) {
    return { changed: false, world: buildWorld };
  }

  const undoStack = recordUndo ? pushUndoSnapshot(buildWorld) : buildWorld.undoStack;
  const next = { ...buildWorld, undoStack };

  if (hasLife) {
    next.life = buildWorld.life.filter((l) => !(l.col === col && l.row === row));
  } else if (hasSky) {
    next.sky = buildWorld.sky.filter((s) => !(s.col === col && s.row === row));
  } else {
    const nextGrid = cloneGrid(buildWorld.grid);
    nextGrid[row][col] = null;
    next.grid = nextGrid;
  }

  next.inkLeft = computeInkBreakdown(next).inkLeft;
  return { changed: true, world: next };
}

export function toggleLaw(buildWorld, lawId) {
  const law = LAWS_CONFIG.find((l) => l.id === lawId);
  if (!law) return { changed: false, insufficientInk: false, world: buildWorld };

  const enabling = !buildWorld.laws[lawId];
  if (enabling && buildWorld.inkLeft < law.cost) {
    return { changed: false, insufficientInk: true, world: buildWorld };
  }

  const next = {
    ...buildWorld,
    undoStack: pushUndoSnapshot(buildWorld),
    laws: { ...buildWorld.laws, [lawId]: enabling }
  };
  next.inkLeft = computeInkBreakdown(next).inkLeft;
  return { changed: true, insufficientInk: false, world: next };
}

export function toggleRuleEnabled(buildWorld) {
  const enabling = !buildWorld.rule.enabled;
  if (enabling && buildWorld.inkLeft < RULE_COST) {
    return { changed: false, insufficientInk: true, world: buildWorld };
  }

  const next = {
    ...buildWorld,
    undoStack: pushUndoSnapshot(buildWorld),
    rule: { ...buildWorld.rule, enabled: enabling }
  };
  next.inkLeft = computeInkBreakdown(next).inkLeft;
  return { changed: true, insufficientInk: false, world: next };
}

export function undoBuild(buildWorld) {
  if (buildWorld.undoStack.length === 0) return buildWorld;
  const last = buildWorld.undoStack[buildWorld.undoStack.length - 1];
  const next = {
    ...buildWorld,
    grid: cloneGrid(last.grid),
    sky: last.sky.map((s) => ({ ...s })),
    life: last.life.map((l) => ({ ...l })),
    laws: { ...last.laws },
    rule: { ...last.rule },
    undoStack: buildWorld.undoStack.slice(0, -1)
  };
  next.inkLeft = computeInkBreakdown(next).inkLeft;
  return next;
}

export function clearWorld(buildWorld) {
  return {
    ...buildWorld,
    undoStack: pushUndoSnapshot(buildWorld),
    grid: createEmptyGrid(),
    sky: [],
    life: [],
    laws: { lowGravity: false, bouncyGround: false, slipperyGround: false },
    rule: { ...buildWorld.rule, enabled: false },
    inkLeft: MAX_INK
  };
}

export function loadWorldBlueprint(buildWorld, blueprint) {
  const grid = createEmptyGrid();
  for (const t of blueprint.tiles) {
    if (t.row >= 0 && t.row < GRID_ROWS && t.col >= 0 && t.col < GRID_COLS) {
      grid[t.row][t.col] = t.type;
    }
  }
  const next = {
    ...buildWorld,
    worldName: blueprint.name || buildWorld.worldName,
    grid,
    sky: blueprint.sky.map((s) => ({ ...s })),
    life: blueprint.life.map((l) => ({ ...l })),
    laws: { ...blueprint.laws },
    rule: { ...blueprint.rule },
    undoStack: [],
    nextId: 20
  };
  next.inkLeft = computeInkBreakdown(next).inkLeft;
  return next;
}

export function validateCanBreatheLife(buildWorld) {
  const breakdown = computeInkBreakdown(buildWorld);
  const hasTerrain = breakdown.soilCount + breakdown.rockCount > 0;
  const plantCount = buildWorld.life.filter((l) => l.type === 'plant').length;

  if (!hasTerrain && plantCount < 3) {
    return { ok: false, message: 'Sketch some Soil or Rock and at least 3 Plants first.' };
  }
  if (!hasTerrain) {
    return { ok: false, message: 'Add at least 1 Soil or Rock tile to stand on.' };
  }
  if (plantCount < 3) {
    return { ok: false, message: `Need at least 3 Plants (${plantCount}/3 placed).` };
  }
  return { ok: true, message: '' };
}

// --- Play-mode Player Rules ("WHEN ___ THEN ___") ---

export function spawnInkBurst(play, x, y, count = 8, isDanger = false) {
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
    const speed = 35 + Math.random() * 65;
    play.effects.inkParticles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.35 + Math.random() * 0.25,
      maxLife: 0.6,
      size: 2 + Math.random() * 2,
      danger: isDanger
    });
  }
}

export function firePlayerRule(play, buildWorld, callbacks) {
  if (!buildWorld.rule.enabled) return;
  const action = buildWorld.rule.then;

  if (action === 'flip_gravity') {
    play.effects.gravityFlippedTimer = 5.0;
    callbacks?.onMarginNote?.('Rule fired: Gravity flipped for 5s');
  } else if (action === 'rain') {
    play.effects.rainTimer = 5.0;
    callbacks?.onMarginNote?.('Rule fired: Sudden rain for 5s');
  } else if (action === 'freeze_creatures') {
    play.effects.freezeTimer = 3.0;
    callbacks?.onMarginNote?.('Rule fired: Creatures frozen for 3s');
  } else if (action === 'grow_plants') {
    for (const p of play.plants) {
      if (p.alive) {
        p.growProgress = 3.0;
        p.grown = true;
      }
    }
    callbacks?.onMarginNote?.('Rule fired: All plants grown');
  }

  play.effects.cameraTrauma = Math.min(1, play.effects.cameraTrauma + 0.18);
  callbacks?.onSound?.('rule');
}

export function stepRules(play, buildWorld, dt, callbacks) {
  if (play.effects.gravityFlippedTimer > 0) {
    play.effects.gravityFlippedTimer = Math.max(0, play.effects.gravityFlippedTimer - dt);
  }
  if (play.effects.rainTimer > 0) {
    play.effects.rainTimer = Math.max(0, play.effects.rainTimer - dt);
  }
  if (play.effects.freezeTimer > 0) {
    play.effects.freezeTimer = Math.max(0, play.effects.freezeTimer - dt);
  }
  if (play.effects.waterRuleCooldown > 0) {
    play.effects.waterRuleCooldown = Math.max(0, play.effects.waterRuleCooldown - dt);
  }

  for (let i = play.tempPlatforms.length - 1; i >= 0; i--) {
    play.tempPlatforms[i].ttl -= dt;
    if (play.tempPlatforms[i].ttl <= 0) {
      play.tempPlatforms.splice(i, 1);
    }
  }

  play.effects.cameraTrauma = Math.max(0, play.effects.cameraTrauma - dt * 1.8);
  for (let i = play.effects.inkParticles.length - 1; i >= 0; i--) {
    const pt = play.effects.inkParticles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.life -= dt;
    if (pt.life <= 0) {
      play.effects.inkParticles.splice(i, 1);
    }
  }

  if (buildWorld.rule.enabled && buildWorld.rule.when === 'every_15s') {
    play.effects.ruleCooldown15 -= dt;
    if (play.effects.ruleCooldown15 <= 0) {
      play.effects.ruleCooldown15 += 15.0;
      firePlayerRule(play, buildWorld, callbacks);
    }
  }
}
