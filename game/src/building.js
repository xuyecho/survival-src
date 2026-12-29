// Building in EMBERFALL: press B (or the Build button) and the build menu
// opens; pick a structure, then click the ground to place it. Walls and the
// shelter are solid; the campfire burns wood for light, warmth and cooking.

import { makeStructure, addPopup, say } from './world.js';

/** The build menu: the placeable structures, in menu order. */
export const BUILDABLES = [
  { kind: 'campfire', name: 'Campfire', icon: '🔥', cost: { wood: 5, stone: 3 }, desc: 'Light + warmth + cooking' },
  { kind: 'wall', name: 'Wood Wall', icon: '🧱', cost: { wood: 4 }, desc: 'Blocks wolves (120 HP)' },
  { kind: 'stonewall', name: 'Stone Wall', icon: '🪨', cost: { stone: 3 }, desc: 'Tough barrier (220 HP)' },
  { kind: 'ironwall', name: 'Iron Wall', icon: '🛡️', cost: { iron: 3 }, desc: 'Nearly unbreakable (340 HP)' },
  { kind: 'shelter', name: 'Shelter', icon: '🏕️', cost: { wood: 10, stone: 5 }, desc: 'Warmth + safety at night' },
];

/** Can the player afford this structure right now? */
export function canBuild(state, item) {
  for (const [res, n] of Object.entries(item.cost)) {
    if ((state.inventory[res] || 0) < n) return false;
  }
  return true;
}

/** Is this spot free to build on (no node, structure or pond in the way)? */
export function spotFree(state, x, y, kind) {
  const half = kind === 'shelter' ? 52 : 30;
  for (const n of state.nodes) {
    if (Math.hypot(n.x - x, n.y - y) < n.radius + half) return false;
  }
  for (const s of state.structures) {
    if (Math.hypot(s.x - x, s.y - y) < half + 50) return false;
  }
  if (state.pond && Math.hypot(state.pond.x - x, state.pond.y - y) < state.pond.radius + half) return false;
  if (Math.hypot(state.player.x - x, state.player.y - y) < half + 24) return false;
  return true;
}

/** Place the structure, pay its cost, and count it. Returns the structure or null. */
export function placeStructure(state, kind, x, y) {
  const item = BUILDABLES.find((b) => b.kind === kind);
  if (!item || !canBuild(state, item) || !spotFree(state, x, y, kind)) return null;
  for (const [res, n] of Object.entries(item.cost)) {
    state.inventory[res] -= n;
  }
  const s = makeStructure(kind, x, y);
  state.structures.push(s);
  state.built += 1;
  addPopup(state, x, y - 40, `${item.icon} ${item.name} built!`, '#ffd23e');
  say(state, `${item.name} built — ${item.desc}`, 3);
  return s;
}

/** Burn one wood per 20 seconds of campfire light; an unfuelled fire goes out. */
export function burnCampfires(state, dt) {
  for (const s of state.structures) {
    if (s.kind !== 'campfire' || !s.lit) continue;
    s.fuel -= dt;
    if (s.fuel <= 0) {
      if (state.inventory.wood > 0) {
        state.inventory.wood -= 1;
        s.fuel = 20;
        addPopup(state, s.x, s.y - 30, '🔥 +1 Wood fuel', '#ff9d2e');
      } else {
        s.lit = false;
        say(state, 'Your campfire went out — feed it wood!', 3);
      }
    }
  }
}

/** Wolves gnaw at walls that stand between them and the player. */
export function gnawWalls(state, dt) {
  for (const c of state.creatures) {
    for (const s of state.structures) {
      if (s.kind === 'campfire') continue;
      const half = s.kind === 'shelter' ? 46 : 24;
      if (Math.abs(c.x - s.x) < half + c.radius + 4 && Math.abs(c.y - s.y) < half + c.radius + 4) {
        s.hp -= c.damage * 0.4 * dt;
        if (s.hp <= 0) {
          const index = state.structures.indexOf(s);
          if (index >= 0) state.structures.splice(index, 1);
          addPopup(state, s.x, s.y - 30, '💥 Wall destroyed!', '#ff6b5e');
        }
      }
    }
  }
}
