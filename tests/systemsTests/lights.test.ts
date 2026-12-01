import { describe, expect, it } from 'vitest';
import { realSecondsToInGameMinutes } from '../../src/core/clock';
import { config } from '../../src/core/config';
import { createEventBus } from '../../src/core/events';
import { createGameState, startNight } from '../../src/state/gameState';
import { drainLightsBudget, lightsOn, setLights, toggleLights } from '../../src/systems/lights';

describe('lights system', () => {
  it('toggles lights, drains budget only while on, and converts 600s to 120 in-game minutes', () => {
    const state = createGameState('single', config);
    const bus = createEventBus();
    let changeCount = 0;
    bus.on('lightsChanged', () => {
      changeCount += 1;
    });

    expect(lightsOn(state)).toBe(false);
    expect(state.nightState.lightsOnRealSecondsLeft).toBe(600);
    expect(realSecondsToInGameMinutes(600, config.tuning.time.realSecondsPerInGameMinute)).toBe(
      120
    );

    // Draining while off does nothing
    drainLightsBudget(state, 50, bus);
    expect(state.nightState.lightsOnRealSecondsLeft).toBe(600);

    // Turn on and drain 200s
    expect(toggleLights(state, bus)).toBe(true);
    expect(lightsOn(state)).toBe(true);
    drainLightsBudget(state, 200, bus);
    expect(state.nightState.lightsOnRealSecondsLeft).toBe(400);
    expect(changeCount).toBe(1);

    // Force off at 0 and block turning back on until next night (D8)
    drainLightsBudget(state, 500, bus);
    expect(state.nightState.lightsOnRealSecondsLeft).toBe(0);
    expect(lightsOn(state)).toBe(false);
    expect(changeCount).toBe(2);

    expect(setLights(state, true, bus)).toBe(false);
    expect(lightsOn(state)).toBe(false);
    expect(changeCount).toBe(2);

    // Next night resets budget
    startNight(state, 2, config);
    expect(state.nightState.lightsOnRealSecondsLeft).toBe(600);
    expect(setLights(state, true, bus)).toBe(true);
  });
});