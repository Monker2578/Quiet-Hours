import { describe, expect, it } from 'vitest';
import { config } from '../../src/core/config';
import { createEventBus } from '../../src/core/events';
import { createRng } from '../../src/core/rng';
import { createEncounterManager } from '../../src/encounters/encounterManager';
import { createQuickTimeController } from '../../src/encounters/quickTime';
import { createBedEntity } from '../../src/entities/bed';
import { createGameState } from '../../src/state/gameState';
import { attemptScream, successChanceForNight } from '../../src/systems/screams';

describe('screams curve lookup (successChanceForNight)', () => {
  it('returns the configured success value for each night from 1 to 5', () => {
    expect(successChanceForNight(1, config)).toBe(90);
    expect(successChanceForNight(2, config)).toBe(80);
    expect(successChanceForNight(3, config)).toBe(70);
    expect(successChanceForNight(4, config)).toBe(60);
    expect(successChanceForNight(5, config)).toBe(50);
  });

  it('reads dynamically from a custom config object', () => {
    const customConfig = structuredClone(config);
    customConfig.tuning.screams.successCurvePercent = [95, 85, 75, 65, 55];

    expect(successChanceForNight(1, customConfig)).toBe(95);
    expect(successChanceForNight(3, customConfig)).toBe(75);
    expect(successChanceForNight(5, customConfig)).toBe(55);
  });

  it('throws on out-of-range or non-integer night numbers', () => {
    // @ts-expect-error testing runtime guard for night 0
    expect(() => successChanceForNight(0, config)).toThrowError(/between 1 and 5/);
    // @ts-expect-error testing runtime guard for night 6
    expect(() => successChanceForNight(6, config)).toThrowError(/between 1 and 5/);
    // @ts-expect-error testing runtime guard for non-integer night
    expect(() => successChanceForNight(2.5, config)).toThrowError(/between 1 and 5/);
  });
});

describe('attemptScream', () => {
  it('enforces budget: 0 in single mode, 10 in double/triple, decrements per attempt and blocks at 0', () => {
    const singleState = createGameState('single', config);
    expect(singleState.screamsLeft).toBe(0);
    const singleRes = attemptScream({
      state: singleState,
      rng: createRng(1),
      inGameMinute: 10,
      encounterManager: createEncounterManager(singleState, config),
    });
    expect(singleRes).toEqual({ attempted: false, reason: 'disabled_in_mode' });

    const doubleState = createGameState('double', config);
    expect(doubleState.screamsLeft).toBe(10);
    const rng = createRng(123);
    const em = createEncounterManager(doubleState, config);

    for (let i = 0; i < 10; i += 1) {
      const res = attemptScream({
        state: doubleState,
        rng,
        inGameMinute: 10 + i,
        encounterManager: em,
      });
      expect(res.attempted).toBe(true);
      expect(doubleState.screamsLeft).toBe(9 - i);
    }

    const exhausted = attemptScream({
      state: doubleState,
      rng,
      inGameMinute: 30,
      encounterManager: em,
    });
    expect(exhausted).toEqual({ attempted: false, reason: 'no_screams_left' });
  });

  it('on success, wakes sleeping roommates, voids active encounter, stops 2x drain, and clears entity', () => {
    const state = createGameState('triple', config);
    const bus = createEventBus();
    const em = createEncounterManager(state, config, bus);
    const rng = createRng(101);
    const qt = createQuickTimeController(bus);
    const bed = createBedEntity(rng, em, qt, config, bus);
    state.roommates.forEach((r) => {
      r.state = 'asleep';
    });

    state.nightState.bed.state = 'active';
    em.startEncounter('bed', 60);
    expect(em.hasActiveEncounter()).toBe(true);
    expect(em.getSanityDrainMultiplier()).toBe(2);

    // Night 1 has 90% success; seed 101 rolls <= 90
    const res = attemptScream({
      state,
      rng: createRng(101),
      inGameMinute: 60,
      encounterManager: em,
      entities: { bed },
      cfg: config,
      bus,
    });

    expect(res.attempted).toBe(true);
    if (res.attempted) {
      expect(res.succeeded).toBe(true);
      expect(res.voidedEntity).toBe('bed');
    }
    expect(em.hasActiveEncounter()).toBe(false);
    expect(em.getSanityDrainMultiplier()).toBe(1);
    expect(state.nightState.bed.state).toBe('resolved');
    expect(state.roommates.every((r) => r.state === 'awake')).toBe(true);
    expect(state.nightState.roommateWakeRemainingGameMinutes).toBe(
      config.tuning.screams.roommateWakeDurationInGameMinutes
    );
  });

  it('on failure, leaves active encounter running', () => {
    const customConfig = structuredClone(config);
    customConfig.tuning.screams.successCurvePercent = [0, 0, 0, 0, 0];

    const state = createGameState('double', customConfig);
    const bus = createEventBus();
    const em = createEncounterManager(state, customConfig, bus);
    em.startEncounter('bed', 60);

    const res = attemptScream({
      state,
      rng: createRng(1),
      inGameMinute: 60,
      encounterManager: em,
      cfg: customConfig,
      bus,
    });

    expect(res).toEqual({
      attempted: true,
      succeeded: false,
      screamsLeft: 9,
      chancePercent: 0,
      voidedEntity: null,
    });
    expect(em.hasActiveEncounter()).toBe(true);
    expect(em.getActiveEntity()).toBe('bed');
  });
});