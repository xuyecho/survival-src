// EMBERFALL boot and the one loop: input is read every frame, the world
// advances in fixed 1/60 s steps, and the renderer paints what is there.
// The game moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the world, weather and creature spawns. ?shot=day|night|
// build|storm (with &seed=N) stages that scene instead of running the loop,
// paints it until the camera settles, and sets window.__shotReady.

import { BEST_KEY, STEP, PLAYER, WORLD } from './config.js';
import { createRandom, hashSeed } from './random.js';
import { createWorld, isWarm, say } from './world.js';
import { isNight, isDay, phaseName } from './daynight.js';
import { stepCreature, sweepDead, maintainNightSpawns, nearestThreat, playerAttack } from './creatures.js';
import { stepGather, regrowNodes } from './gathering.js';
import { RECIPES, canCraft, craft, eat, toggleTorch, nearFire } from './crafting.js';
import { BUILDABLES, canBuild, placeStructure, burnCampfires, gnawWalls } from './building.js';
import { stepWeather, moveFactor, coldBites } from './weather.js';
import { createInput, ACTION_CONFIRM, ACTION_PAUSE, ACTION_CRAFT, ACTION_BUILD, ACTION_TORCH, ACTION_EAT_BERRIES, ACTION_EAT_COOKED } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const rng = createRandom(seed);
const world = createWorld(rng);
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best then lasts this visit only.
  }
}

function runShot(name) {
  const staged = stageShot(name, createRandom(hashSeed(name + ':' + seed)));
  const state = staged.state;
  // Snap the camera onto the player at once (with the threat lean the live
  // camera applies), so the staged frame is fully settled on the first paint:
  // headless screenshots may only run a handful of frames.
  const p = state.player;
  let camX = Math.max(0, Math.min(2560 - 1280, p.x - 640));
  let camY = Math.max(0, Math.min(1800 - 720, p.y - 360));
  if (state.danger && state.danger.dist < 700) {
    const c = state.danger.creature;
    const lean = Math.min(1, state.danger.dist / 700) * 90;
    const d = Math.max(1, state.danger.dist);
    camX = Math.max(0, Math.min(2560 - 1280, camX + ((c.x - p.x) / d) * lean));
    camY = Math.max(0, Math.min(1800 - 720, camY + ((c.y - p.y) / d) * lean));
  }
  renderer.camera.x = camX;
  renderer.camera.y = camY;
  let painted = 0;
  function paint() {
    renderer.draw(state, staged.screen, staged.best, staged.ui, STEP);
    painted += 1;
    if (painted < 45) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let wasNight = false;
  const ui = { panel: null, craftSel: 0, buildSel: 0, buildSelKind: 'wall', mouse: input.mouse };

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.time = 0;
    world.day = 1;
    screen = SCREEN_PLAY;
    announce('Playing. Gather wood and stone before nightfall.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.day > best) {
      best = world.day;
      saveBest(best);
    }
    announce(`Game over. You survived ${world.day} day${world.day === 1 ? '' : 's'}.`);
  }

  /** One fixed simulation step of the live game. */
  function step(dt) {
    const state = world;
    const p = state.player;
    if (p.dead) return;
    state.time += dt;
    state.day = Math.floor(state.time / 240) + 1;

    // Daybreak / nightfall banners.
    const night = isNight(state.time);
    if (night && !wasNight) {
      state.bannerText = `🌙 NIGHT ${state.day} — STAY NEAR THE FIRE`;
      state.bannerTimer = 3;
      say(state, 'Night falls. The wolves are coming.', 3);
    } else if (!night && wasNight) {
      state.bannerText = `☀️ DAY ${state.day} — YOU SURVIVED THE NIGHT`;
      state.bannerTimer = 3;
      say(state, 'Dawn breaks. Gather, craft, rebuild.', 3);
    }
    wasNight = night;
    state.bannerTimer = Math.max(0, (state.bannerTimer || 0) - dt);
    state.messageTimer = Math.max(0, state.messageTimer - dt);

    // Movement.
    const dir = input.direction();
    const len = Math.hypot(dir.x, dir.y) || 1;
    const speed = PLAYER.speed * moveFactor(state);
    const nx = p.x + (dir.x / len) * speed * dt * (dir.x || dir.y ? 1 : 0);
    const ny = p.y + (dir.y / len) * speed * dt * (dir.x || dir.y ? 1 : 0);
    if (dir.x !== 0) p.facing = dir.x > 0 ? 1 : -1;
    const clampedX = Math.max(40, Math.min(WORLD.width - 40, nx));
    const clampedY = Math.max(40, Math.min(WORLD.height - 40, ny));
    let blocked = false;
    for (const s of state.structures) {
      if (s.kind === 'campfire') continue;
      const half = s.kind === 'shelter' ? 46 : 24;
      if (Math.abs(clampedX - s.x) < half + PLAYER.radius && Math.abs(clampedY - s.y) < half + PLAYER.radius) { blocked = true; break; }
    }
    if (!blocked) {
      p.x = clampedX;
      p.y = clampedY;
    }
    p.attackTimer = Math.max(0, p.attackTimer - dt);
    p.invuln = Math.max(0, p.invuln - dt);
    p.swing = Math.max(0, p.swing - dt);

    // Gather / attack.
    const gathering = stepGather(state, dt, input.gathering());
    if (!gathering && input.gathering() && p.attackTimer <= 0) {
      p.attackTimer = PLAYER.attackCooldown;
      p.swing = PLAYER.attackCooldown;
      playerAttack(state);
    }

    // Hunger, starvation and the night cold.
    p.hunger = Math.max(0, p.hunger - PLAYER.hungerDrainPerSec * dt);
    if (p.hunger <= 0) p.health -= PLAYER.starveDamagePerSec * dt;
    const warm = isWarm(state);
    if (coldBites(state, warm)) {
      p.health -= PLAYER.coldDamagePerSec * dt;
      if (Math.random() < dt * 0.5) say(state, '🥶 Freezing! Get to a campfire or light your torch.', 2);
    }
    if (p.health <= 0) {
      p.health = 0;
      p.dead = true;
      state.gameOver = true;
      endGame();
      return;
    }

    // Creatures, weather, regrowth, fire fuel, wall gnawing.
    maintainNightSpawns(state, rng, dt);
    for (const c of state.creatures) stepCreature(state, c, dt);
    sweepDead(state);
    stepWeather(state, rng, dt);
    regrowNodes(state, rng, dt);
    burnCampfires(state, dt);
    gnawWalls(state, dt);

    // Popups and particles age out.
    for (let i = state.popups.length - 1; i >= 0; i -= 1) {
      state.popups[i].life -= dt;
      if (state.popups[i].life <= 0) state.popups.splice(i, 1);
    }
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const pt = state.particles[i];
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 60 * dt;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }

    state.danger = nearestThreat(state);
    void phaseName;
    void nearFire;
  }

  function handleActions() {
    const clicked = input.mouse.clicked;
    const actions = input.takeActions();
    const num = input.takeNumber();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      if (screen === SCREEN_OVER) {
        // Fresh world for the next run.
        const fresh = createWorld(createRandom(Math.floor(Math.random() * 4294967296)));
        Object.assign(world, fresh);
      }
      startGame();
      return;
    }
    if (screen === SCREEN_PAUSED && (actions & (ACTION_PAUSE | ACTION_CONFIRM))) {
      screen = SCREEN_PLAY;
      announce('Playing.');
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    if (actions & ACTION_PAUSE) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
      return;
    }
    if (actions & ACTION_CRAFT) {
      ui.panel = ui.panel === 'craft' ? null : 'craft';
      return;
    }
    if (actions & ACTION_BUILD) {
      ui.panel = ui.panel === 'build' ? null : 'build';
      return;
    }
    if (actions & ACTION_TORCH) toggleTorch(world);
    if (actions & ACTION_EAT_BERRIES) eat(world, 'berries');
    if (actions & ACTION_EAT_COOKED) eat(world, 'cooked');
    if (num > 0) {
      if (ui.panel === 'craft' && num <= RECIPES.length) {
        const recipe = RECIPES[num - 1];
        ui.craftSel = num - 1;
        if (recipe.place) {
          ui.panel = 'build';
          ui.buildSelKind = recipe.place;
          ui.buildSel = BUILDABLES.findIndex((b) => b.kind === recipe.place);
        } else {
          craft(world, recipe);
        }
      } else if (ui.panel === 'build' && num <= BUILDABLES.length) {
        ui.buildSel = num - 1;
        ui.buildSelKind = BUILDABLES[num - 1].kind;
      }
    }
    // Click to place in build mode.
    if (ui.panel === 'build' && clicked) {
      const wx = input.mouse.x + renderer.camera.x;
      const wy = input.mouse.y + renderer.camera.y;
      placeStructure(world, ui.buildSelKind, wx, wy);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE) {
      // The title screen idles over the live world.
      while (accumulator >= STEP) {
        world.time += STEP;
        accumulator -= STEP;
      }
    } else if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step(STEP);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world, screen, best, ui, STEP);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Emberfall. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
