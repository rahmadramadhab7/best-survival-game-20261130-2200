// Emberfall's painter: terrain, the island's trees and rocks, the survivor,
// the wolves, and the night that swallows everything the fire does not
// light. One file, one job: turn a world state into a readable picture.
import { CANVAS, CLOCK, CRAFT, FIELD, START, VITALS } from './config.js';
import { createRandom } from './random.js';
import { isNight } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function bar(ctx, x, y, w, h, frac, fill, back) {
  ctx.fillStyle = back;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const decor = createRandom(1234);
  const tufts = [];
  for (let i = 0; i < 220; i += 1) {
    tufts.push({ x: decor.range(0, FIELD.width), y: decor.range(0, FIELD.height), s: decor.range(3, 7), c: decor.pick(['#5d8a3c', '#6f9a48', '#4e7a34']) });
  }
  const flowers = [];
  for (let i = 0; i < 36; i += 1) {
    flowers.push({ x: decor.range(0, FIELD.width), y: decor.range(0, FIELD.height), c: decor.pick(['#e8e36a', '#e89ac0', '#ffffff']) });
  }
  const light = document.createElement('canvas');
  light.width = CANVAS.width;
  light.height = CANVAS.height;
  const lightCtx = light.getContext('2d');

  function camera(state) {
    const px = state.player.x;
    const py = state.player.y;
    const x = Math.max(0, Math.min(FIELD.width - CANVAS.width, px - CANVAS.width / 2));
    const y = Math.max(0, Math.min(FIELD.height - CANVAS.height, py - CANVAS.height / 2));
    return { x, y };
  }

  function drawTerrain(cam) {
    ctx.fillStyle = '#6da344';
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    ctx.fillStyle = '#79ad4e';
    for (let gx = 0; gx < FIELD.width; gx += 160) {
      for (let gy = 0; gy < FIELD.height; gy += 160) {
        if (((gx + gy) / 160) % 2 === 0) ctx.fillRect(gx - cam.x, gy - cam.y, 160, 160);
      }
    }
    for (const t of tufts) {
      ctx.fillStyle = t.c;
      ctx.fillRect(t.x - cam.x, t.y - cam.y, t.s, 2);
    }
    for (const f of flowers) {
      ctx.fillStyle = f.c;
      circle(ctx, f.x - cam.x, f.y - cam.y, 2.5);
    }
    // The pond.
    ctx.fillStyle = '#3f7fb5';
    ctx.beginPath();
    ctx.ellipse(START.pond.x - cam.x, START.pond.y - cam.y, START.pond.radius, START.pond.radius * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5b9bd1';
    ctx.beginPath();
    ctx.ellipse(START.pond.x - cam.x, START.pond.y - cam.y, START.pond.radius * 0.78, START.pond.radius * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawTrees(state, cam) {
    for (const tree of state.trees) {
      const x = tree.x - cam.x;
      const y = tree.y - cam.y;
      if (!tree.alive) {
        ctx.fillStyle = '#7a5a38';
        ctx.fillRect(x - 9, y - 4, 18, 8);
        continue;
      }
      const sway = Math.sin(state.time * 1.2 + tree.sway) * 2;
      ctx.fillStyle = '#6b4a2a';
      ctx.fillRect(x - 4, y - 2, 8, 16);
      ctx.fillStyle = '#2f6b2a';
      circle(ctx, x + sway, y - 18, 20);
      ctx.fillStyle = '#3c7f33';
      circle(ctx, x - 8 + sway, y - 10, 13);
      circle(ctx, x + 9 + sway, y - 12, 12);
    }
    for (const rock of state.rocks) {
      const x = rock.x - cam.x;
      const y = rock.y - cam.y;
      ctx.fillStyle = '#8d8d94';
      ctx.beginPath();
      ctx.moveTo(x - rock.size, y + rock.size * 0.6);
      ctx.lineTo(x - rock.size * 0.5, y - rock.size * 0.7);
      ctx.lineTo(x + rock.size * 0.6, y - rock.size * 0.5);
      ctx.lineTo(x + rock.size, y + rock.size * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#a9a9b0';
      ctx.beginPath();
      ctx.moveTo(x - rock.size * 0.5, y - rock.size * 0.7);
      ctx.lineTo(x + rock.size * 0.6, y - rock.size * 0.5);
      ctx.lineTo(x + rock.size * 0.2, y);
      ctx.lineTo(x - rock.size * 0.3, y);
      ctx.closePath();
      ctx.fill();
    }
    for (const bush of state.bushes) {
      const x = bush.x - cam.x;
      const y = bush.y - cam.y;
      ctx.fillStyle = '#2a5d26';
      circle(ctx, x, y, 15);
      ctx.fillStyle = '#357a2e';
      circle(ctx, x - 6, y - 4, 9);
      circle(ctx, x + 7, y - 3, 8);
      ctx.fillStyle = '#d63d4e';
      for (let i = 0; i < bush.berries; i += 1) {
        circle(ctx, x - 8 + i * 8, y - 2 + (i % 2) * 5, 3);
      }
    }
  }

  function drawCampfire(state, cam) {
    const fire = state.campfire;
    if (!fire) return;
    const x = fire.x - cam.x;
    const y = fire.y - cam.y;
    ctx.fillStyle = '#8d8d94';
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      circle(ctx, x + Math.cos(a) * 16, y + Math.sin(a) * 10, 4);
    }
    ctx.strokeStyle = '#6b4a2a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x - 10, y + 4);
    ctx.lineTo(x + 10, y - 4);
    ctx.moveTo(x + 10, y + 4);
    ctx.lineTo(x - 10, y - 4);
    ctx.stroke();
    const flick = Math.sin(state.time * 9) * 3 + Math.sin(state.time * 23) * 2;
    ctx.fillStyle = '#ff7b1c';
    ctx.beginPath();
    ctx.moveTo(x, y - 26 - flick);
    ctx.quadraticCurveTo(x + 10, y - 6, x, y + 2);
    ctx.quadraticCurveTo(x - 10, y - 6, x, y - 26 - flick);
    ctx.fill();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.moveTo(x, y - 16 - flick);
    ctx.quadraticCurveTo(x + 6, y - 2, x, y + 2);
    ctx.quadraticCurveTo(x - 6, y - 2, x, y - 16 - flick);
    ctx.fill();
  }

  function drawPlayer(state, cam) {
    const p = state.player;
    const x = p.x - cam.x;
    const y = p.y - cam.y;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(x, y + 12, 14, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Hooded cloak, lantern in the facing hand.
    ctx.fillStyle = '#7a5c2e';
    circle(ctx, x, y, 14);
    ctx.fillStyle = '#8a6a38';
    ctx.beginPath();
    ctx.moveTo(x - 11, y - 4);
    ctx.quadraticCurveTo(x, y - 24, x + 11, y - 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2b1d12';
    circle(ctx, x + Math.cos(p.facing) * 5, y - 8 + Math.sin(p.facing) * 4, 6);
    ctx.fillStyle = '#ffd23e';
    circle(ctx, x + Math.cos(p.facing) * 16, y + Math.sin(p.facing) * 12, 4);
    if (state.inv.torch === 1) {
      ctx.fillStyle = '#ff7b1c';
      circle(ctx, x + Math.cos(p.facing) * 20, y - 14 + Math.sin(p.facing) * 8, 5);
    }
    if (state.inv.axe === 1) {
      ctx.strokeStyle = '#8a6a38';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(p.facing + 2.4) * 10, y + Math.sin(p.facing + 2.4) * 10);
      ctx.lineTo(x + Math.cos(p.facing + 2.4) * 20, y + Math.sin(p.facing + 2.4) * 20);
      ctx.stroke();
    }
    if (p.swing > 0) {
      ctx.strokeStyle = `rgba(255,255,255,${p.swing})`;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(x, y, 46, p.facing - 1.1, p.facing + 1.1);
      ctx.stroke();
    }
    if (p.gatherTarget) {
      const frac = p.gatherProgress / 0.6;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x, y - 26, 10, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawWolves(state, cam) {
    for (const wolf of state.wolves) {
      const x = wolf.x - cam.x;
      const y = wolf.y - cam.y;
      const dir = Math.atan2(state.player.y - wolf.y, state.player.x - wolf.x);
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.ellipse(x, y + 10, 14, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#6f6f78';
      ctx.beginPath();
      ctx.ellipse(x, y, 16, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      const hx = x + Math.cos(dir) * 14;
      const hy = y + Math.sin(dir) * 8;
      ctx.beginPath();
      ctx.moveTo(hx - 6, hy - 6);
      ctx.lineTo(hx - 3, hy - 13);
      ctx.lineTo(hx, hy - 6);
      ctx.moveTo(hx + 6, hy - 6);
      ctx.lineTo(hx + 3, hy - 13);
      ctx.lineTo(hx, hy - 6);
      ctx.fill();
      circle(ctx, hx, hy, 8);
      ctx.fillStyle = isNight(state) ? '#ff3b30' : '#1c1c22';
      circle(ctx, hx + Math.cos(dir) * 3 - 2, hy - 2, 1.8);
      circle(ctx, hx + Math.cos(dir) * 3 + 3, hy - 2, 1.8);
      ctx.strokeStyle = '#6f6f78';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x - 14, y - 2);
      ctx.lineTo(x - 24, y - 8);
      ctx.stroke();
      if (wolf.health < 2) {
        bar(ctx, x - 14, y - 26, 28, 4, wolf.health / 2, '#ff3b30', 'rgba(0,0,0,0.5)');
      }
    }
  }

  function drawNight(state, cam) {
    if (!isNight(state)) return;
    lightCtx.clearRect(0, 0, CANVAS.width, CANVAS.height);
    lightCtx.fillStyle = 'rgba(7,11,38,0.66)';
    lightCtx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    lightCtx.globalCompositeOperation = 'destination-out';
    const holes = [{ x: state.player.x - cam.x, y: state.player.y - cam.y, r: state.inv.torch === 1 ? 260 : 170 }];
    if (state.campfire) holes.push({ x: state.campfire.x - cam.x, y: state.campfire.y - cam.y, r: 210 });
    for (const hole of holes) {
      const g = lightCtx.createRadialGradient(hole.x, hole.y, 10, hole.x, hole.y, hole.r);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.7, 'rgba(0,0,0,0.85)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lightCtx.fillStyle = g;
      lightCtx.beginPath();
      lightCtx.arc(hole.x, hole.y, hole.r, 0, Math.PI * 2);
      lightCtx.fill();
    }
    lightCtx.globalCompositeOperation = 'source-over';
    ctx.drawImage(light, 0, 0);
    // Moon.
    ctx.fillStyle = '#f4f1de';
    circle(ctx, CANVAS.width - 90, 70, 26);
    ctx.fillStyle = '#d8d4b8';
    circle(ctx, CANVAS.width - 98, 62, 6);
    circle(ctx, CANVAS.width - 80, 78, 4);
  }

  function drawHud(state) {
    const p = state.player;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(12, 12, 250, 64);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('♥', 22, 36);
    bar(ctx, 44, 24, 200, 14, p.health / VITALS.healthMax, '#e5484d', 'rgba(255,255,255,0.25)');
    ctx.fillText('🍗', 22, 62);
    bar(ctx, 44, 50, 200, 14, p.hunger / VITALS.hungerMax, '#f5a524', 'rgba(255,255,255,0.25)');
    // Day clock, top centre.
    const progress = (state.time % CLOCK.cycleSeconds) / CLOCK.cycleSeconds;
    const night = isNight(state);
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(CANVAS.width / 2 - 130, 12, 260, 44);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`Day ${state.day} — ${night ? 'Night' : 'Day'}`, CANVAS.width / 2, 31);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(CANVAS.width / 2 - 110, 47);
    ctx.lineTo(CANVAS.width / 2 + 110, 47);
    ctx.stroke();
    ctx.fillStyle = night ? '#8aa0ff' : '#ffd23e';
    circle(ctx, CANVAS.width / 2 - 110 + progress * 220, 47, 6);
    // Inventory, top right.
    const items = [
      ['🪵', state.inv.wood],
      ['🪨', state.inv.stone],
      ['🫐', state.inv.berries],
      ['🍖', state.inv.cooked],
      ['🔥', state.inv.torch],
      ['🪓', state.inv.axe],
    ];
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(CANVAS.width - 262, 12, 250, 44);
    ctx.font = '17px system-ui, sans-serif';
    ctx.textAlign = 'left';
    items.forEach(([icon, count], i) => {
      ctx.fillText(`${icon}${count}`, CANVAS.width - 250 + i * 41, 40);
    });
    // Context hint, bottom centre.
    ctx.font = '15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    const hint = state.ui.hint;
    if (hint) {
      const w = ctx.measureText(hint).width + 24;
      ctx.fillRect(CANVAS.width / 2 - w / 2, CANVAS.height - 40, w, 28);
      ctx.fillStyle = '#fff';
      ctx.fillText(hint, CANVAS.width / 2, CANVAS.height - 21);
    }
  }

  function drawCraftPanel(state) {
    if (!state.ui.craftOpen) return;
    const panel = { x: CANVAS.width / 2 - 260, y: 110, w: 520, h: 300 };
    ctx.fillStyle = 'rgba(10,14,10,0.92)';
    ctx.fillRect(panel.x, panel.y, panel.w, panel.h);
    ctx.strokeStyle = '#c9a86a';
    ctx.lineWidth = 2;
    ctx.strokeRect(panel.x, panel.y, panel.w, panel.h);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Craft — what will keep you alive?', CANVAS.width / 2, panel.y + 34);
    const rows = [
      ['1', '🔥 Campfire', `5 🪵 + 3 🪨`, state.inv.campfire === 1 ? 'BUILT' : state.inv.wood >= 5 && state.inv.stone >= 3 ? 'ready' : 'need more'],
      ['2', '🕯️ Torch', `2 🪵`, state.inv.torch === 1 ? 'HELD' : state.inv.wood >= 2 ? 'ready' : 'need more'],
      ['3', '🪓 Axe', `3 🪵 + 2 🪨`, state.inv.axe === 1 ? 'HELD' : state.inv.wood >= 3 && state.inv.stone >= 2 ? 'ready' : 'need more'],
      ['C', '🍖 Cook berries', `1 🫐 at the fire`, state.campfire && state.inv.berries > 0 ? 'ready' : 'need fire + berries'],
    ];
    ctx.font = '17px system-ui, sans-serif';
    rows.forEach(([key, name, cost, status], i) => {
      const y = panel.y + 78 + i * 52;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#fff';
      ctx.fillText(`[${key}]  ${name}`, panel.x + 24, y);
      ctx.textAlign = 'right';
      ctx.fillStyle = status === 'ready' ? '#7ee787' : '#c9c9c9';
      ctx.fillText(`${cost} — ${status}`, panel.x + panel.w - 24, y);
    });
    ctx.fillStyle = '#c9c9c9';
    ctx.font = '15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('B eats a berry · Q closes this panel · E gathers · Space swings the axe', CANVAS.width / 2, panel.y + panel.h - 20);
  }

  function drawScreen(state, screen, best) {
    const cam = camera(state);
    if (screen === SCREEN_TITLE) {
      drawTerrain(cam);
      drawTrees(state, cam);
      ctx.fillStyle = 'rgba(5,10,5,0.55)';
      ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd23e';
      ctx.font = 'bold 64px system-ui, sans-serif';
      ctx.fillText('EMBERFALL', CANVAS.width / 2, 250);
      ctx.fillStyle = '#fff';
      ctx.font = '22px system-ui, sans-serif';
      ctx.fillText('Survive three nights on the island. Gather, craft, keep the fire lit.', CANVAS.width / 2, 300);
      ctx.font = '18px system-ui, sans-serif';
      ctx.fillText('WASD move · E gather · Q craft · B eat · Space swing the axe', CANVAS.width / 2, 360);
      ctx.fillStyle = '#7ee787';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.fillText('Press Space or click to start', CANVAS.width / 2, 420);
      return;
    }
    drawTerrain(cam);
    drawCampfire(state, cam);
    drawTrees(state, cam);
    drawWolves(state, cam);
    drawPlayer(state, cam);
    drawNight(state, cam);
    drawHud(state);
    drawCraftPanel(state);
    if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 40px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Paused', CANVAS.width / 2, CANVAS.height / 2);
    }
    if (screen === SCREEN_OVER || screen === SCREEN_WIN) {
      ctx.fillStyle = 'rgba(5,8,5,0.72)';
      ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
      ctx.textAlign = 'center';
      if (screen === SCREEN_WIN) {
        ctx.fillStyle = '#ffd23e';
        ctx.font = 'bold 52px system-ui, sans-serif';
        ctx.fillText('You survived the long night!', CANVAS.width / 2, 300);
        ctx.fillStyle = '#fff';
        ctx.font = '22px system-ui, sans-serif';
        ctx.fillText(`Three dawns, ${state.wolvesDown} wolves beaten, score ${state.score}.`, CANVAS.width / 2, 350);
      } else {
        ctx.fillStyle = '#e5484d';
        ctx.font = 'bold 52px system-ui, sans-serif';
        ctx.fillText('The island keeps you.', CANVAS.width / 2, 300);
        ctx.fillStyle = '#fff';
        ctx.font = '22px system-ui, sans-serif';
        ctx.fillText(`You lasted ${state.day} day${state.day === 1 ? '' : 's'} · score ${state.score}.`, CANVAS.width / 2, 350);
      }
      ctx.fillStyle = '#7ee787';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.fillText('Press Space to try again', CANVAS.width / 2, 410);
    }
  }

  return { draw: drawScreen };
}
