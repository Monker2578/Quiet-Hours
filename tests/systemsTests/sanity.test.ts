import { describe, expect, it } from 'vitest';
import { config } from '../../src/core/config';
import { createEventBus } from '../../src/core/events';
import { createGameState, startNight } from '../../src/state/gameState';
import { applyDrain, drainSanity, restoreSanity } from '../../src/systems/sanity';

describe('sanity system', () => {
  it('drains exactly 1 sanity per 5 in-game minutes and retains sub-interval remainder', () => {
    const state = createGameState('single', config);
    const bus = createEventBus();

    applyDrain(state, 4, false, config, bus);
    expect(state.nightState.sanity).toBe(100);
    expect(state.nightState.drainAccumulator).toBe(4);

    applyDrain(state, 1, false, config, bus);
    expect(state.nightState.sanity).toBe(99);
    expect(state.nightState.drainAccumulator).toBe(0);
  });

  it('carries fractional accumulator across multiple calls without losing remainder', () => {
    const state = createGameState('single', config);
    const bus = createEventBus();

    applyDrain(state, 2, false, config, bus);
    applyDrain(state, 2, false, config, bus);
    applyDrain(state, 2, false, config, bus);
    applyDrain(state, 2, false, config, bus);

    // 8 total minutes = -1 sanity with 3 minutes carried
    expect(state.nightState.sanity).toBe(99);
    expect(state.nightState.drainAccumulator).toBe(3);
  });

  it('doubles drain rate to 2x while an encounter is active and stays flat', () => {
    const state = createGameState('single', config);
    const bus = createEventBus();

    applyDrain(state, 5, true, config, bus);
    expect(state.nightState.sanity).toBe(98);

    // Multiple small steps while encounterActive=true still yield flat 2x (-2 per 5 min)
    applyDrain(state, 2.5, true, config, bus);
    applyDrain(state, 2.5, true, config, bus);
    expect(state.nightState.sanity).toBe(96);
  });

  it('loses 96 sanity over a full 480-minute night with no restores (ending at 4)', () => {
    const state = createGameState('single', config);
    const bus = createEventBus();

    for (let m = 0; m < 480; m += 1) {
      applyDrain(state, 1, false, config, bus);
    }

    expect(state.nightState.sanity).toBe(4);
    expect(state.nightState.drainAccumulator).toBe(0);
  });

  it('clamps restoreSanity at 100 and returns the actual amount applied', () => {
    const state = createGameState('single', config);
    const bus = createEventBus();

    drainSanity(state, 5, 'test', config, bus);
    expect(state.nightState.sanity).toBe(95);

    const applied = restoreSanity(state, 20, 'candy', config, bus);
    expect(applied).toBe(5);
    expect(state.nightState.sanity).toBe(100);
  });

  it('clamps drain at 0 and never goes negative', () => {
    const state = createGameState('single', config);
    const bus = createEventBus();

    applyDrain(state, 600, false, config, bus);
    expect(state.nightState.sanity).toBe(0);
  });

  it('fires sanityBelow20 once on crossing down and re-arms when restored above 20', () => {
    const state = createGameState('single', config);
    const bus = createEventBus();
    const belowEvents: number[] = [];

    bus.on('sanityBelow20', ({ sanity }) => belowEvents.push(sanity));

    // Drain to 20 (80 lost = 400 min): still at threshold, not below
    applyDrain(state, 400, false, config, bus);
    expect(state.nightState.sanity).toBe(20);
    expect(belowEvents).toEqual([]);

    // Drain to 19: crosses below 20 -> fires once
    applyDrain(state, 5, false, config, bus);
    expect(state.nightState.sanity).toBe(19);
    expect(belowEvents).toEqual([19]);

    // Drain further while below 20 -> does not re-fire
    applyDrain(state, 25, false, config, bus);
    expect(state.nightState.sanity).toBe(14);
    expect(belowEvents).toEqual([19]);

    // Restore back above 20 -> re-arms
    restoreSanity(state, 10, 'candy', config, bus);
    expect(state.nightState.sanity).toBe(24);

    // Cross below 20 a second time -> fires again
    applyDrain(state, 25, false, config, bus);
    expect(state.nightState.sanity).toBe(19);
    expect(belowEvents).toEqual([19, 19]);
  });

  it('fires sanityZero at 0 and re-arms after restore and second drain to 0', () => {
    const state = createGameState('single', config);
    const bus = createEventBus();
    let zeroCount = 0;

    bus.on('sanityZero', () => {
      zeroCount += 1;
    });

    applyDrain(state, 500, false, config, bus);
    expect(state.nightState.sanity).toBe(0);
    expect(zeroCount).toBe(1);

    // Extra drain at 0 does not re-fire
    applyDrain(state, 25, false, config, bus);
    expect(zeroCount).toBe(1);

    // Restore above 0 and drain back to 0 -> fires a second time
    restoreSanity(state, 20, 'candy', config, bus);
    applyDrain(state, 100, false, config, bus);
    expect(state.nightState.sanity).toBe(0);
    expect(zeroCount).toBe(2);
  });

  it('resets sanity to 100 on startNight', () => {
    const state = createGameState('single', config);
    const bus = createEventBus();

    applyDrain(state, 450, false, config, bus);
    expect(state.nightState.sanity).toBe(10);

    startNight(state, 2, config);
    expect(state.night).toBe(2);
    expect(state.nightState.sanity).toBe(100);
  });
});