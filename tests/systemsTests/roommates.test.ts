import { describe, expect, it } from 'vitest';
import { config } from '../../src/core/config';
import { createEventBus } from '../../src/core/events';
import { createRng } from '../../src/core/rng';
import { createEncounterManager } from '../../src/encounters/encounterManager';
import { createReaperController } from '../../src/entities/reaper';
import { createGameState } from '../../src/state/gameState';
import {
  handleRoommateSleepHour,
  resolveRoommateEntityContact,
  rollRoommateMovement,
  updateRoommates,
  wakeRoommates,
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

  it('keeps roommates awake during wake timer after a scream and allows sleep after expiry', () => {
    const state = createGameState('triple', config);
    const bus = createEventBus();
    const sleeper = state.roommates.find((r) => r.role === 'sleeper')!;
    sleeper.state = 'asleep';

    wakeRoommates(state, 10, 240, bus);
    expect(sleeper.state).toBe('awake');

    handleRoommateSleepHour(state, bus);
    expect(sleeper.state).toBe('awake');

    // 10 in-game minutes * 5 real seconds/min = 50 real seconds
    updateRoommates(state, 50, bus, config);
    expect(state.nightState.roommateWakeRemainingGameMinutes).toBe(0);

    handleRoommateSleepHour(state, bus);
    expect(sleeper.state).toBe('asleep');
  });

  it('destroys an active entity when an awake roommate shares its section and voids encounter', () => {
    const state = createGameState('double', config);
    const bus = createEventBus();
    const em = createEncounterManager(state, config, bus);
    const reaper = createReaperController({
      rng: createRng(1),
      encounterManager: em,
      cfg: config,
      events: bus,
    });
    const destroyed: string[] = [];
    bus.on('entityDestroyedByRoommate', ({ entityId, section }) =>
      destroyed.push(`${entityId}@${section}`)
    );

    state.roommates[0].location = 'north-hallway';
    state.roommates[0].state = 'awake';
    state.nightState.reaper.state = 'active';
    state.nightState.reaper.section = 'north-hallway';
    em.startEncounter('reaper', 90);

    const hit = resolveRoommateEntityContact(state, { reaper }, em, 90, bus, config);
    expect(hit).toEqual(['reaper']);
    expect(state.nightState.reaper.state).toBe('idle');
    expect(em.hasActiveEncounter()).toBe(false);
    expect(destroyed).toEqual(['reaper@north-hallway']);
  });
});