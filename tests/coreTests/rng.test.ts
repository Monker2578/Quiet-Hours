import { describe, expect, it } from 'vitest';
import { createRng, nextBool, nextInt } from '../../src/core/rng';

describe('seeded RNG', () => {
  it('produces identical sequences for the same seed', () => {
    const rngA = createRng(12345);
    const rngB = createRng(12345);

    const seqA = Array.from({ length: 50 }, () => rngA());
    const seqB = Array.from({ length: 50 }, () => rngB());

    expect(seqA).toEqual(seqB);
  });

  it('produces different sequences for different seeds', () => {
    const rngA = createRng(12345);
    const rngB = createRng(67890);

    const seqA = Array.from({ length: 20 }, () => rngA());
    const seqB = Array.from({ length: 20 }, () => rngB());

    expect(seqA).not.toEqual(seqB);
  });

  it('returns floats strictly within [0, 1)', () => {
    const rng = createRng(999);

    for (let i = 0; i < 1000; i += 1) {
      const value = rng();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it('throws when given a non-finite seed', () => {
    expect(() => createRng(Number.NaN)).toThrowError(/finite number/);
    expect(() => createRng(Number.POSITIVE_INFINITY)).toThrowError(/finite number/);
  });
});

describe('nextInt', () => {
  it('returns integers within [min, max] inclusive and hits both bounds', () => {
    const rng = createRng(42);
    const seen = new Set<number>();

    for (let i = 0; i < 500; i += 1) {
      const value = nextInt(rng, -2, 3);
      expect(Number.isInteger(value)).toBe(true);
      expect(value).toBeGreaterThanOrEqual(-2);
      expect(value).toBeLessThanOrEqual(3);
      seen.add(value);
    }

    expect(seen).toEqual(new Set([-2, -1, 0, 1, 2, 3]));
  });

  it('handles equal min and max bounds', () => {
    const rng = createRng(7);
    expect(nextInt(rng, 5, 5)).toBe(5);
  });

  it('is deterministic for the same seed', () => {
    const rngA = createRng(2026);
    const rngB = createRng(2026);

    const rollsA = Array.from({ length: 30 }, () => nextInt(rngA, 1, 100));
    const rollsB = Array.from({ length: 30 }, () => nextInt(rngB, 1, 100));

    expect(rollsA).toEqual(rollsB);
  });

  it('throws on invalid bounds', () => {
    const rng = createRng(1);
    expect(() => nextInt(rng, 5, 4)).toThrowError(/min cannot exceed max/);
    expect(() => nextInt(rng, 1.5, 4)).toThrowError(/integers/);
  });
});

describe('nextBool', () => {
  it('always returns false for probability 0 and true for probability 1', () => {
    const rng = createRng(101);

    for (let i = 0; i < 50; i += 1) {
      expect(nextBool(rng, 0)).toBe(false);
      expect(nextBool(rng, 1)).toBe(true);
    }
  });

  it('matches expected probability distribution roughly and deterministically', () => {
    const rngA = createRng(888);
    const rngB = createRng(888);

    const resultsA = Array.from({ length: 1000 }, () => nextBool(rngA, 0.25));
    const resultsB = Array.from({ length: 1000 }, () => nextBool(rngB, 0.25));

    expect(resultsA).toEqual(resultsB);

    const trueCount = resultsA.filter(Boolean).length;
    expect(trueCount).toBeGreaterThan(200);
    expect(trueCount).toBeLessThan(300);
  });

  it('throws when probability is outside [0, 1]', () => {
    const rng = createRng(1);
    expect(() => nextBool(rng, -0.01)).toThrowError(/\[0, 1\]/);
    expect(() => nextBool(rng, 1.01)).toThrowError(/\[0, 1\]/);
  });
});