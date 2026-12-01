import { describe, expect, it } from 'vitest';
import { config } from '../../src/core/config';
import { createEventBus } from '../../src/core/events';
import { createGameState } from '../../src/state/gameState';
import { createFootstepsController } from '../../src/systems/footsteps';

describe('footsteps system', () => {
  it('suppresses player footsteps when crouching and emits when walking', () => {
    const state = createGameState('single', config);
    const events = createEventBus();
    const footsteps = createFootstepsController(state, config, events);

    state.player.crouching = true;
    expect(footsteps.emitFootstep('player', 'north-hallway', 10)).toBe(false);
    expect(state.nightState.footsteps).toHaveLength(0);

    state.player.crouching = false;
    expect(footsteps.emitFootstep('player', 'north-hallway', 10)).toBe(true);
    expect(state.nightState.footsteps).toHaveLength(1);
  });

  it('filters non-player footsteps to current or adjacent sections', () => {
    const state = createGameState('single', config);
    state.player.location = 'dorm';
    const events = createEventBus();
    const footsteps = createFootstepsController(state, config, events);

    expect(footsteps.emitFootstep('reaper', 'kitchen', 15)).toBe(false);
    expect(footsteps.emitFootstep('reaper', 'north-hallway', 15)).toBe(true);
  });

  it('expires footstep cues after cueDurationRealSeconds', () => {
    const state = createGameState('single', config);
    const events = createEventBus();
    const footsteps = createFootstepsController(state, config, events);

    footsteps.emitFootstep('player', 'dorm', 5);
    expect(state.nightState.footsteps).toHaveLength(1);

    footsteps.tick(config.tuning.footsteps.cueDurationRealSeconds + 0.1);
    expect(state.nightState.footsteps).toHaveLength(0);
  });
});
