// EMBERFALL — every tuning number, colour and balance constant in one place.
// The playfield is a fixed 1280x720 logical viewport; the world itself is bigger
// (WORLD_W x WORLD_H) and the camera scrolls inside it, so no rule below depends
// on the browser window size.

export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 2560, height: 1800 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display rate. */
export const STEP = 1 / 60;

/** One full day (day + night) in seconds of play. Day is long and safe; night is short and hungry. */
export const DAY_LENGTH = 150;
export const NIGHT_LENGTH = 90;

export const PLAYER = {
  radius: 16,
  speed: 210,
  rainSpeedFactor: 0.85,
  maxHealth: 100,
  maxHunger: 100,
  hungerDrainPerSec: 0.55,
  starveDamagePerSec: 2.5,
  coldDamagePerSec: 1.6,
  coldSafeRadius: 170,
  attackDamage: 34,
  attackRange: 62,
  attackCooldown: 0.42,
  gatherRange: 74,
  gatherTime: 0.55,
  invulnerable: 0.8,
};

export const NODES = {
  tree: { hp: 3, yield: 'wood', amount: 2, radius: 26, color: '#3f7d3a' },
  rock: { hp: 4, yield: 'stone', amount: 2, radius: 24, color: '#8d9299' },
  bush: { hp: 2, yield: 'berries', amount: 3, radius: 22, color: '#7a4a8f' },
  iron: { hp: 6, yield: 'iron', amount: 2, radius: 24, color: '#b0703a', needsAxe: 'stone' },
};

/** Creature types: name, health, speed, damage, when they hunt, how they look. */
export const CREATURES = {
  wolf: { hp: 40, speed: 132, damage: 9, radius: 15, nightOnly: true, color: '#6b7280', score: 1 },
  stalker: { hp: 70, speed: 96, damage: 16, radius: 19, nightOnly: true, color: '#4c1d95', score: 3 },
  crow: { hp: 26, speed: 178, damage: 6, radius: 12, nightOnly: false, stormOnly: true, color: '#1f2937', score: 2 },
};

/** Rain: chance per second to start, how long it lasts, torch dimming, movement slow. */
export const WEATHER = {
  rainChancePerSec: 0.012,
  rainMinSec: 25,
  rainMaxSec: 55,
  torchDim: 0.45,
  moveFactor: 0.85,
  stormChance: 0.35,
};

export const LIGHT = {
  dayRadius: 900,
  nightBaseRadius: 150,
  torchRadius: 260,
  campfireRadius: 320,
  shelterRadius: 200,
};

export const PALETTE = {
  grassDay: '#6da34a',
  grassDay2: '#679e4b',
  grassNight: '#2c3d33',
  grassNight2: '#2a382f',
  dirt: '#8a6b46',
  dirtDark: '#6b5136',
  water: '#3d7ea6',
  wood: '#7a5230',
  woodDark: '#5d3d22',
  woodLight: '#a67c52',
  stone: '#9aa0a8',
  leaf: '#2f6b2a',
  leafLight: '#4c8a35',
  berry: '#c94f7c',
  iron: '#c98a4b',
  fire: '#ff9d2e',
  fireCore: '#ffd23e',
  ember: '#ff5a2e',
  player: '#e8b04b',
  playerDark: '#8a5a2e',
  wolf: '#7d8590',
  stalker: '#6d28d9',
  crow: '#111827',
  hudFrame: '#5d3d22',
  hudPanel: '#2b1d12',
  hudText: '#ffe9b0',
  hudMuted: '#c9a86a',
  health: '#e5484d',
  hunger: '#f2a541',
  nightTint: 'rgba(8, 12, 40, 0.55)',
  duskTint: 'rgba(120, 50, 20, 0.22)',
  dawnTint: 'rgba(255, 180, 90, 0.12)',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
export const FONT_PIXEL = '"Courier New", monospace';

/** Where the best survival time is kept between visits (this browser only). */
export const BEST_KEY = 'emberfall.best-days';
