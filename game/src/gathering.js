// Gathering in EMBERFALL: walk up to a node, hold the gather key (or click it),
// and chop, mine or pick until it breaks into your inventory. Better axes
// work faster; iron needs a stone axe or better. Every pickup reads instantly.

import { NODES, PLAYER } from './config.js';
import { addPopup, burst, say } from './world.js';

/** Can this player gather this node right now (iron needs a stone axe or better)? */
export function canGather(state, node) {
  if (node.kind !== 'iron') return true;
  return state.tools.axe === 'stone' || state.tools.axe === 'iron';
}

/** How fast gathering goes: an axe multiplies the chop rate on wood and iron. */
export function gatherRate(state, node) {
  let rate = 1;
  if (node.kind === 'tree' || node.kind === 'iron') {
    if (state.tools.axe === 'wood') rate = 1.6;
    if (state.tools.axe === 'stone') rate = 2.2;
    if (state.tools.axe === 'iron') rate = 3.0;
  }
  return rate;
}

/**
 * One gathering step: if the player is in range of a node and holding the
 * gather input, wear the node down; when it breaks, pay out its yield.
 * Returns true while actively gathering.
 */
export function stepGather(state, dt, gathering) {
  const p = state.player;
  if (!gathering || p.dead) { p.gatherTimer = 0; p.gatherTarget = null; return false; }
  // The nearest node the player can actually work on; an iron vein the
  // player's axe cannot crack must never shadow a tree beside it.
  let target = null;
  let bestD = PLAYER.gatherRange;
  let ironNear = null;
  for (const n of state.nodes) {
    const d = Math.hypot(n.x - p.x, n.y - p.y);
    if (d < bestD + n.radius) {
      if (canGather(state, n)) { bestD = d; target = n; }
      else if (!ironNear) ironNear = n;
    }
  }
  if (!target) {
    if (ironNear && p.gatherTimer <= 0) say(state, 'Iron needs a stone axe — craft one first!', 2.5);
    p.gatherTimer = 0;
    p.gatherTarget = ironNear;
    return ironNear !== null;
  }
  p.gatherTarget = target;
  p.gatherTimer += dt * gatherRate(state, target);
  // Chips fly while you work, so the chop reads before the node breaks.
  if (Math.random() < dt * 6) {
    burst(state, target.x, target.y - 10, target.kind === 'tree' ? '#a67c52' : target.kind === 'bush' ? '#c94f7c' : '#9aa0a8', 2, 70);
  }
  if (p.gatherTimer >= PLAYER.gatherTime * target.hp) {
    const def = NODES[target.kind];
    state.inventory[def.yield] += def.amount;
    state.gathered += def.amount;
    const label = { wood: 'Wood', stone: 'Stone', berries: 'Berries', iron: 'Iron' }[def.yield];
    addPopup(state, target.x, target.y - target.radius - 8, `+${def.amount} ${label}`, '#ffe9b0');
    burst(state, target.x, target.y, '#ffe9b0', 12, 130);
    const index = state.nodes.indexOf(target);
    if (index >= 0) state.nodes.splice(index, 1);
    p.gatherTimer = 0;
    p.gatherTarget = null;
  }
  return true;
}

/** Nodes slowly regrow elsewhere, so the world never runs dry. */
export function regrowNodes(state, rng, dt) {
  state.regrowTimer = (state.regrowTimer || 8) - dt;
  if (state.regrowTimer > 0 || state.nodes.length >= 120) return;
  state.regrowTimer = 9 + rng.next() * 6;
  const kinds = ['tree', 'tree', 'tree', 'rock', 'bush', 'bush', 'iron'];
  const kind = kinds[Math.floor(rng.next() * kinds.length)];
  for (let tries = 0; tries < 12; tries += 1) {
    const x = rng.range(90, 2560 - 90);
    const y = rng.range(90, 1800 - 90);
    let clash = false;
    for (const n of state.nodes) {
      if (Math.hypot(n.x - x, n.y - y) < 90) { clash = true; break; }
    }
    if (clash) continue;
    state.nodes.push({
      id: Math.floor(rng.next() * 1e9),
      kind,
      x, y,
      radius: NODES[kind].radius,
      hp: NODES[kind].hp,
      maxHp: NODES[kind].hp,
      sway: rng.range(0, Math.PI * 2),
      variant: rng.int(0, 2),
    });
    break;
  }
}
