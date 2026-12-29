// The day–night rhythm of EMBERFALL: a long bright day for gathering and
// building, a short dangerous night when the light shrinks to whatever fire
// you carry. Night is when the cold bites and the predators come out.

import { DAY_LENGTH, NIGHT_LENGTH, LIGHT } from './config.js';

/** Total seconds in one full day–night cycle. */
export const CYCLE = DAY_LENGTH + NIGHT_LENGTH;

/** 0..1 progress through the current cycle (0 = dawn, dayFraction = dusk). */
export function cycleProgress(time) {
  return (time % CYCLE) / CYCLE;
}

/** True while the sun is up. */
export function isDay(time) {
  return (time % CYCLE) < DAY_LENGTH;
}

/** True while it is night. */
export function isNight(time) {
  return !isDay(time);
}

/** Seconds left until the next dawn or dusk, whichever comes first. */
export function secondsToChange(time) {
  const t = time % CYCLE;
  return t < DAY_LENGTH ? DAY_LENGTH - t : CYCLE - t;
}

/** 0..1: how dark the world is right now (0 = full day, 1 = deep night). */
export function darkness(time) {
  const t = time % CYCLE;
  const fade = 12;
  if (t < DAY_LENGTH - fade) return 0;
  if (t < DAY_LENGTH) return (t - (DAY_LENGTH - fade)) / fade;
  if (t < CYCLE - fade) return 1;
  return 1 - (t - (CYCLE - fade)) / fade;
}

/** 0..1 through the day (dawn 0, dusk 1); at night returns the night progress. */
export function phaseName(time) {
  const t = time % CYCLE;
  if (t < DAY_LENGTH) return t < 20 ? 'Dawn' : t > DAY_LENGTH - 20 ? 'Dusk' : 'Day';
  return t < DAY_LENGTH + 20 ? 'Nightfall' : 'Night';
}

/**
 * The radius of clear vision around the player right now: wide in daylight,
 * shrunk at night to the best fire the player carries or stands beside.
 */
export function visionRadius(state) {
  const dark = darkness(state.time);
  if (dark <= 0) return LIGHT.dayRadius;
  let fire = LIGHT.nightBaseRadius;
  if (state.tools.torchLit) fire = Math.max(fire, LIGHT.torchRadius);
  for (const s of state.structures) {
    if (s.kind === 'campfire' && s.lit) {
      const d = Math.hypot(s.x - state.player.x, s.y - state.player.y);
      if (d < LIGHT.campfireRadius) fire = Math.max(fire, LIGHT.campfireRadius - d * 0.4);
    }
    if (s.kind === 'shelter') {
      const d = Math.hypot(s.x - state.player.x, s.y - state.player.y);
      if (d < LIGHT.shelterRadius) fire = Math.max(fire, LIGHT.shelterRadius);
    }
  }
  if (state.rain.active) fire *= 0.85;
  return LIGHT.dayRadius + (fire - LIGHT.dayRadius) * dark;
}
