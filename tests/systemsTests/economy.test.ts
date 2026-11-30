import { describe, expect, it } from 'vitest';
import { config } from '../../src/core/config';
import { createEventBus } from '../../src/core/events';
import { createGameState } from '../../src/state/gameState';
import {
  awardNightPay,
  computeNightPayout,
  purchase,
  registerEconomyListeners,
} from '../../src/systems/economy';

describe('economy system', () => {
  it('pays floor (100) + grade for 100, 0, and intermediate grades', () => {
    expect(computeNightPayout(100, config)).toEqual({
      floor: 100,
      performance: 100,
      total: 200,
    });
    expect(computeNightPayout(0, config)).toEqual({
      floor: 100,
      performance: 0,
      total: 100,
    });
    expect(computeNightPayout(47, config)).toEqual({
      floor: 100,
      performance: 47,
      total: 147,
    });
  });

  it('pays the 100 floor on a failed (0-grade) essay and clamps grades above 100', () => {
    const state = createGameState('single', config);
    const bus = createEventBus();
    state.credits = 0;

    const failed = awardNightPay(state, 0, config, bus);
    expect(failed.total).toBe(100);
    expect(state.credits).toBe(100);

    const overCapped = awardNightPay(state, 150, config, bus);
    expect(overCapped.total).toBe(200);
    expect(state.credits).toBe(300);
  });

  it('never lets credits go negative and rejects unaffordable purchases cleanly', () => {
    const state = createGameState('single', config);
    const bus = createEventBus();
    state.credits = 5;

    const res = purchase(state, 'candy', 1, config, bus);
    expect(res).toEqual({ ok: false, item: 'candy', reason: 'insufficient-credits' });
    expect(state.credits).toBe(5);
    expect(state.inventory.candy).toBe(0);
  });

  it('treats multi-item purchases atomically so partial affordability applies nothing', () => {
    const state = createGameState('single', config);
    const bus = createEventBus();
    state.credits = 25; // Enough for 2 candies (20), not 3 (30)

    const res = purchase(state, 'candy', 3, config, bus);
    expect(res).toEqual({ ok: false, item: 'candy', reason: 'insufficient-credits' });
    expect(state.credits).toBe(25);
    expect(state.inventory.candy).toBe(0);
  });

  it('reads item prices from config dynamically', () => {
    const customConfig = structuredClone(config);
    customConfig.tuning.prices.candy = 42;

    const state = createGameState('single', customConfig);
    const bus = createEventBus();
    state.credits = 100;

    const res = purchase(state, 'candy', 2, customConfig, bus);
    expect(res).toEqual({
      ok: true,
      item: 'candy',
      qty: 2,
      cost: 84,
      creditsLeft: 16,
    });
    expect(state.inventory.candy).toBe(2);
  });

  it('triggers exactly one payout per essayFinished event', () => {
    const state = createGameState('single', config);
    const bus = createEventBus();
    state.credits = 0;

    const unsub = registerEconomyListeners(state, config, bus);
    bus.emit('essayFinished', {
      mode: 'double',
      wordsDone: 1750,
      totalWords: 1750,
      mistakes: 10,
      grade: 80,
    });

    expect(state.credits).toBe(180);
    unsub();
  });

  it('blocks ramen purchases once ramenEaten + ramenOwned reaches the game cap', () => {
    const state = createGameState('single', config);
    const bus = createEventBus();
    state.credits = 500;
    state.ramenEaten = 3;
    state.inventory.ramen = 1;

    // 5th bowl allowed
    const fifth = purchase(state, 'ramen', 1, config, bus);
    expect(fifth.ok).toBe(true);
    expect(state.inventory.ramen).toBe(2);

    // 6th bowl blocked
    const sixth = purchase(state, 'ramen', 1, config, bus);
    expect(sixth).toEqual({ ok: false, item: 'ramen', reason: 'cap-reached' });
    expect(state.inventory.ramen).toBe(2);
  });
});