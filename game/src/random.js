// Seeded random numbers (mulberry32): the same seed always grows the same
// island, so a screenshot staged with ?seed=N is the same frame every run.
export function createRandom(seed) {
  let state = (seed >>> 0) || 1;
  function next() {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return {
    next,
    range(min, max) {
      return min + next() * (max - min);
    },
    int(min, max) {
      return Math.floor(this.range(min, max + 1));
    },
    pick(list) {
      return list[Math.floor(next() * list.length)];
    },
  };
}

// A tiny helper the renderer uses to draw a soft light pool at night.
export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}
