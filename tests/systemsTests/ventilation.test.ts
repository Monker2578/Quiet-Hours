import { describe, expect, it } from 'vitest';
import { config } from '../../src/core/config';
import { createEventBus } from '../../src/core/events';
import { createGameState } from '../../src/state/gameState';
import { restoreSanity } from '../../src/systems/sanity';
import { isVentilationSection, updateVentilation } from '../../src/systems/ventilation';

describe('ventilation system', () => {
  it('identifies bathroom and balcony as ventilation sections', () => {
    expect(isVentilationSection('bathroom', config)).toBe(true);
    expect(isVentilationSection('balcony', config)).toBe(true);
    expect(isVentilationSection('dorm', config)).toBe(false);
  });

  it('activates hallucinating when sanity is 0 and clears when sanity is restored', () => {
    const events = createEventBus();
    const state = createGameState('single', config);
    state.nightState.sanity = 0;

    updateVentilation(state, 0.5, config, events);
    expect(state.nightState.hallucinating).toBe(true);

    restoreSanity(state, 20, 'candy', config, events);
    updateVentilation(state, 0.5, config, events);
    expect(state.nightState.hallucinating).toBe(false);
    expect(state.nightState.ventilationProgressRealSeconds).toBe(0);
  });

  it('accumulates ventilation progress in a ventilation section and restores sanity on completion', () => {
    const events = createEventBus();
    const state = createGameState('single', config);
    state.nightState.sanity = 0;
    state.player.location = 'bathroom';

    let recoveredPayload: { section: string; sanityRestored: number } | null = null;
    events.on('ventilationRecovered', (p) => {
      recoveredPayload = p;
    });

    const half = config.tuning.ventilation.recoveryRealSeconds / 2;
    updateVentilation(state, half, config, events);
    expect(state.nightState.hallucinating).toBe(true);
    expect(state.nightState.ventilationProgressRealSeconds).toBeCloseTo(half);
    expect(recoveredPayload).toBeNull();

    updateVentilation(state, half, config, events);
    expect(state.nightState.hallucinating).toBe(false);
    expect(state.nightState.ventilationProgressRealSeconds).toBe(0);
    expect(state.nightState.sanity).toBe(config.tuning.ventilation.sanityRestoredOnRecovery);
    expect(recoveredPayload).toEqual({
      section: 'bathroom',
      sanityRestored: config.tuning.ventilation.sanityRestoredOnRecovery,
    });
  });
});
