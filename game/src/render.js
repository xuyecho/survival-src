// The renderer of EMBERFALL: one coherent pixel-art palette, drawn on a
// single canvas. The camera follows the player and leans toward the nearest
// threat, so the danger is on screen before it arrives. Night is painted as
// a darkness layer with a hole of light cut around the player's fire.

import { PALETTE, VIEW, WORLD } from './config.js';
import { darkness, isNight, visionRadius, phaseName } from './daynight.js';
import { drawHUD } from './hud.js';
import { rainDrops } from './weather.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const camera = { x: 0, y: 0 };

  function updateCamera(state, dt) {
    const p = state.player;
    let tx = p.x - VIEW.width / 2;
    let ty = p.y - VIEW.height / 2;
    // Lean the camera toward the nearest threat so danger arrives on screen.
    if (state.danger && state.danger.dist < 700) {
      const c = state.danger.creature;
      const lean = Math.min(1, state.danger.dist / 700) * 90;
      const d = Math.max(1, state.danger.dist);
      tx += ((c.x - p.x) / d) * lean;
      ty += ((c.y - p.y) / d) * lean;
    }
    tx = Math.max(0, Math.min(WORLD.width - VIEW.width, tx));
    ty = Math.max(0, Math.min(WORLD.height - VIEW.height, ty));
    const k = 1 - Math.exp(-6 * dt);
    camera.x += (tx - camera.x) * k;
    camera.y += (ty - camera.y) * k;
  }

  function drawGround(state) {
    const night = isNight(state.time);
    const dark = darkness(state.time);
    const g1 = night ? PALETTE.grassNight : PALETTE.grassDay;
    const g2 = night ? PALETTE.grassNight2 : PALETTE.grassDay2;
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    // Checker of grass tufts, in world space so it scrolls with the camera.
    const tile = 64;
    const x0 = Math.floor(camera.x / tile) * tile;
    const y0 = Math.floor(camera.y / tile) * tile;
    ctx.fillStyle = g2;
    for (let y = y0; y < camera.y + VIEW.height + tile; y += tile) {
      for (let x = x0; x < camera.x + VIEW.width + tile; x += tile) {
        if (((x / tile + y / tile) % 2 + 2) % 2 === 0) {
          ctx.fillRect(x - camera.x, y - camera.y, tile, tile);
        }
      }
    }
    // Dirt patches near the centre clearing.
    ctx.fillStyle = night ? PALETTE.dirtDark : PALETTE.dirt;
    for (const [dx, dy, r] of [[0, 0, 120], [-300, 220, 70], [260, -180, 80], [420, 300, 60]]) {
      const cx = WORLD.width / 2 + dx - camera.x;
      const cy = WORLD.height / 2 + dy - camera.y;
      ctx.beginPath();
      ctx.ellipse(cx, cy, r, r * 0.6, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
    // The pond.
    if (state.pond) {
      const px = state.pond.x - camera.x;
      const py = state.pond.y - camera.y;
      ctx.fillStyle = night ? '#1d4a63' : PALETTE.water;
      ctx.beginPath();
      ctx.ellipse(px, py, state.pond.radius, state.pond.radius * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(px, py, state.pond.radius * 0.8, state.pond.radius * 0.55, 0, 0.4, 2.2);
      ctx.stroke();
    }
    void dark;
  }

  function drawNode(state, n) {
    const x = n.x - camera.x;
    const y = n.y - camera.y;
    if (x < -80 || x > VIEW.width + 80 || y < -80 || y > VIEW.height + 80) return;
    const sway = Math.sin(state.time * 1.2 + n.sway) * 2;
    if (n.kind === 'tree') {
      ctx.fillStyle = '#5d3d22';
      ctx.fillRect(x - 5, y - 6, 10, 26);
      ctx.fillStyle = n.variant === 0 ? PALETTE.leaf : PALETTE.leafLight;
      ctx.beginPath();
      ctx.arc(x + sway, y - 26, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.leafLight;
      ctx.beginPath();
      ctx.arc(x + sway - 12, y - 14, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x + sway + 12, y - 14, 15, 0, Math.PI * 2);
      ctx.fill();
    } else if (n.kind === 'rock') {
      ctx.fillStyle = '#7c828c';
      ctx.beginPath();
      ctx.moveTo(x - 22, y + 10);
      ctx.lineTo(x - 12, y - 16);
      ctx.lineTo(x + 10, y - 18);
      ctx.lineTo(x + 22, y + 10);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#aab0b8';
      ctx.beginPath();
      ctx.moveTo(x - 12, y - 16);
      ctx.lineTo(x + 10, y - 18);
      ctx.lineTo(x + 4, y - 2);
      ctx.lineTo(x - 8, y - 2);
      ctx.closePath();
      ctx.fill();
    } else if (n.kind === 'bush') {
      ctx.fillStyle = '#2f6b2a';
      ctx.beginPath();
      ctx.arc(x - 10, y, 14, 0, Math.PI * 2);
      ctx.arc(x + 10, y, 14, 0, Math.PI * 2);
      ctx.arc(x, y - 10, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.berry;
      for (const [bx, by] of [[-12, -4], [8, -12], [12, 4], [-4, 6]]) {
        ctx.beginPath();
        ctx.arc(x + bx, y + by, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (n.kind === 'iron') {
      ctx.fillStyle = '#8d6e4a';
      ctx.beginPath();
      ctx.moveTo(x - 20, y + 12);
      ctx.lineTo(x - 10, y - 16);
      ctx.lineTo(x + 12, y - 14);
      ctx.lineTo(x + 20, y + 12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = PALETTE.iron;
      for (const [ix, iy] of [[-8, -6], [6, -2], [0, 8]]) {
        ctx.fillRect(x + ix - 3, y + iy - 3, 6, 6);
      }
    }
    // Wear bar while gathering.
    if (state.player.gatherTarget === n) {
      const frac = 1 - n.hp / n.maxHp + (state.player.gatherTimer / 0.55) * 0.1;
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(x - 22, y - n.radius - 16, 44, 6);
      ctx.fillStyle = '#ffd23e';
      ctx.fillRect(x - 21, y - n.radius - 15, 42 * Math.min(1, Math.max(0, frac)), 4);
    }
  }

  function drawStructure(state, s) {
    const x = s.x - camera.x;
    const y = s.y - camera.y;
    if (x < -120 || x > VIEW.width + 120 || y < -120 || y > VIEW.height + 120) return;
    if (s.kind === 'campfire') {
      ctx.fillStyle = '#6b6f75';
      ctx.beginPath();
      ctx.ellipse(x, y + 8, 26, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.wood;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(0.5);
      ctx.fillRect(-18, -4, 36, 7);
      ctx.rotate(-1);
      ctx.fillRect(-18, -4, 36, 7);
      ctx.restore();
      if (s.lit) {
        const flick = 1 + Math.sin(state.time * 9 + s.x) * 0.12;
        ctx.fillStyle = PALETTE.fire;
        ctx.beginPath();
        ctx.moveTo(x, y - 34 * flick);
        ctx.quadraticCurveTo(x + 12, y - 12, x, y);
        ctx.quadraticCurveTo(x - 12, y - 12, x, y - 34 * flick);
        ctx.fill();
        ctx.fillStyle = PALETTE.fireCore;
        ctx.beginPath();
        ctx.moveTo(x, y - 20 * flick);
        ctx.quadraticCurveTo(x + 7, y - 6, x, y);
        ctx.quadraticCurveTo(x - 7, y - 6, x, y - 20 * flick);
        ctx.fill();
      }
    } else if (s.kind === 'shelter') {
      ctx.fillStyle = '#8a6b46';
      ctx.beginPath();
      ctx.moveTo(x - 46, y + 26);
      ctx.lineTo(x, y - 34);
      ctx.lineTo(x + 46, y + 26);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#5d3d22';
      ctx.beginPath();
      ctx.moveTo(x - 14, y + 26);
      ctx.lineTo(x, y - 2);
      ctx.lineTo(x + 14, y + 26);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#2b1d12';
      ctx.fillRect(x - 10, y + 8, 20, 18);
    } else {
      // Walls: wood, stone or iron.
      const col = s.kind === 'stonewall' ? '#9aa0a8' : s.kind === 'ironwall' ? '#c98a4b' : '#a67c52';
      const dark = s.kind === 'stonewall' ? '#6e737b' : s.kind === 'ironwall' ? '#8a5a2e' : '#7a5230';
      ctx.fillStyle = col;
      ctx.fillRect(x - 24, y - 22, 48, 44);
      ctx.fillStyle = dark;
      ctx.fillRect(x - 24, y - 22, 48, 8);
      ctx.fillRect(x - 24, y + 2, 48, 4);
      ctx.fillRect(x - 2, y - 14, 4, 36);
      if (s.hp < s.maxHp) {
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.fillRect(x - 24, y - 30, 48, 5);
        ctx.fillStyle = '#e5484d';
        ctx.fillRect(x - 23, y - 29, 46 * (s.hp / s.maxHp), 3);
      }
    }
  }

  function drawCreature(state, c) {
    const x = c.x - camera.x;
    const y = c.y - camera.y;
    if (x < -80 || x > VIEW.width + 80 || y < -80 || y > VIEW.height + 80) return;
    const flash = c.flash > 0;
    ctx.save();
    if (c.type === 'wolf') {
      ctx.fillStyle = flash ? '#fff' : '#7d8590';
      ctx.beginPath();
      ctx.ellipse(x, y, 20, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      const dir = c.vx >= 0 ? 1 : -1;
      ctx.beginPath();
      ctx.arc(x + dir * 18, y - 4, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x + dir * 12, y - 12);
      ctx.lineTo(x + dir * 16, y - 22);
      ctx.lineTo(x + dir * 20, y - 11);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#e5484d';
      ctx.beginPath();
      ctx.arc(x + dir * 21, y - 6, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = flash ? '#fff' : '#5b6068';
      ctx.lineWidth = 4;
      for (const [lx, ly] of [[-12, 10], [-4, 12], [6, 12], [14, 10]]) {
        ctx.beginPath();
        ctx.moveTo(x + lx, y + 6);
        ctx.lineTo(x + lx, y + ly + Math.sin(state.time * 8 + lx) * 2);
        ctx.stroke();
      }
    } else if (c.type === 'stalker') {
      const pulse = 1 + Math.sin(state.time * 4 + c.id) * 0.08;
      ctx.fillStyle = flash ? '#fff' : '#4c1d95';
      ctx.beginPath();
      ctx.ellipse(x, y, 22 * pulse, 26 * pulse, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#7c3aed';
      ctx.beginPath();
      ctx.arc(x, y - 18, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd23e';
      ctx.beginPath();
      ctx.arc(x - 5, y - 19, 3, 0, Math.PI * 2);
      ctx.arc(x + 5, y - 19, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#2e1065';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x - 14, y - 30);
      ctx.lineTo(x - 22, y - 44);
      ctx.moveTo(x + 14, y - 30);
      ctx.lineTo(x + 22, y - 44);
      ctx.stroke();
    } else {
      // Storm crow: dark wings beating.
      const flap = Math.sin(state.time * 14 + c.id) * 0.5;
      ctx.fillStyle = flash ? '#fff' : '#111827';
      ctx.beginPath();
      ctx.ellipse(x, y, 14, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.5 - flap * 0.4);
      ctx.beginPath();
      ctx.ellipse(-12, -6, 16, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.rotate(1 + flap * 0.8);
      ctx.beginPath();
      ctx.ellipse(-12, -6, 16, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(x + 12, y - 2);
      ctx.lineTo(x + 22, y + 1);
      ctx.lineTo(x + 12, y + 4);
      ctx.closePath();
      ctx.fill();
    }
    // Health bar when hurt.
    if (c.hp < c.maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(x - 20, y - c.radius - 16, 40, 5);
      ctx.fillStyle = '#e5484d';
      ctx.fillRect(x - 19, y - c.radius - 15, 38 * (c.hp / c.maxHp), 3);
    }
    ctx.restore();
  }

  function drawPlayer(state) {
    const p = state.player;
    const x = p.x - camera.x;
    const y = p.y - camera.y;
    ctx.save();
    if (p.invuln > 0 && Math.floor(state.time * 12) % 2 === 0) ctx.globalAlpha = 0.45;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(x, y + 16, 16, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    // Body: hooded survivor in ember orange.
    ctx.fillStyle = '#c96a2e';
    ctx.beginPath();
    ctx.ellipse(x, y + 2, 14, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8b04b';
    ctx.beginPath();
    ctx.arc(x, y - 14, 11, 0, Math.PI * 2);
    ctx.fill();
    // Hood.
    ctx.fillStyle = '#8a5a2e';
    ctx.beginPath();
    ctx.arc(x, y - 16, 11, Math.PI, Math.PI * 2);
    ctx.fill();
    // Face.
    ctx.fillStyle = '#2b1d12';
    ctx.beginPath();
    ctx.arc(x - 4 + p.facing * 2, y - 14, 2, 0, Math.PI * 2);
    ctx.arc(x + 4 + p.facing * 2, y - 14, 2, 0, Math.PI * 2);
    ctx.fill();
    // Axe in hand (only once one is crafted), swinging.
    if (state.tools.axe !== 'none') {
      const swing = p.swing > 0 ? Math.sin((1 - p.swing / 0.42) * Math.PI) * 1.2 : 0;
      ctx.save();
      ctx.translate(x + p.facing * 14, y + 2);
      ctx.rotate(p.facing * 0.6 + swing * p.facing);
      ctx.strokeStyle = '#7a5230';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -20);
      ctx.stroke();
      ctx.fillStyle = state.tools.axe === 'iron' ? '#e8a34c' : '#c0c6ce';
      ctx.beginPath();
      ctx.moveTo(0, -22);
      ctx.lineTo(10, -16);
      ctx.lineTo(0, -12);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    // Lit torch glow on the back.
    if (state.tools.torchLit) {
      ctx.fillStyle = '#ff9d2e';
      ctx.beginPath();
      ctx.arc(x - p.facing * 12, y - 20, 5 + Math.sin(state.time * 9) * 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawLighting(state) {
    const dark = darkness(state.time);
    if (dark <= 0.01) {
      // Dusk/dawn warm grade only.
      const t = state.time % 240;
      if (t > 128 && t < 152) {
        ctx.fillStyle = 'rgba(255, 140, 60, 0.07)';
        ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      }
      return;
    }
    // Night: paint darkness, then punch a radial hole of light around the player.
    const px = state.player.x - camera.x;
    const py = state.player.y - camera.y;
    const radius = visionRadius(state);
    const off = document.createElement('canvas');
    off.width = VIEW.width;
    off.height = VIEW.height;
    const octx = off.getContext('2d');
    octx.fillStyle = `rgba(6, 10, 34, ${0.62 * dark})`;
    octx.fillRect(0, 0, VIEW.width, VIEW.height);
    octx.globalCompositeOperation = 'destination-out';
    const grad = octx.createRadialGradient(px, py, radius * 0.25, px, py, radius);
    grad.addColorStop(0, 'rgba(0,0,0,1)');
    grad.addColorStop(0.7, 'rgba(0,0,0,0.85)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    octx.fillStyle = grad;
    octx.beginPath();
    octx.arc(px, py, radius, 0, Math.PI * 2);
    octx.fill();
    // Campfire light pools too.
    for (const s of state.structures) {
      if (s.kind === 'campfire' && s.lit) {
        const sx = s.x - camera.x;
        const sy = s.y - camera.y;
        const g2 = octx.createRadialGradient(sx, sy, 10, sx, sy, 200);
        g2.addColorStop(0, 'rgba(0,0,0,0.9)');
        g2.addColorStop(1, 'rgba(0,0,0,0)');
        octx.fillStyle = g2;
        octx.beginPath();
        octx.arc(sx, sy, 200, 0, Math.PI * 2);
        octx.fill();
      }
    }
    ctx.drawImage(off, 0, 0);
  }

  function drawParticles(state) {
    for (const pt of state.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - camera.x - pt.size / 2, pt.y - camera.y - pt.size / 2, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawPopups(state) {
    ctx.save();
    ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    for (const pop of state.popups) {
      ctx.globalAlpha = Math.min(1, pop.life / 0.5);
      ctx.fillStyle = pop.color;
      ctx.shadowColor = 'rgba(0,0,0,0.9)';
      ctx.shadowBlur = 3;
      ctx.fillText(pop.text, pop.x - camera.x, pop.y - camera.y - (1.1 - pop.life) * 30);
    }
    ctx.restore();
  }

  function drawRain(state, dt) {
    const drops = rainDrops(state, VIEW.width, VIEW.height, dt);
    if (drops.length === 0) return;
    ctx.save();
    ctx.strokeStyle = 'rgba(174, 194, 224, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (const d of drops) {
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x - d.len * 0.22, d.y + d.len);
    }
    ctx.stroke();
    ctx.restore();
    if (state.rain.storm && Math.random() < dt * 0.12) {
      ctx.fillStyle = 'rgba(255,255,220,0.18)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    }
  }

  function drawBuildGhost(state, ui) {
    if (ui.panel !== 'build' || !ui.mouse) return;
    const item = { campfire: 30, wall: 24, stonewall: 24, ironwall: 24, shelter: 52 }[ui.buildSelKind] || 24;
    // ui.mouse is already in screen space; draw the ghost exactly there.
    const wx = ui.mouse.x;
    const wy = ui.mouse.y;
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = '#ffd23e';
    ctx.fillRect(wx - item, wy - item, item * 2, item * 2);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#fff';
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(wx - item, wy - item, item * 2, item * 2);
    ctx.restore();
  }

  function drawTitle(state, best) {
    ctx.save();
    ctx.fillStyle = 'rgba(10, 8, 4, 0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 84px "Trebuchet MS", sans-serif';
    ctx.shadowColor = 'rgba(255, 90, 20, 0.8)';
    ctx.shadowBlur = 30;
    ctx.fillText('🔥 EMBERFALL', VIEW.width / 2, 220);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffe9b0';
    ctx.font = '28px "Trebuchet MS", sans-serif';
    ctx.fillText('Gather by day. Build by dusk. Survive the night.', VIEW.width / 2, 272);
    ctx.font = '18px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#c9a86a';
    ctx.fillText('WASD move  •  E / Click gather & fight  •  C craft  •  B build  •  T torch', VIEW.width / 2, 320);
    ctx.fillText('Chop wood, mine stone, cook berries — and keep a fire burning when the wolves come.', VIEW.width / 2, 350);
    if (best > 0) {
      ctx.fillStyle = '#ffd23e';
      ctx.font = 'bold 20px "Trebuchet MS", sans-serif';
      ctx.fillText(`Best survival: ${best} day${best === 1 ? '' : 's'}`, VIEW.width / 2, 400);
    }
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 24px "Trebuchet MS", sans-serif';
    const blink = Math.floor(state.time * 2) % 2 === 0;
    if (blink) ctx.fillText('— Press SPACE or CLICK to start —', VIEW.width / 2, 470);
    ctx.restore();
  }

  function drawOver(state) {
    ctx.save();
    ctx.fillStyle = 'rgba(20, 4, 4, 0.62)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff6b5e';
    ctx.font = 'bold 64px "Trebuchet MS", sans-serif';
    ctx.fillText('☠️ YOU DID NOT SURVIVE', VIEW.width / 2, 300);
    ctx.fillStyle = '#ffe9b0';
    ctx.font = '24px "Trebuchet MS", sans-serif';
    ctx.fillText(
      `You lasted ${state.day} day${state.day === 1 ? '' : 's'} — ${state.gathered} gathered, ${state.built} built, ${state.kills} creatures slain.`,
      VIEW.width / 2,
      350,
    );
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 22px "Trebuchet MS", sans-serif';
    ctx.fillText('Press SPACE to try again', VIEW.width / 2, 420);
    ctx.restore();
  }

  function drawPaused() {
    ctx.save();
    ctx.fillStyle = 'rgba(10, 8, 4, 0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe9b0';
    ctx.font = 'bold 48px "Trebuchet MS", sans-serif';
    ctx.fillText('⏸ PAUSED', VIEW.width / 2, 340);
    ctx.font = '20px "Trebuchet MS", sans-serif';
    ctx.fillText('Press P or SPACE to continue', VIEW.width / 2, 390);
    ctx.restore();
  }

  /** Paint one frame. `ui` carries panel state and the mouse for the build ghost. */
  function draw(state, screen, best, ui, dt) {
    canvas.width = VIEW.width;
    canvas.height = VIEW.height;
    updateCamera(state, dt || 0.016);
    drawGround(state);
    // Sort everything that stands on the ground by y, so near things overlap far ones.
    const drawables = [];
    for (const n of state.nodes) drawables.push({ y: n.y, draw: () => drawNode(state, n) });
    for (const s of state.structures) drawables.push({ y: s.y, draw: () => drawStructure(state, s) });
    for (const c of state.creatures) drawables.push({ y: c.y, draw: () => drawCreature(state, c) });
    drawables.push({ y: state.player.y, draw: () => drawPlayer(state) });
    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.draw();
    drawParticles(state);
    drawPopups(state);
    drawLighting(state);
    drawRain(state, dt || 0.016);
    drawBuildGhost(state, ui);
    drawHUD(ctx, state, ui);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_OVER) drawOver(state);
    else if (screen === SCREEN_PAUSED) drawPaused();
    // Phase banner at the top centre when the day turns.
    if (screen === SCREEN_PLAY && state.bannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, state.bannerTimer);
      ctx.textAlign = 'center';
      ctx.font = 'bold 34px "Trebuchet MS", sans-serif';
      ctx.fillStyle = '#ffd23e';
      ctx.shadowColor = 'rgba(0,0,0,0.9)';
      ctx.shadowBlur = 6;
      ctx.fillText(state.bannerText, VIEW.width / 2, 150);
      ctx.restore();
    }
  }

  return { draw, camera };
}
