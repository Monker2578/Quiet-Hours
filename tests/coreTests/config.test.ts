import { describe, expect, it } from 'vitest';
import rawSections from '../../config/sections.json';
import rawText from '../../config/text.json';
import rawTuning from '../../config/tuning.json';
import { config, loadConfig } from '../../src/core/config';
import { createGameState, startNight } from '../../src/state/gameState';

function cloneDefaults() {
  return {
    tuning: structuredClone(rawTuning),
    sections: structuredClone(rawSections),
    text: structuredClone(rawText),
  };
}

describe('config loader and validator', () => {
  it('loads and validates the default repository config files', () => {
    expect(config.tuning.time.realSecondsPerInGameMinute).toBe(5);
    expect(config.sections.sections.length).toBeGreaterThan(0);
    expect(config.text.endings.hospital.bed).toContain('sheets pulling you down');
    expect(config.tuning.entities.bed).toEqual({
      startNight: 1,
      section: 'dorm',
      checkTimesInGameMinutes: [60, 120, 180, 240, 300, 360, 420],
      spawnChancePercent: 50,
      cooldownInGameMinutes: 60,
      quickTime: {
        pressesRequired: 8,
        windowRealSeconds: 3,
      },
    });
  });

  it('fails with a clear message when a required key is missing', () => {
    const sample = cloneDefaults();
    delete (sample.tuning.ra as Record<string, unknown>).refusalCap;

    expect(() => loadConfig(sample)).toThrowError(/tuning\.ra\.refusalCap/);
  });

  it('fails loudly when there is an unknown or mistyped key', () => {
    const sample = cloneDefaults();
    (sample.tuning.prices as Record<string, unknown>).ramenTypo = 30;

    expect(() => loadConfig(sample)).toThrowError(/unknown key "tuning\.prices\.ramenTypo"/);
  });

  it('fails when a probability or percentage is out of range', () => {
    const overPercent = cloneDefaults();
    overPercent.tuning.ra.visitChancePercentPerHour = 120;
    expect(() => loadConfig(overPercent)).toThrowError(/tuning\.ra\.visitChancePercentPerHour/);

    const negativeProb = cloneDefaults();
    negativeProb.tuning.sanity.reaperAboveThresholdMultiplier = -0.1;
    expect(() => loadConfig(negativeProb)).toThrowError(
      /tuning\.sanity\.reaperAboveThresholdMultiplier/
    );
  });

  it('fails when a count or cap is negative or non-integer', () => {
    const negativeCap = cloneDefaults();
    negativeCap.tuning.supplies.ramen.gameCap = -1;
    expect(() => loadConfig(negativeCap)).toThrowError(/tuning\.supplies\.ramen\.gameCap/);

    const floatCap = cloneDefaults();
    floatCap.tuning.screams.totalBudget = 9.5;
    expect(() => loadConfig(floatCap)).toThrowError(/tuning\.screams\.totalBudget/);
  });

  it('fails when a real-second timer is zero or negative', () => {
    const zeroTimer = cloneDefaults();
    zeroTimer.tuning.entities.quickTimeWindowRealSeconds = 0;
    expect(() => loadConfig(zeroTimer)).toThrowError(
      /tuning\.entities\.quickTimeWindowRealSeconds/
    );

    const negativeTimer = cloneDefaults();
    negativeTimer.tuning.lights.budgetRealSecondsPerNight = -10;
    expect(() => loadConfig(negativeTimer)).toThrowError(
      /tuning\.lights\.budgetRealSecondsPerNight/
    );
  });

  it('fails when sections adjacency is asymmetric', () => {
    const sample = cloneDefaults();
    sample.sections.sections[0].adjacent = [];

    expect(() => loadConfig(sample)).toThrowError(/asymmetric adjacency/);
  });

  it('validates entities.bed keys, ranges, and section references', () => {
    const missingCooldown = cloneDefaults();
    delete (missingCooldown.tuning.entities.bed as Record<string, unknown>).cooldownInGameMinutes;
    expect(() => loadConfig(missingCooldown)).toThrowError(
      /tuning\.entities\.bed\.cooldownInGameMinutes/
    );

    const badPresses = cloneDefaults();
    badPresses.tuning.entities.bed.quickTime.pressesRequired = 0;
    expect(() => loadConfig(badPresses)).toThrowError(
      /tuning\.entities\.bed\.quickTime\.pressesRequired/
    );

    const badChance = cloneDefaults();
    badChance.tuning.entities.bed.spawnChancePercent = 105;
    expect(() => loadConfig(badChance)).toThrowError(/tuning\.entities\.bed\.spawnChancePercent/);

    const badSection = cloneDefaults();
    badSection.tuning.entities.bed.section = 'nonexistent-room';
    expect(() => loadConfig(badSection)).toThrowError(/tuning\.entities\.bed\.section/);
  });

  it('validates progression keys and non-null text.endings.finish', () => {
    const missingProgression = cloneDefaults();
    delete (missingProgression.tuning as Record<string, unknown>).progression;
    expect(() => loadConfig(missingProgression)).toThrowError(/tuning\.progression/);

    const badThresholds = cloneDefaults();
    badThresholds.tuning.progression.gradeThresholds.B = 95;
    expect(() => loadConfig(badThresholds)).toThrowError(/gradeThresholds/);

    const nullFinish = cloneDefaults();
    (nullFinish.text.endings as Record<string, unknown>).finish = null;
    expect(() => loadConfig(nullFinish)).toThrowError(/text\.endings\.finish/);
  });
});

describe('G5-3 bed and encounter state lifecycle', () => {
  it('initializes fresh game state with bed idle, null cooldown, and null activeEntity', () => {
    const state = createGameState('single', config);
    expect(state.nightState.bed).toEqual({
      state: 'idle',
      cooldownUntilInGameMinute: null,
    });
    expect(state.nightState.encounter).toEqual({
      activeEntity: null,
    });
  });

  it('resets bed state, cooldown, and active encounter on startNight', () => {
    const state = createGameState('single', config);
    state.nightState.bed = {
      state: 'resolved',
      cooldownUntilInGameMinute: 460,
    };
    state.nightState.encounter = {
      activeEntity: 'bed',
    };

    startNight(state, 2, config);

    expect(state.night).toBe(2);
    expect(state.nightState.bed).toEqual({
      state: 'idle',
      cooldownUntilInGameMinute: null,
    });
    expect(state.nightState.encounter).toEqual({
      activeEntity: null,
    });
  });
});