// Emberfall's world: the island, the survivor, the wolves, and the rules that
// turn gathering into crafting and crafting into surviving the night.
// The live game and the screenshot scenes both drive this file's step().
import { CANVAS, CLOCK, CRAFT, FIELD, GATHER, PLAYER, SCORE, START, VITALS, WOLF } from './config.js';

export const EVENT_NONE = 0;
export const EVENT_HIT = 1;
export const EVENT_GATHER = 2;
export const EVENT_CRAFT = 4;
export const EVENT_WOLF_DOWN = 8;
export const EVENT_OVER = 16;
export const EVENT_WIN = 32;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function scatter(random, count, margin, avoid) {
  const points = [];
  let guard = 0;
  while (points.length < count && guard < count * 40) {
    guard += 1;
    const x = random.range(margin, FIELD.width - margin);
    const y = random.range(margin, FIELD.height - margin);
    if (avoid && dist(x, y, avoid.x, avoid.y) < avoid.radius) continue;
    if (points.some((p) => dist(x, y, p.x, p.y) < 70)) continue;
    points.push({ x, y });
  }
  return points;
}

export function createWorld(random) {
  const pond = START.pond;
  const home = { x: FIELD.width / 2, y: FIELD.height / 2 };
  const trees = scatter(random, START.trees, 60, pond).map((p) => ({
    ...p, kind: 'tree', hits: GATHER.treeHits, alive: true, respawnIn: 0, sway: random.range(0, Math.PI * 2),
  }));
  const rocks = scatter(random, START.rocks, 60, pond).map((p) => ({
    ...p, kind: 'rock', hits: GATHER.rockHits, alive: true, size: random.range(14, 22),
  }));
  const bushes = scatter(random, START.bushes, 60, pond).map((p) => ({
    ...p, kind: 'bush', berries: GATHER.bushBerries, regrowIn: 0,
  }));
  return {
    random,
    state: {
      time: 0,
      day: 1,
      over: false,
      won: false,
      score: 0,
      gathered: 0,
      wolvesDown: 0,
      wolfSpawnIn: 8,
      player: {
        x: home.x, y: home.y, facing: 0, health: VITALS.healthMax, hunger: VITALS.hungerMax,
        gatherTarget: null, gatherProgress: 0, attackIn: 0, swing: 0,
      },
      inv: { wood: 0, stone: 0, berries: 0, cooked: 0, torch: 0, axe: 0, campfire: 0 },
      campfire: null,
      trees,
      rocks,
      bushes,
      wolves: [],
      ui: { craftOpen: false, hint: '' },
    },
  };
}

export function isNight(state) {
  return (state.time % CLOCK.cycleSeconds) >= CLOCK.daySeconds;
}

export function dayProgress(state) {
  return (state.time % CLOCK.cycleSeconds) / CLOCK.cycleSeconds;
}

function nearestResource(state, kind) {
  const { player } = state;
  const list = kind === 'tree' ? state.trees : kind === 'rock' ? state.rocks : state.bushes;
  let best = null;
  let bestDist = Infinity;
  for (const item of list) {
    if (!item.alive && kind !== 'bush') continue;
    if (kind === 'bush' && item.berries <= 0) continue;
    const d = dist(player.x, player.y, item.x, item.y);
    if (d < bestDist) {
      bestDist = d;
      best = item;
    }
  }
  return bestDist <= PLAYER.gatherRange ? best : null;
}

function nearestTreeOrRock(state) {
  const tree = nearestResource(state, 'tree');
  const rock = nearestResource(state, 'rock');
  if (!tree) return rock;
  if (!rock) return tree;
  const { player } = state;
  return dist(player.x, player.y, tree.x, tree.y) <= dist(player.x, player.y, rock.x, rock.y) ? tree : rock;
}

function tryCraft(state, kind) {
  const cost = CRAFT[kind];
  if (!cost) return false;
  if (kind === 'campfire' && state.inv.campfire === 1) return false;
  if (kind === 'torch' && state.inv.torch === 1) return false;
  if (kind === 'axe' && state.inv.axe === 1) return false;
  if (state.inv.wood < cost.wood || state.inv.stone < (cost.stone ?? 0)) return false;
  state.inv.wood -= cost.wood;
  state.inv.stone -= cost.stone ?? 0;
  if (kind === 'campfire') {
    state.inv.campfire = 1;
    state.campfire = { x: state.player.x, y: state.player.y + 30 };
  } else if (kind === 'torch') {
    state.inv.torch = 1;
  } else if (kind === 'axe') {
    state.inv.axe = 1;
  }
  return true;
}

function stepWolves(world, dt) {
  const { state, random } = world;
  const night = isNight(state);
  if (night && state.wolves.length < WOLF.maxAlive) {
    state.wolfSpawnIn -= dt;
    if (state.wolfSpawnIn <= 0) {
      state.wolfSpawnIn = 12;
      const edge = random.int(0, 3);
      const m = WOLF.spawnEdge;
      const x = edge === 0 ? random.range(0, FIELD.width) : edge === 1 ? random.range(0, FIELD.width) : edge === 2 ? m : FIELD.width - m;
      const y = edge === 0 ? m : edge === 1 ? FIELD.height - m : random.range(0, FIELD.height);
      state.wolves.push({ x, y, health: WOLF.health, attackIn: 0 });
    }
  }
  for (let i = state.wolves.length - 1; i >= 0; i -= 1) {
    const wolf = state.wolves[i];
    const d = dist(wolf.x, wolf.y, state.player.x, state.player.y);
    const fire = state.campfire;
    const fireDist = fire ? dist(wolf.x, wolf.y, fire.x, fire.y) : Infinity;
    let vx = 0;
    let vy = 0;
    if (night && fireDist > WOLF.campfireKeepOut) {
      vx = (state.player.x - wolf.x) / (d || 1);
      vy = (state.player.y - wolf.y) / (d || 1);
    } else if (!night || fireDist <= WOLF.campfireKeepOut) {
      // Daybreak, or the fire holds it off: it circles the fire's edge or flees.
      const away = night ? { x: fire.x - wolf.x, y: fire.y - wolf.y } : { x: wolf.x - state.player.x, y: wolf.y - state.player.y };
      const len = Math.hypot(away.x, away.y) || 1;
      vx = away.x / len;
      vy = away.y / len;
      if (!night && d > 520) {
        state.wolves.splice(i, 1);
        continue;
      }
    }
    wolf.x += vx * WOLF.speed * dt;
    wolf.y += vy * WOLF.speed * dt;
    wolf.x = Math.max(10, Math.min(FIELD.width - 10, wolf.x));
    wolf.y = Math.max(10, Math.min(FIELD.height - 10, wolf.y));
    wolf.attackIn -= dt;
    if (night && d < WOLF.attackRange + PLAYER.radius && wolf.attackIn <= 0) {
      wolf.attackIn = WOLF.attackCooldownSeconds;
      state.player.health -= VITALS.wolfHitDamage;
      return EVENT_HIT;
    }
  }
  return EVENT_NONE;
}

/**
 * Advance the world one fixed step. `input` is { moveX, moveY, gather,
 * attack, craft, cook, eat, toggleCraft } — the live keyboard/mouse driver
 * and the screenshot autopilot both speak this shape.
 */
export function stepWorld(world, dt, input) {
  const { state } = world;
  if (state.over) return EVENT_NONE;
  let events = EVENT_NONE;
  state.time += dt;
  state.day = Math.floor(state.time / CLOCK.cycleSeconds) + 1;
  const player = state.player;

  // Movement, with the pond and the trees and rocks in the way.
  const len = Math.hypot(input.moveX, input.moveY) || 1;
  const nx = input.moveX / len;
  const ny = input.moveY / len;
  const moving = input.moveX !== 0 || input.moveY !== 0;
  if (moving) {
    player.facing = Math.atan2(ny, nx);
    player.x += nx * PLAYER.speed * dt;
    player.y += ny * PLAYER.speed * dt;
  }
  player.x = Math.max(PLAYER.radius, Math.min(FIELD.width - PLAYER.radius, player.x));
  player.y = Math.max(PLAYER.radius, Math.min(FIELD.height - PLAYER.radius, player.y));
  const pondD = dist(player.x, player.y, START.pond.x, START.pond.y);
  if (pondD < START.pond.radius + PLAYER.radius) {
    const push = (START.pond.radius + PLAYER.radius - pondD) || 1;
    player.x += ((player.x - START.pond.x) / (pondD || 1)) * push;
    player.y += ((player.y - START.pond.y) / (pondD || 1)) * push;
  }
  for (const tree of state.trees) {
    if (!tree.alive) continue;
    const d = dist(player.x, player.y, tree.x, tree.y);
    if (d < 16 + PLAYER.radius && d > 0) {
      player.x += ((player.x - tree.x) / d) * (16 + PLAYER.radius - d);
      player.y += ((player.y - tree.y) / d) * (16 + PLAYER.radius - d);
    }
  }

  // Gathering: hold E beside a tree, a rock or a berry bush.
  const target = nearestTreeOrRock(state) ?? nearestResource(state, 'bush');
  if (input.gather && target && !moving) {
    if (player.gatherTarget !== target) {
      player.gatherTarget = target;
      player.gatherProgress = 0;
    }
    player.gatherProgress += dt;
    if (player.gatherProgress >= GATHER.channelSeconds) {
      player.gatherProgress = 0;
      player.gatherTarget = null;
      if (target.kind === 'tree') {
        target.hits -= 1;
        state.inv.wood += GATHER.treeWood;
        state.gathered += 1;
        if (target.hits <= 0) {
          target.alive = false;
          target.respawnIn = GATHER.treeRespawnSeconds;
        }
      } else if (target.kind === 'rock') {
        target.hits -= 1;
        state.inv.stone += GATHER.rockStone;
        state.gathered += 1;
        if (target.hits <= 0) target.alive = false;
      } else {
        target.berries = 0;
        target.regrowIn = GATHER.bushRegrowSeconds;
        state.inv.berries += GATHER.bushBerries;
        state.gathered += 1;
      }
      state.score += SCORE.perGather;
      events |= EVENT_GATHER;
    }
  } else {
    player.gatherTarget = null;
    player.gatherProgress = 0;
  }

  // Crafting and eating.
  if (input.toggleCraft) state.ui.craftOpen = !state.ui.craftOpen;
  if (input.craft && tryCraft(state, input.craft)) events |= EVENT_CRAFT;
  if (input.cook && state.campfire && state.inv.berries > 0) {
    state.inv.berries -= 1;
    state.inv.cooked += 1;
    events |= EVENT_CRAFT;
  }
  if (input.eat) {
    if (state.inv.cooked > 0) {
      state.inv.cooked -= 1;
      player.hunger = Math.min(VITALS.hungerMax, player.hunger + VITALS.cookedHunger);
      player.health = Math.min(VITALS.healthMax, player.health + VITALS.cookedHeal);
    } else if (state.inv.berries > 0) {
      state.inv.berries -= 1;
      player.hunger = Math.min(VITALS.hungerMax, player.hunger + VITALS.berryHunger);
    }
  }

  // The axe swing.
  player.attackIn -= dt;
  player.swing = Math.max(0, player.swing - dt * 3);
  if (input.attack && state.inv.axe === 1 && player.attackIn <= 0) {
    player.attackIn = 0.45;
    player.swing = 1;
    for (let i = state.wolves.length - 1; i >= 0; i -= 1) {
      const wolf = state.wolves[i];
      const d = dist(player.x, player.y, wolf.x, wolf.y);
      if (d > PLAYER.attackRange + WOLF.radius) continue;
      const angle = Math.atan2(wolf.y - player.y, wolf.x - player.x);
      let diff = Math.abs(angle - player.facing);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      if (diff > PLAYER.attackArc) continue;
      wolf.health -= 1;
      if (wolf.health <= 0) {
        state.wolves.splice(i, 1);
        state.wolvesDown += 1;
        state.score += SCORE.perWolf;
        events |= EVENT_WOLF_DOWN;
      }
    }
  }

  // Hunger, health, and the long night's wolves.
  player.hunger = Math.max(0, player.hunger - VITALS.hungerDrainPerSecond * dt);
  if (player.hunger <= 0) player.health -= VITALS.starveDamagePerSecond * dt;
  else if (player.hunger > VITALS.regenHungerAbove) player.health = Math.min(VITALS.healthMax, player.health + VITALS.regenPerSecond * dt);
  events |= stepWolves(world, dt);

  // Regrowth and respawns.
  for (const tree of state.trees) {
    if (!tree.alive) {
      tree.respawnIn -= dt;
      if (tree.respawnIn <= 0) {
        tree.alive = true;
        tree.hits = GATHER.treeHits;
      }
    }
  }
  for (const bush of state.bushes) {
    if (bush.berries <= 0) {
      bush.regrowIn -= dt;
      if (bush.regrowIn <= 0) bush.berries = GATHER.bushBerries;
    }
  }

  // Win by surviving three dawns; lose when health runs out.
  if (state.time >= CLOCK.daysToWin * CLOCK.cycleSeconds) {
    state.won = true;
    state.over = true;
    state.score += CLOCK.daysToWin * SCORE.perDay;
    return events | EVENT_WIN;
  }
  if (player.health <= 0) {
    player.health = 0;
    state.over = true;
    return events | EVENT_OVER;
  }
  return events;
}
