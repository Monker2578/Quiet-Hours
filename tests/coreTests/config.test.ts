import { describe, expect, it } from 'vitest';
import rawTuning from '../../config/tuning.json';
import rawSections from '../../config/sections.json';
import rawText from '../../config/text.json';
import { config, loadConfig } from '../../src/core/config';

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
});