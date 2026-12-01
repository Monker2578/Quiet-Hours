import { describe, expect, it } from 'vitest';
import { config } from '../../src/core/config';
import { createEventBus } from '../../src/core/events';
import { createRng } from '../../src/core/rng';
import { createEncounterManager } from '../../src/encounters/encounterManager';
import { createQuickTimeController } from '../../src/encounters/quickTime';
import { createBedEntity } from '../../src/entities/bed';
import { createKnockerController } from '../../src/entities/knocker';
import { createRaController } from '../../src/entities/ra';
import { createReaperController } from '../../src/entities/reaper';
import { createStalkerController } from '../../src/entities/stalker';
import {
  computeOverallGrade,
  createGameState,
  recordNightResult,
  resolveLetterGrade,
  startNight,
  type NightNumber,
} from '../../src/state/gameState';
import { createFootstepsController } from '../../src/systems/footsteps';
import { createScheduler } from '../../src/systems/scheduler';

describe('5-night progression and night-gated scheduling', () => {
  it('progresses sequentially from Night 1 to Night 5 and computes final grade', () => {
    const state = createGameState('double', config);
    const grades = [95, 88, 90, 82, 85];

    for (let n = 1; n <= config.tuning.time.totalNights; n += 1) {
      const night = n as NightNumber;
      startNight(state, night, config);
      state.nightState.sanity = 45;
      state.credits += 100 + grades[n - 1];
      recordNightResult(state, {
        night,
        grade: grades[n - 1],
        mistakes: n,
        wordsTyped: 1750,
        payout: 100 + grades[n - 1],
      });
    }

    expect(state.night).toBe(5);
    expect(state.nightResults).toHaveLength(5);
    const overall = computeOverallGrade(state.nightResults);
    expect(overall).toBe(88);
    expect(resolveLetterGrade(overall, config)).toBe('B');

    // Verify NightState resets on each startNight while persistent counters remain
    startNight(state, 5, config);
    expect(state.nightState.sanity).toBe(100);
    expect(state.credits).toBeGreaterThan(config.tuning.economy.startingCredits);
  });

  it('gates entities by startNight in scheduler', () => {
    const state = createGameState('single', config);
    const bus = createEventBus();
    const rng = createRng(101);
    const encounterManager = createEncounterManager(state, config, bus);
    const quickTime = createQuickTimeController(bus);
    const footsteps = createFootstepsController(state, config, bus);

    const bed = createBedEntity(rng, encounterManager, quickTime, config, bus);
    const reaper = createReaperController({ encounterManager, footsteps, cfg: config, events: bus, rng });
    const knocker = createKnockerController({ encounterManager, cfg: config, events: bus, rng });
    const stalker = createStalkerController({ encounterManager, cfg: config, events: bus, rng });
    const ra = createRaController({ state, footsteps, cfg: config, events: bus, rng });

    let reaperChecked = false;
    let knockerChecked = false;
    let stalkerChecked = false;

    const scheduler = createScheduler({
      state,
      bed,
      reaper,
      knocker,
      stalker,
      ra,
      cfg: config,
      onReaperCheck: () => {
        reaperChecked = true;
      },
      onKnockerCheck: () => {
        knockerChecked = true;
      },
      onStalkerCheck: () => {
        stalkerChecked = true;
      },
    });

    // Night 1: stalker (startNight 2), reaper (3), knocker (3) must NOT be checked
    startNight(state, 1, config);
    scheduler.handleHourBoundary({ type: 'hour', hour: 0, inGameMinutes: 60 });
    expect(stalkerChecked).toBe(false);
    expect(reaperChecked).toBe(false);
    expect(knockerChecked).toBe(false);

    // Night 2: stalker activates, reaper & knocker stay inactive
    startNight(state, 2, config);
    scheduler.handleHourBoundary({ type: 'hour', hour: 0, inGameMinutes: 60 });
    expect(stalkerChecked).toBe(true);
    expect(reaperChecked).toBe(false);
    expect(knockerChecked).toBe(false);

    // Night 3: reaper & knocker activate
    startNight(state, 3, config);
    scheduler.handleHourBoundary({ type: 'hour', hour: 0, inGameMinutes: 60 });
    expect(reaperChecked).toBe(true);
    expect(knockerChecked).toBe(true);
  });
});
