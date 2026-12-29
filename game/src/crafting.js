// Crafting in EMBERFALL: ten recipes that turn what you gathered into tools,
// fire, food and walls. Every recipe answers a danger: axes gather faster,
// campfires cook and warm, torches push the night back, walls hold the wolves.

import { addPopup, say } from './world.js';

/**
 * The recipe book. cost is paid from the inventory; needs names a tool or a
 * nearby campfire the recipe requires; effect is applied on craft.
 */
export const RECIPES = [
  { id: 'axe-wood', name: 'Wooden Axe', icon: '🪓', cost: { wood: 3 }, desc: 'Chop 60% faster', apply: (s) => { s.tools.axe = 'wood'; } },
  { id: 'axe-stone', name: 'Stone Axe', icon: '⛏️', cost: { wood: 2, stone: 2 }, desc: 'Chop 120% faster, mines iron', apply: (s) => { s.tools.axe = 'stone'; } },
  { id: 'axe-iron', name: 'Iron Axe', icon: '⚒️', cost: { wood: 2, iron: 2 }, desc: 'Chop 200% faster, +14 attack', apply: (s) => { s.tools.axe = 'iron'; } },
  { id: 'campfire', name: 'Campfire', icon: '🔥', cost: { wood: 5, stone: 3 }, desc: 'Light, warmth, cooking', place: 'campfire' },
  { id: 'torch', name: 'Torch', icon: '🕯️', cost: { wood: 2 }, desc: 'Carry light into the night', apply: (s) => { s.inventory.torch += 1; } },
  { id: 'wall-wood', name: 'Wood Wall', icon: '🧱', cost: { wood: 4 }, desc: 'Blocks wolves', place: 'wall' },
  { id: 'wall-stone', name: 'Stone Wall', icon: '🪨', cost: { stone: 3 }, desc: 'Tough wolf barrier', place: 'stonewall' },
  { id: 'wall-iron', name: 'Iron Wall', icon: '🛡️', cost: { iron: 3 }, desc: 'Nearly unbreakable', place: 'ironwall' },
  { id: 'shelter', name: 'Shelter', icon: '🏕️', cost: { wood: 10, stone: 5 }, desc: 'Warmth + safety at night', place: 'shelter' },
  { id: 'cook', name: 'Cook Berries', icon: '🍲', cost: { berries: 1 }, desc: '+25 hunger, +5 health', needsFire: true, apply: (s) => { s.inventory.cooked += 1; s.cooked += 1; } },
];

/** Can the player afford this recipe (and stand by fire, when it needs fire)? */
export function canCraft(state, recipe) {
  for (const [item, n] of Object.entries(recipe.cost)) {
    if ((state.inventory[item] || 0) < n) return false;
  }
  if (recipe.needsFire && !nearFire(state)) return false;
  if (recipe.id === 'axe-wood' && state.tools.axe !== 'none') return false;
  if (recipe.id === 'axe-stone' && (state.tools.axe === 'stone' || state.tools.axe === 'iron')) return false;
  if (recipe.id === 'axe-iron' && state.tools.axe === 'iron') return false;
  return true;
}

/** Is a lit campfire within cooking range of the player? */
export function nearFire(state) {
  for (const s of state.structures) {
    if (s.kind === 'campfire' && s.lit && Math.hypot(s.x - state.player.x, s.y - state.player.y) < 170) return true;
  }
  return false;
}

/** Pay the cost and apply the recipe. Returns the placed kind for build recipes. */
export function craft(state, recipe) {
  if (!canCraft(state, recipe)) return null;
  for (const [item, n] of Object.entries(recipe.cost)) {
    state.inventory[item] -= n;
  }
  state.crafted += 1;
  if (recipe.apply) recipe.apply(state);
  const p = state.player;
  addPopup(state, p.x, p.y - 30, `${recipe.icon} ${recipe.name}!`, '#ffd23e');
  say(state, `Crafted ${recipe.name} — ${recipe.desc}`, 3);
  return recipe.place || null;
}

/** Eat raw berries (+10 hunger) or a cooked meal (+25 hunger, +5 health). */
export function eat(state, kind) {
  const p = state.player;
  if (kind === 'cooked' && state.inventory.cooked > 0) {
    state.inventory.cooked -= 1;
    p.hunger = Math.min(100, p.hunger + 25);
    p.health = Math.min(100, p.health + 5);
    addPopup(state, p.x, p.y - 30, '+25 🍲 Cooked Meal', '#ffb347');
    return true;
  }
  if (kind === 'berries' && state.inventory.berries > 0) {
    state.inventory.berries -= 1;
    p.hunger = Math.min(100, p.hunger + 10);
    addPopup(state, p.x, p.y - 30, '+10 🫐 Berries', '#c94f7c');
    return true;
  }
  return false;
}

/** Light or douse the carried torch (needs at least one torch in inventory). */
export function toggleTorch(state) {
  if (!state.tools.torchLit && state.inventory.torch <= 0) {
    say(state, 'No torch — craft one from 2 wood!', 2.5);
    return false;
  }
  state.tools.torchLit = !state.tools.torchLit;
  if (!state.tools.torchLit) state.inventory.torch -= 0; // a lit torch stays in the pack
  say(state, state.tools.torchLit ? 'Torch lit — the dark keeps its distance.' : 'Torch doused.', 2);
  return true;
}
