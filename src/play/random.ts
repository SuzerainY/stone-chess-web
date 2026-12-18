const mulberryIncrement = 0x6d2b79f5;
const twoTo32 = 4_294_967_296;

export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + mulberryIncrement) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / twoTo32;
  };
}

export function randomSeed(random: () => number): number {
  return Math.floor(random() * twoTo32);
}
