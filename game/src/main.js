// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens: title,
// play, paused and game over (or the win screen after three dawns).
//
// ?seed=N fixes the island. ?shot=day|night|craft|threat (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { CANVAS, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_OVER, EVENT_WIN, stepWorld } from './world.js';
import { createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem('emberfall-best') ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem('emberfall-best', String(value));
  } catch {
    // Storage can be off (private windows): the best score lasts this visit.
  }
}

function hintFor(world) {
  const { state } = world;
  if (state.over) return '';
  if (state.ui.craftOpen) return '1 campfire · 2 torch · 3 axe · C cook · Q close';
  const p = state.player;
  if (p.gatherTarget) return 'Gathering…';
  if (state.inv.campfire === 0) return 'E gathers wood and stone · Q crafts the campfire';
  if (state.inv.axe === 0) return 'E gathers · Q crafts an axe before dark';
  if (state.wolves.length > 0) return 'A wolf is near — Space swings the axe, the fire holds them off';
  return 'E gather · Q craft · B eat · Space swing the axe';
}

function runShot(name) {
  const { world, screen } = stageShot(name, seed);
  world.state.ui.hint = hintFor(world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, screen, world.state.score);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const world = createWorld(createRandom(seed));
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen
  // changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    const fresh = createWorld(createRandom(seed));
    world.state = fresh.state;
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Survive three nights.');
  }

  function endGame(won) {
    screen = won ? SCREEN_WIN : SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(won ? `You survived! Score ${world.state.score}.` : `Game over. Score ${world.state.score}.`);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const reading = input.read(world.state.player);
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN) {
      if (reading.attack) startGame();
    } else if (screen === SCREEN_PLAY) {
      // Edge-triggered keys fire once: only the first sub-step of this frame
      // sees them, later sub-steps see a cleared copy.
      let stepInput = reading;
      while (accumulator >= STEP) {
        const events = stepWorld(world, STEP, stepInput);
        accumulator -= STEP;
        stepInput = { ...reading, craft: null, cook: false, eat: false, toggleCraft: false, attack: false };
        if (events & EVENT_WIN) {
          endGame(true);
          break;
        }
        if (events & EVENT_OVER) {
          endGame(false);
          break;
        }
      }
    }
    if (screen === SCREEN_PLAY || screen === SCREEN_TITLE) {
      // The title screen idles the world behind it so the island is alive.
      if (screen === SCREEN_TITLE) stepWorld(world, STEP, { moveX: 0, moveY: 0, gather: false, attack: false, craft: null, cook: false, eat: false, toggleCraft: false });
    }
    world.state.ui.hint = hintFor(world);
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting wolves hunt unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });
  canvas.addEventListener('click', () => {
    if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
  });

  announce('Emberfall. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
