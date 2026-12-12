export const COLORS = {
  paper: '#F4F1EA',
  ink: '#1C1C1A',
  secondary: '#8A867D',
  danger: '#B5432A'
};

export const GRID_COLS = 32;
export const GRID_ROWS = 18;
export const TILE_SIZE = 30;
export const CANVAS_WIDTH = GRID_COLS * TILE_SIZE; // 960
export const CANVAS_HEIGHT = GRID_ROWS * TILE_SIZE; // 540

export const MAX_INK = 100;
export const PLAY_TIME_SECONDS = 90;
export const SEEDS_TO_WIN = 3;
export const TEMP_PLATFORM_TILES = 3;
export const TEMP_PLATFORM_COST = 4;
export const TEMP_PLATFORM_DURATION = 5.0;

export const CATEGORIES = [
  { id: 'land', label: 'Land' },
  { id: 'sky', label: 'Sky' },
  { id: 'life', label: 'Life' },
  { id: 'laws', label: 'Laws' },
  { id: 'rule', label: 'Rule' }
];

export const ITEM_CONFIG = {
  soil: {
    id: 'soil',
    category: 'land',
    name: 'Soil',
    cost: 1,
    packSize: 3,
    costLabel: '1 ink / 3 tiles',
    hint: 'Firm loam for walking and rooting plants.'
  },
  rock: {
    id: 'rock',
    category: 'land',
    name: 'Rock',
    cost: 1,
    packSize: 3,
    costLabel: '1 ink / 3 tiles',
    hint: 'Hard stone walls, ledges, and basins.'
  },
  water: {
    id: 'water',
    category: 'land',
    name: 'Water',
    cost: 2,
    packSize: 3,
    costLabel: '2 ink / 3 tiles',
    hint: 'Slows movement; nourishes plants within 4 tiles.'
  },
  sun: {
    id: 'sun',
    category: 'sky',
    name: 'Sun',
    cost: 8,
    packSize: 1,
    costLabel: '8 ink',
    hint: 'Required for any plant in the world to grow.'
  },
  cloud: {
    id: 'cloud',
    category: 'sky',
    name: 'Rain cloud',
    cost: 6,
    packSize: 1,
    costLabel: '6 ink',
    hint: 'Waters plants beneath it across a 5-tile span.'
  },
  plant: {
    id: 'plant',
    category: 'life',
    name: 'Plant',
    cost: 3,
    packSize: 1,
    costLabel: '3 ink',
    hint: 'Grows with sun + water, drops 1 seed every 12s.'
  },
  grazer: {
    id: 'grazer',
    category: 'life',
    name: 'Grazer',
    cost: 6,
    packSize: 1,
    costLabel: '6 ink',
    hint: 'Seeks and eats plants; starves after 20s without food.'
  },
  hunter: {
    id: 'hunter',
    category: 'life',
    name: 'Hunter',
    cost: 10,
    packSize: 1,
    costLabel: '10 ink',
    hint: 'Chases grazers or you if closer (-10s on hit).'
  }
};

export const LAWS_CONFIG = [
  {
    id: 'lowGravity',
    name: 'Low gravity',
    cost: 8,
    hint: 'Halves gravity for long, floating leaps.'
  },
  {
    id: 'bouncyGround',
    name: 'Bouncy ground',
    cost: 8,
    hint: 'Landing rebounds you upward automatically.'
  },
  {
    id: 'slipperyGround',
    name: 'Slippery ground',
    cost: 8,
    hint: 'Reduces ground friction so steps glide.'
  }
];

export const RULE_COST = 12;

export const RULE_WHEN_OPTIONS = [
  { id: 'every_15s', label: 'every 15s' },
  { id: 'player_water', label: 'player touches water' },
  { id: 'grazer_dies', label: 'a grazer dies' }
];

export const RULE_THEN_OPTIONS = [
  { id: 'flip_gravity', label: 'flip gravity for 5s' },
  { id: 'rain', label: 'rain for 5s' },
  { id: 'freeze_creatures', label: 'freeze creatures for 3s' },
  { id: 'grow_plants', label: 'grow all plants' }
];

export const PHYSICS_DEFAULTS = {
  gravity: 1080,
  lowGravityFactor: 0.48,
  jumpSpeed: 425,
  moveAccel: 1850,
  airControl: 0.72,
  maxSpeedX: 215,
  normalFriction: 0.80,
  slipperyFriction: 0.965,
  normalBounce: 0,
  bouncyGroundBounce: 0.74,
  waterSpeedMultiplier: 0.54,
  maxFallSpeed: 640
};

export const WORLD_NAMES = [
  'Folio I: Fern Basin',
  'Folio II: Chalk Ridge',
  'Folio III: Reed Hollow',
  'Folio IV: Moss Terrace',
  'Folio V: Briar Shelf',
  'Folio VI: Sedge Crossing'
];

export function createSampleWorldBlueprint() {
  const tiles = [];

  for (let c = 1; c <= 9; c++) {
    tiles.push({ col: c, row: 14, type: 'soil' });
  }
  for (let c = 10; c <= 12; c++) {
    tiles.push({ col: c, row: 14, type: 'water' });
    tiles.push({ col: c, row: 15, type: 'rock' });
  }
  for (let c = 13; c <= 19; c++) {
    tiles.push({ col: c, row: 14, type: 'soil' });
  }
  for (let c = 20; c <= 22; c++) {
    tiles.push({ col: c, row: 13, type: 'rock' });
  }
  for (let c = 25; c <= 29; c++) {
    tiles.push({ col: c, row: 12, type: 'soil' });
  }

  return {
    name: 'Folio I: Fern Basin',
    tiles,
    sky: [
      { id: 'sky_1', type: 'sun', col: 25, row: 3 },
      { id: 'sky_2', type: 'cloud', col: 27, row: 4 }
    ],
    life: [
      { id: 'life_1', type: 'plant', col: 7, row: 13 },
      { id: 'life_2', type: 'plant', col: 8, row: 13 },
      { id: 'life_3', type: 'plant', col: 14, row: 13 },
      { id: 'life_4', type: 'plant', col: 15, row: 13 },
      { id: 'life_5', type: 'plant', col: 26, row: 11 },
      { id: 'life_6', type: 'grazer', col: 17, row: 13 }
    ],
    laws: {
      lowGravity: false,
      bouncyGround: false,
      slipperyGround: false
    },
    rule: {
      enabled: false,
      when: 'every_15s',
      then: 'rain'
    }
  };
}
