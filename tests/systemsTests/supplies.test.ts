import { describe, expect, it } from 'vitest';
import { config } from '../../src/core/config';
import { createEventBus } from '../../src/core/events';
import { createGameState, startNight, type NightNumber } from '../../src/state/gameState';
import { drainSanity } from '../../src/systems/sanity';
import {
  canEatRamen,
  canRefill,
  drink,
  eatCandy,
  eatRamen,
  isReady,
  isRefillComplete,
  pourWater,
  ramenAfterEating,
  startMicrowave,
  startRefill,
} from '../../src/systems/supplies';

describe('supplies ramen cap arithmetic (Milestone 0 compatibility)', () => {
  describe('canEatRamen', () => {
    it('returns true when count is below the configured game cap of 5', () => {
      expect(canEatRamen(0, config)).toBe(true);
      expect(canEatRamen(1, config)).toBe(true);
      expect(canEatRamen(4, config)).toBe(true);
    });

    it('returns false at and above the cap boundary', () => {
      expect(canEatRamen(5, config)).toBe(false);
      expect(canEatRamen(6, config)).toBe(false);
    });

    it('respects a custom ramen gameCap in config', () => {
      const customConfig = structuredClone(config);
      customConfig.tuning.supplies.ramen.gameCap = 2;

      expect(canEatRamen(1, customConfig)).toBe(true);
      expect(canEatRamen(2, customConfig)).toBe(false);
    });

    it('throws on negative or non-integer counts', () => {
      expect(() => canEatRamen(-1, config)).toThrowError(/non-negative integer/);
      expect(() => canEatRamen(2.5, config)).toThrowError(/non-negative integer/);
      expect(() => canEatRamen(Number.NaN, config)).toThrowError(/non-negative integer/);
    });
  });

  describe('ramenAfterEating', () => {
    it('increments the count by 1 while below the cap', () => {
      expect(ramenAfterEating(0, config)).toBe(1);
      expect(ramenAfterEating(3, config)).toBe(4);
      expect(ramenAfterEating(4, config)).toBe(5);
    });

    it('clamps at the cap boundary and never exceeds 5', () => {
      expect(ramenAfterEating(5, config)).toBe(5);
      expect(ramenAfterEating(7, config)).toBe(5);
    });

    it('respects a custom ramen gameCap in config', () => {
      const customConfig = structuredClone(config);
      customConfig.tuning.supplies.ramen.gameCap = 3;

      expect(ramenAfterEating(2, customConfig)).toBe(3);
      expect(ramenAfterEating(3, customConfig)).toBe(3);
    });

    it('throws on negative or non-integer counts', () => {
      expect(() => ramenAfterEating(-1, config)).toThrowError(/non-negative integer/);
      expect(() => ramenAfterEating(1.2, config)).toThrowError(/non-negative integer/);
    });
  });
});

describe('supplies state machines and rules', () => {
  it('candy restores 20 sanity, decrements owned, and rejects when zero owned', () => {
    const state = createGameState('single', config);
    const bus = createEventBus();
    state.inventory.candy = 1;
    drainSanity(state, 50, 'test', config, bus);

    const first = eatCandy(state, config, bus);
    expect(first).toEqual({ ok: true, sanityRestored: 20 });
    expect(state.inventory.candy).toBe(0);
    expect(state.nightState.sanity).toBe(70);

    const second = eatCandy(state, config, bus);
    expect(second).toEqual({ ok: false, reason: 'none-owned' });
    expect(state.nightState.sanity).toBe(70);
  });

  it('requires poured water before starting microwave and tracks readiness by in-game minutes', () => {
    const state = createGameState('single', config);
    const bus = createEventBus();
    state.inventory.ramen = 1;

    // Cannot microwave dry ramen
    expect(startMicrowave(state, 10, true, config, bus)).toEqual({
      ok: false,
      reason: 'not-poured',
    });

    // Cannot pour without water
    expect(pourWater(state, config, bus)).toEqual({ ok: false, reason: 'no-water' });

    // Give water, pour, then microwave at minute 10
    state.nightState.waterLevel.small = 2;
    expect(pourWater(state, config, bus)).toEqual({ ok: true });
    expect(state.nightState.waterLevel.small).toBe(1);

    expect(startMicrowave(state, 10, true, config, bus)).toEqual({
      ok: true,
      readyAtGameMinute: 13,
    });

    expect(isReady(state, 12, config, bus)).toBe(false);
    expect(isReady(state, 13, config, bus)).toBe(true);
    expect(isReady(state, 60, config, bus)).toBe(true);
  });

  it('eating ready ramen restores 60 sanity and increments ramenEaten', () => {
    const state = createGameState('single', config);
    const bus = createEventBus();
    state.inventory.ramen = 1;
    state.nightState.waterLevel.small = 1;
    drainSanity(state, 80, 'test', config, bus);

    pourWater(state, config, bus);
    startMicrowave(state, 20, true, config, bus);

    const res = eatRamen(state, 23, true, config, bus);
    expect(res).toEqual({ ok: true, sanityRestored: 60, ramenEaten: 1 });
    expect(state.nightState.sanity).toBe(80);
    expect(state.ramenEaten).toBe(1);
    expect(state.inventory.ramen).toBe(0);
  });

  it('enforces the 5-bowl whole-game cap across nights even after startNight resets', () => {
    const state = createGameState('single', config);
    const bus = createEventBus();
    let capEvents = 0;
    bus.on('ramenCapReached', () => {
      capEvents += 1;
    });

    state.inventory.ramen = 6;

    for (let i = 1; i <= 5; i += 1) {
      startNight(state, i as NightNumber, config);
      state.nightState.waterLevel.small = 1;
      expect(pourWater(state, config, bus)).toEqual({ ok: true });
      expect(startMicrowave(state, 0, true, config, bus).ok).toBe(true);
      const ate = eatRamen(state, 3, true, config, bus);
      expect(ate.ok).toBe(true);
    }

    expect(state.ramenEaten).toBe(5);
    expect(capEvents).toBe(1);

    // Advance to a fresh night: cap must still hold
    startNight(state, 5, config);
    state.nightState.waterLevel.small = 1;
    expect(pourWater(state, config, bus)).toEqual({ ok: false, reason: 'cap-reached' });
    expect(eatRamen(state, 10, true, config, bus)).toEqual({
      ok: false,
      reason: 'cap-reached',
    });
  });

  it('refills both small (3 drinks) and big (10 drinks) bottles in 36 in-game minutes and handles drinking', () => {
    const state = createGameState('single', config);
    const bus = createEventBus();
    state.inventory.smallBottle = 1;
    state.inventory.bigBottle = 1;
    drainSanity(state, 90, 'test', config, bus);

    // Empty bottle drink rejects
    expect(drink(state, config, bus)).toEqual({ ok: false, reason: 'no-water' });

    // Refill small bottle (36 in-game min)
    expect(startRefill(state, 'small', 0, 23, true, config, bus)).toEqual({
      ok: true,
      completeAtGameMinute: 36,
    });
    expect(isRefillComplete(state, 35, config, bus)).toBe(false);
    expect(isRefillComplete(state, 36, config, bus)).toBe(true);
    expect(state.nightState.waterLevel.small).toBe(3);

    // Refill big bottle (also 36 in-game min)
    expect(startRefill(state, 'big', 40, 23, true, config, bus)).toEqual({
      ok: true,
      completeAtGameMinute: 76,
    });
    expect(isRefillComplete(state, 75, config, bus)).toBe(false);
    expect(isRefillComplete(state, 76, config, bus)).toBe(true);
    expect(state.nightState.waterLevel.big).toBe(10);

    // Drinking restores 10 sanity and decrements bottle
    const drank = drink(state, config, bus);
    expect(drank).toEqual({ ok: true, bottle: 'small', sanityRestored: 10 });
    expect(state.nightState.waterLevel.small).toBe(2);
    expect(state.nightState.sanity).toBe(20);
  });

  it('gates water refills by mode with explicit 11 p.m. -> midnight hour wrapping', () => {
    // Single: allowed from 23 (11 p.m.) onward
    expect(canRefill('single', 23, config)).toBe(true);
    expect(canRefill('single', 0, config)).toBe(true);

    // Double: blocked at 23 (11 p.m.) and 0 (midnight), allowed at 1 (1 a.m.)
    expect(canRefill('double', 23, config)).toBe(false);
    expect(canRefill('double', 0, config)).toBe(false);
    expect(canRefill('double', 1, config)).toBe(true);

    // Triple: blocked at 23, 0, 1, 2, allowed at 3 (3 a.m.)
    expect(canRefill('triple', 23, config)).toBe(false);
    expect(canRefill('triple', 0, config)).toBe(false);
    expect(canRefill('triple', 1, config)).toBe(false);
    expect(canRefill('triple', 3, config)).toBe(true);
  });

  it('rejects kitchen actions with not-in-kitchen when inKitchen is false without throwing', () => {
    const state = createGameState('single', config);
    const bus = createEventBus();
    state.inventory.ramen = 1;
    state.inventory.smallBottle = 1;
    state.nightState.waterLevel.small = 1;
    pourWater(state, config, bus);

    expect(startRefill(state, 'small', 0, 23, false, config, bus)).toEqual({
      ok: false,
      reason: 'not-in-kitchen',
    });
    expect(startMicrowave(state, 0, false, config, bus)).toEqual({
      ok: false,
      reason: 'not-in-kitchen',
    });

    startMicrowave(state, 0, true, config, bus);
    expect(eatRamen(state, 3, false, config, bus)).toEqual({
      ok: false,
      reason: 'not-in-kitchen',
    });
  });
});