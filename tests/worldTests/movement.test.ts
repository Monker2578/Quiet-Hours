import { describe, expect, it } from 'vitest';
import { config } from '../../src/core/config';
import { createEventBus } from '../../src/core/events';
import { createGameState } from '../../src/state/gameState';
import { buildSectionGraph } from '../../src/world/map';
import {
  getStepDurationRealSeconds,
  moveTo,
  setCrouching,
  setRunning,
  updateMovement,
} from '../../src/world/movement';

describe('player movement', () => {
  it('allows walking from dorm to kitchen in four adjacent steps and rejects non-adjacent jumps', () => {
    const state = createGameState('single', config);
    const graph = buildSectionGraph(config);
    const bus = createEventBus();
    const arrivals: Array<{ from: string; to: string }> = [];
    bus.on('playerMoved', (e) => arrivals.push(e));

    expect(moveTo(state, 'kitchen', graph, config)).toEqual({
      ok: false,
      reason: 'not-adjacent',
    });

    expect(moveTo(state, 'north-hallway', graph, config)).toEqual({
      ok: false,
      reason: 'door-closed',
    });

    state.suiteDoor = 'open';
    const route = ['north-hallway', 'south-hallway', 'kitchen'] as const;
    for (const step of route) {
      const res = moveTo(state, step, graph, config);
      expect(res.ok).toBe(true);
      updateMovement(state, config.tuning.player.baseStepRealSeconds, bus);
      expect(state.player.location).toBe(step);
    }

    expect(arrivals).toEqual([
      { from: 'dorm', to: 'north-hallway' },
      { from: 'north-hallway', to: 'south-hallway' },
      { from: 'south-hallway', to: 'kitchen' },
    ]);
  });

  it('halves speed when crouching and multiplies speed when running', () => {
    const state = createGameState('single', config);
    const base = config.tuning.player.baseStepRealSeconds;

    expect(getStepDurationRealSeconds(state, config)).toBeCloseTo(base);

    setCrouching(state, true);
    expect(getStepDurationRealSeconds(state, config)).toBeCloseTo(base / 0.5);

    setCrouching(state, false);
    setRunning(state, true);
    expect(getStepDurationRealSeconds(state, config)).toBeCloseTo(base / 1.8);
  });

  it('blocks entering restricted sections like suite', () => {
    const state = createGameState('double', config);
    const graph = buildSectionGraph(config);
    expect(moveTo(state, 'suite', graph, config)).toEqual({
      ok: false,
      reason: 'restricted-section',
    });
  });
});