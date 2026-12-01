# Emberfall — Survive the Long Night

A complete survival game for make.fun's best-survival-game bounty. You are a
survivor on a small island with three nights ahead of you: gather wood, stone
and berries by day, craft a campfire, a torch and an axe, cook what you pick,
and keep the wolves — who hunt only after dark — out of the firelight.

## How to play

- **WASD / arrows** — move
- **E** (hold) — gather the nearest tree, rock or berry bush
- **Q** — open the craft panel; **1** campfire (5 wood + 3 stone), **2** torch
  (2 wood), **3** axe (3 wood + 2 stone)
- **C** — cook a berry at the campfire (restores more hunger, heals a little)
- **B** — eat a berry (cooked berries first)
- **Space / click** — swing the axe (wolves take two hits)

Health drains when hunger hits zero, and a wolf's bite costs 12 health. The
fire holds wolves off at a distance; the torch widens your light at night.
Survive three dawns to win.

## Files

- `game/index.html` + `game/src/*.js` — the game, plain static files, no
  library and no network request. `?seed=N` fixes the island; `?shot=day |
  night | craft | threat` stages a screenshot scene and sets
  `window.__shotReady`.
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with the vendored make.fun library.
- `serve.ts` — `node serve.ts` serves `game/` on http://localhost:8080.
- `shots.json` — the four screenshots and the scene each one shows.
- `vendor/makefun-game.ts` — the kit's copy, unchanged.

## Play-test

Serve `game/` and open it in a desktop browser, or run the screenshot pass:
each `?shot=` scene plays the real rules forward from a fresh world with a
seeded autopilot, so the screenshots are real renders of the game's own code.

## Screenshots

1. `1-day.jpg` — day: gathering wood beside the trees, campfire built.
2. `2-night.jpg` — night: campfire glow, torch lit, a wolf circling the fire.
3. `3-craft.jpg` — the craft panel open: campfire, torch, axe and cooking.
4. `4-threat.jpg` — a wolf closing in at night, axe mid-swing.
