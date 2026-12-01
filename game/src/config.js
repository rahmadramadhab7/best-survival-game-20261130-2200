// Emberfall — survival game constants. One file, one job: every number the
// world, the renderer and the screenshot scenes agree on lives here.
export const CANVAS = { width: 1280, height: 720 };
export const FIELD = { width: 1600, height: 1000 };
export const STEP = 1 / 60;
export const PLAYER = {
  radius: 14,
  speed: 175,
  gatherRange: 64,
  attackRange: 58,
  attackArc: 1.9,
};
export const VITALS = {
  healthMax: 100,
  hungerMax: 100,
  hungerDrainPerSecond: 0.45,
  starveDamagePerSecond: 2,
  regenPerSecond: 0.6,
  regenHungerAbove: 60,
  berryHunger: 25,
  cookedHunger: 45,
  cookedHeal: 6,
  wolfHitDamage: 12,
};
export const CLOCK = {
  daySeconds: 75,
  nightSeconds: 45,
  get cycleSeconds() {
    return this.daySeconds + this.nightSeconds;
  },
  daysToWin: 3,
};
export const GATHER = {
  channelSeconds: 0.6,
  treeWood: 3,
  treeHits: 3,
  rockStone: 2,
  rockHits: 3,
  bushBerries: 2,
  treeRespawnSeconds: 60,
  bushRegrowSeconds: 45,
};

export const CRAFT = {
  campfire: { wood: 5, stone: 3 },
  torch: { wood: 2 },
  axe: { wood: 3, stone: 2 },
};
export const WOLF = {
  radius: 13,
  speed: 186, // a touch faster than the survivor: the fire, not your feet, saves you
  health: 2,
  attackRange: 28,
  attackCooldownSeconds: 1.0,
  maxAlive: 3,
  campfireKeepOut: 150,
  spawnEdge: 60,
};
export const SCORE = {
  perDay: 100,
  perWolf: 20,
  perGather: 1,
};
export const START = {
  trees: 26,
  rocks: 12,
  bushes: 10,
  pond: { x: 1180, y: 700, radius: 130 },
};
