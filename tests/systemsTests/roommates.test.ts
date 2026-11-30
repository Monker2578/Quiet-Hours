import { describe, expect, it } from 'vitest';
import { config } from '../../src/core/config';
import { createEventBus } from '../../src/core/events';
import { createRng } from '../../src/core/rng';
import { createGameState } from '../../src/state/gameState';
import {
  handleRoommateSleepHour,
  rollRoommateMovement,
  updateRoommates,
} from '../../src/systems/roommates';
import { buildSectionGraph } from '../../src/world/map';

describe('roommates system', () => {
  it('spawns 0, 1, and 2 roommates across single, double, and triple modes', () => {
    expect(createGameState('single', config).roommates).toHaveLength(0);
    expect(createGameState('double', config).roommates).toHaveLength(1);
    expect(createGameState('triple', config).roommates).toHaveLength(2);
  });

  it('replays identical seeded movement, emits door cue before leaving suite, and never enters dorm', () => {
    const graph = buildSectionGraph(config);

    const runSimulation = (seed: number) => {
      const state = createGameState('double', config);
      const rng = createRng(seed);
      const bus = createEventBus();
      const log: string[] = [];

      bus.on('roommateDoorCue', ({ roommateId, to }) => log.push(`cue:${roommateId}->${to}`));
      bus.on('roommateMoved', ({ roommateId, from, to }) =>
        log.push(`move:${roommateId}:${from}->${to}`)
      );

      for (let step = 0; step < 30; step += 1) {
        rollRoommateMovement(state, rng, graph, config, bus);
        updateRoommates(state, 10, bus);
        expect(state.roommates[0].location).not.toBe('dorm');
      }
      return log;
    };

    const runA = runSimulation(777);
    const runB = runSimulation(777);
    expect(runA).toEqual(runB);
    expect(runA.some((entry) => entry.startsWith('cue:'))).toBe(true);
  });

  it('keeps triple third roommate in common-room and puts them to sleep at 3 a.m.', () => {
    const state = createGameState('triple', config);
    const graph = buildSectionGraph(config);
    const rng = createRng(42);
    const bus = createEventBus();
    const slept: string[] = [];
    bus.on('roommateSlept', ({ roommateId, location }) => slept.push(`${roommateId}@${location}`));

    const sleeper = state.roommates.find((r) => r.role === 'sleeper')!;
    expect(sleeper.location).toBe('common-room');
    expect(sleeper.state).toBe('awake');

    rollRoommateMovement(state, rng, graph, config, bus);
    expect(sleeper.location).toBe('common-room');

    handleRoommateSleepHour(state, bus);
    expect(sleeper.state).toBe('asleep');
    expect(sleeper.location).toBe('common-room');
    expect(slept).toEqual(['roommate-2@common-room']);
  });
});