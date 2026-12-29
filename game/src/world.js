// The world of EMBERFALL: seeded terrain, gatherable nodes, built structures,
// the player, and the shared game state every other system reads and writes.
// Nothing here draws; render.js paints what this file owns.

import { WORLD, NODES, PLAYER, DAY_LENGTH, NIGHT_LENGTH } from './config.js';

export const EVENT_NONE = 0;
export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_PICKUP = 4;
export const EVENT_CRAFT = 8;

let nodeId = 0;

/** One gatherable node: a tree, rock, berry bush or iron vein. */
export function makeNode(kind, x, y, rng) {
  const def = NODES[kind];
  return {
    id: nodeId += 1,
    kind,
    x,
    y,
    radius: def.radius,
    hp: def.hp,
    maxHp: def.hp,
    sway: rng.range(0, Math.PI * 2),
    variant: rng.int(0, 2),
  };
}

/** One built structure: campfire, wall or shelter, placed by the player. */
export function makeStructure(kind, x, y) {
  return {
    kind,
    x,
    y,
    hp: kind === 'wall' ? 120 : kind === 'stonewall' ? 220 : kind === 'ironwall' ? 340 : 80,
    maxHp: kind === 'wall' ? 120 : kind === 'stonewall' ? 220 : kind === 'ironwall' ? 340 : 80,
    lit: kind === 'campfire',
    fuel: kind === 'campfire' ? 60 : 0,
  };
}

/** A fresh, empty state object; createWorld fills it. */
export function blankState() {
  return {
    time: 0,
    day: 1,
    player: {
      x: WORLD.width / 2,
      y: WORLD.height / 2,
      vx: 0,
      vy: 0,
      facing: 1,
      health: PLAYER.maxHealth,
      hunger: PLAYER.maxHunger,
      attackTimer: 0,
      gatherTimer: 0,
      gatherTarget: null,
      invuln: 0,
      swing: 0,
      dead: false,
    },
    inventory: { wood: 0, stone: 0, berries: 0, iron: 0, cooked: 0, torch: 0 },
    tools: { axe: 'none', torchLit: false },
    nodes: [],
    structures: [],
    creatures: [],
    popups: [],
    particles: [],
    rain: { active: false, timer: 0, intensity: 0, storm: false },
    kills: 0,
    gathered: 0,
    crafted: 0,
    built: 0,
    cooked: 0,
    message: '',
    messageTimer: 0,
    danger: null,
    gameOver: false,
    won: false,
  };
}

/**
 * Create the world: a seeded scatter of trees, rocks, bushes and iron veins,
 * a pond, and the player starting beside a fallen log at the centre clearing.
 */
export function createWorld(rng) {
  nodeId = 0; // ids restart with the world, so one seed always grows one world.
  const state = blankState();
  const cx = WORLD.width / 2;
  const cy = WORLD.height / 2;
  const pond = { x: cx - 620, y: cy + 420, radius: 190 };

  function clearOfPond(x, y, r) {
    const dx = x - pond.x;
    const dy = y - pond.y;
    return Math.hypot(dx, dy) > pond.radius + r + 30;
  }
  function clearOfCentre(x, y, r) {
    return Math.hypot(x - cx, y - cy) > 130 + r;
  }

  function scatter(kind, count) {
    let placed = 0;
    let guard = 0;
    while (placed < count && guard < count * 40) {
      guard += 1;
      const x = rng.range(90, WORLD.width - 90);
      const y = rng.range(90, WORLD.height - 90);
      if (!clearOfPond(x, y, 40) || !clearOfCentre(x, y, 40)) continue;
      let clash = false;
      for (const n of state.nodes) {
        if (Math.hypot(n.x - x, n.y - y) < n.radius + 46) { clash = true; break; }
      }
      if (clash) continue;
      state.nodes.push(makeNode(kind, x, y, rng));
      placed += 1;
    }
  }

  scatter('tree', 64);
  scatter('rock', 30);
  scatter('bush', 26);
  scatter('iron', 12);
  // A few guaranteed starter nodes right around the centre clearing.
  state.nodes.push(makeNode('tree', cx + 130, cy - 60, rng));
  state.nodes.push(makeNode('tree', cx - 150, cy + 40, rng));
  state.nodes.push(makeNode('rock', cx + 90, cy + 130, rng));
  state.nodes.push(makeNode('bush', cx - 110, cy - 120, rng));
  state.nodes.push(makeNode('bush', cx + 170, cy + 60, rng));
  state.pond = pond;
  return state;
}

/** Distance from a point to the nearest node of any kind, for the autopilot. */
export function nearestNode(state, x, y, kinds) {
  let best = null;
  let bestD = Infinity;
  for (const n of state.nodes) {
    if (kinds && !kinds.includes(n.kind)) continue;
    const d = Math.hypot(n.x - x, n.y - y);
    if (d < bestD) { bestD = d; best = n; }
  }
  return best;
}

/** Is this point inside any structure's solid footprint (walls block movement)? */
export function hitsStructure(state, x, y, radius) {
  for (const s of state.structures) {
    if (s.kind === 'campfire') continue;
    const half = s.kind === 'shelter' ? 46 : 24;
    if (Math.abs(x - s.x) < half + radius && Math.abs(y - s.y) < half + radius) return s;
  }
  return null;
}

/** Is the player warm right now: near a lit campfire, a lit torch, or inside a shelter? */
export function isWarm(state) {
  const p = state.player;
  for (const s of state.structures) {
    const r = s.kind === 'campfire' ? 190 : s.kind === 'shelter' ? 130 : 0;
    if (r > 0 && Math.hypot(s.x - p.x, s.y - p.y) < r) return true;
  }
  return state.tools.torchLit && !state.rain.active;
}

/** Add a floating popup ("+2 Wood") above a world position. */
export function addPopup(state, x, y, text, color) {
  state.popups.push({ x, y, text, color: color || '#ffe9b0', life: 1.1, maxLife: 1.1 });
  if (state.popups.length > 24) state.popups.shift();
}

/** Burst of small particles (leaves, chips, sparks, embers). */
export function burst(state, x, y, color, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const v = (speed || 90) * (0.4 + Math.random() * 0.8);
    state.particles.push({
      x, y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - 30,
      life: 0.5 + Math.random() * 0.5,
      maxLife: 1,
      color,
      size: 2 + Math.random() * 3,
    });
  }
  if (state.particles.length > 300) state.particles.splice(0, state.particles.length - 300);
}

/** Show a short message in the HUD's message line. */
export function say(state, text, seconds) {
  state.message = text;
  state.messageTimer = seconds || 3;
}
