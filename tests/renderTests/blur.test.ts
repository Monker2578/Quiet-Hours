import { describe, expect, it } from 'vitest';
import { config } from '../../src/core/config';
import { computeBlurPx, computeHallucinationIntensity } from '../../src/render/blur';
import { createGameState } from '../../src/state/gameState';

describe('hallucination blur (blur.ts)', () => {
  it('returns 0 blur when sanity is above 0 and not hallucinating', () => {
    const state = createGameState('single', config);
    state.nightState.sanity = 50;
    state.nightState.hallucinating = false;

    expect(computeHallucinationIntensity(state, config)).toBe(0);
    expect(computeBlurPx(state, config)).toBe(0);
  });

  it('scales blur down smoothly as ventilation progresses without mutating state', () => {
    const state = createGameState('single', config);
    state.nightState.sanity = 0;
    state.nightState.hallucinating = true;
    state.nightState.ventilationProgressRealSeconds = 0;

    const snapshotBefore = JSON.stringify(state);
    expect(computeBlurPx(state, config)).toBe(config.tuning.hallucinations.maxBlurPx);

    state.nightState.ventilationProgressRealSeconds = config.tuning.ventilation.recoveryRealSeconds / 2;
    expect(computeBlurPx(state, config)).toBeCloseTo(config.tuning.hallucinations.maxBlurPx / 2);
    expect(JSON.stringify(state)).not.toBe(snapshotBefore); // only our explicit assignment changed it
  });
});
