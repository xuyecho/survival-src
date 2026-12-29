// Weather in EMBERFALL: rain that rolls in, douses torches, slows your steps,
// and — when the storm breaks — brings the storm crows with it. Rain is a
// tradeoff, not just a mood: it cools the night cold but it kills your light.

import { WEATHER } from './config.js';
import { isNight } from './daynight.js';
import { spawnCreature } from './creatures.js';
import { say } from './world.js';

/** Roll each second for rain to start; manage its timer and storm state. */
export function stepWeather(state, rng, dt) {
  const rain = state.rain;
  if (!rain.active) {
    if (rng.next() < WEATHER.rainChancePerSec * dt) {
      rain.active = true;
      rain.timer = rng.range(WEATHER.rainMinSec, WEATHER.rainMaxSec);
      rain.intensity = rng.range(0.5, 1);
      rain.storm = rng.next() < WEATHER.stormChance;
      rain.drops = [];
      say(state, rain.storm ? '⛈️ A storm is coming — the crows ride it!' : '🌧️ Rain — torches will dim, steps slow.', 3.5);
      if (rain.storm) {
        for (let i = 0; i < 2; i += 1) spawnCreature(state, 'crow', rng);
      }
    }
    return;
  }
  rain.timer -= dt;
  if (rain.timer <= 0) {
    rain.active = false;
    rain.storm = false;
    rain.intensity = 0;
    say(state, 'The rain clears. The sky opens up.', 2.5);
  }
}

/** Rain drops for the renderer: recycled screen-space streaks. */
export function rainDrops(state, width, height, dt) {
  const rain = state.rain;
  if (!rain.active) return [];
  if (!rain.drops) rain.drops = [];
  const want = Math.floor(90 * rain.intensity);
  while (rain.drops.length < want) {
    rain.drops.push({
      x: Math.random() * (width + 100),
      y: Math.random() * height,
      len: 12 + Math.random() * 14,
      speed: 620 + Math.random() * 260,
    });
  }
  for (const d of rain.drops) {
    d.y += d.speed * dt;
    d.x -= d.speed * 0.22 * dt;
    if (d.y > height + 20) {
      d.y = -20;
      d.x = Math.random() * (width + 100);
    }
  }
  return rain.drops;
}

/** How much the rain slows the player right now (1 = no rain). */
export function moveFactor(state) {
  return state.rain.active ? WEATHER.moveFactor : 1;
}

/** How much the rain dims carried light right now (1 = full brightness). */
export function torchFactor(state) {
  return state.rain.active ? 1 - WEATHER.torchDim : 1;
}

/** Does the night cold bite right now? Rain cools the air, fire warms it. */
export function coldBites(state, warm) {
  return isNight(state.time) && !warm && !state.rain.active;
}
