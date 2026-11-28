export type Rng = () => number;

/**
 * Creates a deterministic pseudo-random number generator (Mulberry32)
 * returning floats in the range [0, 1).
 */
export function createRng(seed: number): Rng {
  if (!Number.isFinite(seed)) {
    throw new Error(`RNG seed must be a finite number (got ${seed}).`);
  }

  let state = seed >>> 0;

  return (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Returns a deterministic integer in [min, max] (inclusive).
 */
export function nextInt(rng: Rng, min: number, max: number): number {
  if (!Number.isInteger(min) || !Number.isInteger(max)) {
    throw new Error(`nextInt bounds must be integers (got min=${min}, max=${max}).`);
  }
  if (min > max) {
    throw new Error(`nextInt min cannot exceed max (got min=${min}, max=${max}).`);
  }

  const span = max - min + 1;
  return min + Math.floor(rng() * span);
}

/**
 * Returns true with the given probability in [0, 1].
 */
export function nextBool(rng: Rng, probability: number): boolean {
  if (!Number.isFinite(probability) || probability < 0 || probability > 1) {
    throw new Error(`nextBool probability must be in [0, 1] (got ${probability}).`);
  }
  if (probability === 0) return false;
  if (probability === 1) return true;

  return rng() < probability;
}