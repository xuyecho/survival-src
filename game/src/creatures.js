// The creatures of EMBERFALL: three predators you can tell apart at a glance.
// Wolves hunt in packs at night. Stalkers are slower, tougher, and hit harder.
// Storm crows only ride the rain. All of them fear firelight a little.

import { CREATURES, WORLD, PLAYER } from './config.js';
import { isNight } from './daynight.js';
import { burst, addPopup } from './world.js';

let creatureId = 0;

/** Spawn one creature of `type` at a ring around the player, just out of sight. */
export function spawnCreature(state, type, rng, nearX, nearY) {
  const def = CREATURES[type];
  const px = nearX !== undefined ? nearX : state.player.x;
  const py = nearY !== undefined ? nearY : state.player.y;
  const angle = rng.range(0, Math.PI * 2);
  const dist = rng.range(420, 560);
  const x = Math.max(60, Math.min(WORLD.width - 60, px + Math.cos(angle) * dist));
  const y = Math.max(60, Math.min(WORLD.height - 60, py + Math.sin(angle) * dist));
  const c = {
    id: creatureId += 1,
    type,
    x, y,
    vx: 0, vy: 0,
    hp: def.hp,
    maxHp: def.hp,
    speed: def.speed * rng.range(0.92, 1.08),
    radius: def.radius,
    damage: def.damage,
    attackTimer: 0,
    flash: 0,
    wanderAngle: rng.range(0, Math.PI * 2),
    wanderTimer: rng.range(1, 3),
    fireFear: 0,
  };
  state.creatures.push(c);
  return c;
}

/** How many of each predator the night should hold, growing with the day count. */
export function nightQuota(day) {
  return {
    wolf: Math.min(2 + day, 6),
    stalker: day >= 2 ? Math.min(day - 1, 3) : 0,
    crow: 0,
  };
}

/** Keep the night populated: trickle wolves in while the quota is unmet. */
export function maintainNightSpawns(state, rng, dt) {
  if (!isNight(state.time)) return;
  const quota = nightQuota(state.day);
  let wolves = 0;
  let stalkers = 0;
  for (const c of state.creatures) {
    if (c.type === 'wolf') wolves += 1;
    if (c.type === 'stalker') stalkers += 1;
  }
  state.spawnTimer = (state.spawnTimer || 0) - dt;
  if (state.spawnTimer > 0) return;
  if (wolves < quota.wolf) {
    spawnCreature(state, 'wolf', rng);
    state.spawnTimer = 4;
  } else if (stalkers < quota.stalker) {
    spawnCreature(state, 'stalker', rng);
    state.spawnTimer = 9;
  } else {
    state.spawnTimer = 6;
  }
}

/** One creature's step: hunt the player, shy from fire, bite when close. */
export function stepCreature(state, c, dt) {
  const p = state.player;
  const dx = p.x - c.x;
  const dy = p.y - c.y;
  const dist = Math.hypot(dx, dy) || 1;
  c.flash = Math.max(0, c.flash - dt);
  c.attackTimer = Math.max(0, c.attackTimer - dt);

  // Firelight makes them hesitate: they circle at the edge of the light.
  let fireNear = false;
  for (const s of state.structures) {
    if (s.kind === 'campfire' && s.lit && Math.hypot(s.x - c.x, s.y - c.y) < 190) { fireNear = true; break; }
  }
  if (state.tools.torchLit && dist < 200) fireNear = true;

  let speed = c.speed;
  let dirX = dx / dist;
  let dirY = dy / dist;
  if (fireNear && dist > 120) {
    // Circle the fire instead of charging through it.
    const tangent = Math.atan2(dy, dx) + Math.PI / 2;
    dirX = Math.cos(tangent) * 0.6 + dirX * 0.4;
    dirY = Math.sin(tangent) * 0.6 + dirY * 0.4;
    speed *= 0.75;
    c.fireFear += dt;
  } else if (dist > 420) {
    // Too far to care: wander.
    c.wanderTimer -= dt;
    if (c.wanderTimer <= 0) {
      c.wanderAngle = Math.random() * Math.PI * 2;
      c.wanderTimer = 1 + Math.random() * 2;
    }
    dirX = Math.cos(c.wanderAngle);
    dirY = Math.sin(c.wanderAngle);
    speed *= 0.4;
  }
  if (c.type === 'crow') {
    // Crows swoop: fast dives, then a slow climb back out.
    speed = c.attackTimer > 0 ? c.speed * 0.5 : c.speed * 1.25;
  }

  c.x += dirX * speed * dt;
  c.y += dirY * speed * dt;
  c.x = Math.max(30, Math.min(WORLD.width - 30, c.x));
  c.y = Math.max(30, Math.min(WORLD.height - 30, c.y));
  c.vx = dirX * speed;
  c.vy = dirY * speed;

  // Bite when in reach and the player's brief invulnerability has worn off.
  if (dist < c.radius + 18 && c.attackTimer <= 0 && p.invuln <= 0 && !p.dead) {
    p.health -= c.damage;
    p.invuln = 0.8;
    c.attackTimer = 1.0;
    c.x -= dirX * 14;
    c.y -= dirY * 14;
    burst(state, p.x, p.y, '#e5484d', 10, 120);
    addPopup(state, p.x, p.y - 26, `-${c.damage} HP`, '#ff6b5e');
    return 1;
  }
  return 0;
}

/** The player's attack: a swing that hits every creature in range and arc. */
export function playerAttack(state) {
  const p = state.player;
  const damage = PLAYER.attackDamage + (state.tools.axe === 'iron' ? 14 : state.tools.axe === 'stone' ? 6 : 0);
  let hits = 0;
  for (const c of state.creatures) {
    const d = Math.hypot(c.x - p.x, c.y - p.y);
    if (d < 78) {
      c.hp -= damage;
      c.flash = 0.18;
      const away = Math.max(1, d);
      c.x += ((c.x - p.x) / away) * 22;
      c.y += ((c.y - p.y) / away) * 22;
      burst(state, c.x, c.y, '#ffd23e', 8, 110);
      addPopup(state, c.x, c.y - 22, `-${damage}`, '#ffd23e');
      hits += 1;
    }
  }
  return hits;
}

/** Remove the dead, count the kills, drop a little food from wolves. */
export function sweepDead(state) {
  for (let i = state.creatures.length - 1; i >= 0; i -= 1) {
    const c = state.creatures[i];
    if (c.hp > 0) continue;
    state.creatures.splice(i, 1);
    state.kills += 1;
    burst(state, c.x, c.y, '#8b93a3', 14, 140);
    if (c.type === 'wolf' && Math.random() < 0.6) {
      state.inventory.berries += 1;
      addPopup(state, c.x, c.y - 20, '+1 Meat', '#ff9d7a');
    }
    addPopup(state, c.x, c.y - 34, 'Slain!', '#ffe9b0');
  }
}

/** The nearest living threat to the player, for the camera lead and the HUD arrow. */
export function nearestThreat(state) {
  let best = null;
  let bestD = Infinity;
  for (const c of state.creatures) {
    const d = Math.hypot(c.x - state.player.x, c.y - state.player.y);
    if (d < bestD) { bestD = d; best = c; }
  }
  return best ? { creature: best, dist: bestD } : null;
}
