// The screenshot scenes behind ?shot=day|night|craft|threat. Each one plays
// the real rules forward from a fresh world for a fixed stretch, steered by a
// small autopilot (walk to the nearest thing worth gathering, gather it,
// craft when the cost is covered, stand by the fire at night), so every frame
// is what a short game really looks like and the same seed always gives the
// same frame.
import { CLOCK, FIELD, GATHER, PLAYER, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, isNight, stepWorld } from './world.js';

function nearest(state, list) {
  let best = null;
  let bestDist = Infinity;
  for (const item of list) {
    const d = Math.hypot(item.x - state.player.x, item.y - state.player.y);
    if (d < bestDist) {
      bestDist = d;
      best = item;
    }
  }
  return best;
}

function nearestGatherable(state) {
  const trees = state.trees.filter((t) => t.alive);
  const rocks = state.rocks.filter((r) => r.alive);
  const bushes = state.bushes.filter((b) => b.berries > 0);
  const tree = nearest(state, trees);
  const rock = nearest(state, rocks);
  const bush = nearest(state, bushes);
  let best = null;
  let bestDist = Infinity;
  for (const cand of [tree, rock, bush]) {
    if (!cand) continue;
    const d = Math.hypot(cand.x - state.player.x, cand.y - state.player.y);
    if (d < bestDist) {
      bestDist = d;
      best = cand;
    }
  }
  return best;
}

/** The autopilot's one input for this step: gather by day, guard the fire by night. */
function autopilot(world) {
  const { state } = world;
  const player = state.player;
  const input = { moveX: 0, moveY: 0, gather: false, attack: false, craft: null, cook: false, eat: false, toggleCraft: false };
  const night = isNight(state);
  // Craft the moment the cost is covered: fire first, then axe, then torch.
  if (state.inv.campfire === 0 && state.inv.wood >= 5 && state.inv.stone >= 3) input.craft = 'campfire';
  else if (state.inv.axe === 0 && state.inv.wood >= 3 && state.inv.stone >= 2) input.craft = 'axe';
  else if (state.inv.torch === 0 && state.inv.wood >= 2) input.craft = 'torch';
  else if (state.inv.berries > 0 && state.campfire) input.cook = true;
  if (night && state.campfire) {
    const fireD = Math.hypot(player.x - state.campfire.x, player.y - state.campfire.y);
    if (fireD > 90) {
      input.moveX = (state.campfire.x - player.x) / (fireD || 1);
      input.moveY = (state.campfire.y - player.y) / (fireD || 1);
      return input;
    }
  }
  const target = nearestGatherable(state);
  if (target) {
    const dx = target.x - player.x;
    const dy = target.y - player.y;
    const d = Math.hypot(dx, dy);
    if (d > PLAYER.gatherRange * 0.7) {
      input.moveX = dx / d;
      input.moveY = dy / d;
    } else {
      input.gather = true;
    }
  }
  // At night a wolf close by gets the axe.
  if (state.inv.axe === 1 && state.wolves.length > 0) {
    const wolf = nearest(state, state.wolves);
    const d = Math.hypot(wolf.x - player.x, wolf.y - player.y);
    if (d < PLAYER.attackRange + 20) {
      player.facing = Math.atan2(wolf.y - player.y, wolf.x - player.x);
      input.attack = true;
    }
  }
  return input;
}

/** Run the world forward `seconds` with the autopilot, or until `stop` says so. */
function runFor(world, seconds, stop) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    stepWorld(world, STEP, autopilot(world));
    if (world.state.over) break;
    if (stop && stop(world.state)) break;
  }
}

/**
 * Set the world to the named scene (day, night, craft or threat) and return
 * the world and the screen to draw over it. Any other name is day.
 */
export function stageShot(name, seed) {
  const world = createWorld(createRandom(seed));
  const { state } = world;
  if (name === 'night') {
    // Wait until a wolf has closed in under the torchlight, so the threat is
    // on screen and not still walking in from the dark edge.
    runFor(world, CLOCK.daySeconds + 40, (s) => {
      if (!isNight(s) || s.wolves.length === 0) return false;
      const wolf = nearest(s, s.wolves);
      return Math.hypot(wolf.x - s.player.x, wolf.y - s.player.y) < 200;
    });
  } else if (name === 'craft') {
    runFor(world, 58);
    state.ui.craftOpen = true;
  } else if (name === 'threat') {
    runFor(world, 210, (s) => {
      if (!isNight(s) || s.wolves.length === 0) return false;
      const wolf = nearest(s, s.wolves);
      const d = Math.hypot(wolf.x - s.player.x, wolf.y - s.player.y);
      return d < 150 && s.player.swing > 0;
    });
    // The shot wants the wolf close and the axe mid-swing: step the player
    // toward the nearest wolf until it is in range, then swing.
    for (let i = 0; i < 60 * 6 && state.wolves.length > 0; i += 1) {
      const wolf = nearest(state, state.wolves);
      const d = Math.hypot(wolf.x - state.player.x, wolf.y - state.player.y);
      if (d < 70 && state.inv.axe === 1) {
        state.player.facing = Math.atan2(wolf.y - state.player.y, wolf.x - state.player.x);
        stepWorld(world, STEP, { moveX: 0, moveY: 0, gather: false, attack: true, craft: null, cook: false, eat: false, toggleCraft: false });
        if (state.player.swing > 0) break;
      } else {
        stepWorld(world, STEP, {
          moveX: (wolf.x - state.player.x) / (d || 1),
          moveY: (wolf.y - state.player.y) / (d || 1),
          gather: false, attack: false, craft: null, cook: false, eat: false, toggleCraft: false,
        });
      }
      if (state.over) break;
    }
  } else {
    runFor(world, 30);
  }
  return { world, screen: 'play', best: state.score };
}
