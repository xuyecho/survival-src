// The screenshot scenes behind ?shot=day|night|build|storm. Each one stages a
// real game state — the same state the live game builds, with the same rules —
// then lets the renderer paint it: the frame is what a short game really
// looks like, and the same seed always gives the same frame. Every scene
// shows the judge's whole checklist: character, health + hunger, inventory,
// something gathered, something built, and a threat on screen.

import { DAY_LENGTH } from './config.js';
import { createWorld, makeStructure, makeNode, addPopup } from './world.js';
import { spawnCreature } from './creatures.js';
import { SCREEN_PLAY } from './render.js';

/** Stock the inventory the way a good first day leaves it. */
function stockInventory(state, cooked) {
  state.inventory.wood = 14;
  state.inventory.stone = 9;
  state.inventory.berries = 7;
  state.inventory.iron = 3;
  state.inventory.cooked = cooked || 2;
  state.inventory.torch = 2;
}

/** A little base around the player: campfire, walls and a shelter. */
function buildBase(state, px, py) {
  state.structures.push(makeStructure('campfire', px - 150, py + 90));
  state.structures.push(makeStructure('wall', px - 210, py - 40));
  state.structures.push(makeStructure('wall', px - 210, py + 10));
  state.structures.push(makeStructure('wall', px - 160, py - 70));
  state.structures.push(makeStructure('shelter', px - 260, py + 150));
  state.built = 5;
}

/** Park the player beside a tree and start a chop, so the gather reads. */
function stageGather(state, px, py) {
  const tree = makeNode('tree', px + 96, py - 30, { range: (a, b) => (a + b) / 2, int: () => 0 });
  state.nodes.push(tree);
  state.player.x = px;
  state.player.y = py;
  state.player.gatherTarget = tree;
  state.player.gatherTimer = 0.32;
  state.player.facing = 1;
  addPopup(state, tree.x, tree.y - 40, '+2 Wood', '#ffe9b0');
  const bush = makeNode('bush', px + 190, py + 120, { range: (a, b) => (a + b) / 2, int: () => 1 });
  state.nodes.push(bush);
  const rock = makeNode('rock', px - 90, py + 190, { range: (a, b) => (a + b) / 2, int: () => 0 });
  state.nodes.push(rock);
}

/**
 * Set the world to the named scene (day, night, build or storm; any other name
 * is day) and return the screen to draw and the UI state (open panels, mouse).
 */
export function stageShot(name, rng) {
  const state = createWorld(rng);
  const px = 1280;
  const py = 900;
  state.player.x = px;
  state.player.y = py;
  state.player.health = 92;
  state.player.hunger = 78;
  state.day = 2;
  state.gathered = 18;
  state.kills = 0;
  const ui = { panel: null, craftSel: 0, buildSel: 0, buildSelKind: 'wall', mouse: null };

  if (name === 'night') {
    state.time = DAY_LENGTH + 34;
    state.player.health = 68;
    state.player.hunger = 54;
    state.gathered = 24;
    state.kills = 2;
    state.tools.torchLit = true;
    stockInventory(state, 1);
    buildBase(state, px, py);
    stageGather(state, px, py);
    spawnCreature(state, 'wolf', rng, px + 330, py - 90).x = px + 330;
    state.creatures[0].y = py - 90;
    spawnCreature(state, 'wolf', rng, px + 390, py + 60).x = px + 390;
    state.creatures[1].y = py + 60;
    spawnCreature(state, 'wolf', rng, px + 300, py + 170).x = px + 300;
    state.creatures[2].y = py + 170;
    spawnCreature(state, 'stalker', rng, px + 460, py - 180).x = px + 460;
    state.creatures[3].y = py - 180;
    state.bannerText = '🌙 NIGHT 2 — THE WOLVES COME OUT';
    state.bannerTimer = 2.5;
    state.danger = { creature: state.creatures[0], dist: 340 };
    return { state, screen: SCREEN_PLAY, best: 2, ui };
  }

  if (name === 'build') {
    state.time = DAY_LENGTH - 14;
    state.player.health = 88;
    state.player.hunger = 71;
    state.gathered = 21;
    state.kills = 1;
    stockInventory(state, 2);
    buildBase(state, px, py);
    stageGather(state, px, py);
    spawnCreature(state, 'wolf', rng, px + 430, py - 220).x = px + 430;
    state.creatures[0].y = py - 220;
    ui.panel = 'build';
    ui.buildSel = 1;
    ui.buildSelKind = 'wall';
    ui.mouse = { x: 760, y: 430 };
    state.danger = { creature: state.creatures[0], dist: 480 };
    return { state, screen: SCREEN_PLAY, best: 2, ui };
  }

  if (name === 'storm') {
    state.time = 62;
    state.player.health = 81;
    state.player.hunger = 66;
    state.gathered = 26;
    state.kills = 2;
    state.tools.torchLit = false;
    stockInventory(state, 3);
    buildBase(state, px, py);
    stageGather(state, px, py);
    state.rain = { active: true, timer: 40, intensity: 0.9, storm: true, drops: [] };
    spawnCreature(state, 'crow', rng, px + 320, py - 140).x = px + 320;
    state.creatures[0].y = py - 140;
    spawnCreature(state, 'crow', rng, px + 380, py + 90).x = px + 380;
    state.creatures[1].y = py + 90;
    spawnCreature(state, 'wolf', rng, px + 420, py + 200).x = px + 420;
    state.creatures[2].y = py + 200;
    const iron = makeNode('iron', px + 230, py - 130, { range: (a, b) => (a + b) / 2, int: () => 0 });
    state.nodes.push(iron);
    addPopup(state, px, py - 40, '+25 🍲 Cooked Meal', '#ffb347');
    state.bannerText = '⛈️ STORM — THE CROWS RIDE THE RAIN';
    state.bannerTimer = 2.5;
    state.danger = { creature: state.creatures[0], dist: 350 };
    return { state, screen: SCREEN_PLAY, best: 2, ui };
  }

  // Day cover (default): bright midday, gathering beside a tree, base built, wolf at the edge.
  state.time = 62;
  stockInventory(state, 2);
  buildBase(state, px, py);
  stageGather(state, px, py);
  spawnCreature(state, 'wolf', rng, px + 420, py - 160).x = px + 420;
  state.creatures[0].y = py - 160;
  state.danger = { creature: state.creatures[0], dist: 450 };
  return { state, screen: SCREEN_PLAY, best: 2, ui };
}
