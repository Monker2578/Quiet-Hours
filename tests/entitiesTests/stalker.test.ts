import { describe, expect, it } from 'vitest';
import { config } from '../../src/core/config';
import { createEventBus } from '../../src/core/events';
import { createRng } from '../../src/core/rng';
import { createEncounterManager } from '../../src/encounters/encounterManager';
import { createStalkerController } from '../../src/entities/stalker';
import { createGameState } from '../../src/state/gameState';

describe('Kitchen Stalker Entity (G7-5)', () => {
  it('spawns in kitchen on or after startNight and gates visibility on playerSection + lights', () => {
    const state = createGameState('single', config);
    const events = createEventBus();
    const encounterManager = createEncounterManager(state, config, events);
    const stalker = createStalkerController({
      encounterManager,
      cfg: config,
      events,
      rng: createRng(21),
    });

    state.night = 0 as never;
    expect(stalker.canSpawn(state, 60)).toBe(false);

    state.night = 1;
    expect(stalker.spawnCheck(state, 60)).toBe(true);
    expect(state.nightState.stalker.state).toBe('hidden');
    expect(state.nightState.stalker.section).toBe('kitchen');

    // Player in dorm: remains hidden
    state.player.location = 'dorm';
    state.lights = true;
    stalker.tick(state, 0.5, 60);
    expect(state.nightState.stalker.state).toBe('hidden');

    // Player enters kitchen with lights on: becomes visible
    state.player.location = 'kitchen';
    stalker.tick(state, 0.1, 61);
    expect(state.nightState.stalker.state).toBe('visible');
    expect(state.nightState.encounter.activeEntity).toBe('stalker');
  });

  it('implements the three-hit rule: disappears after hits 1 & 2, repelled on hit 3', () => {
    const state = createGameState('single', config);
    state.night = 2;
    state.player.location = 'kitchen';
    state.lights = true;

    const events = createEventBus();
    const encounterManager = createEncounterManager(state, config, events);
    const stalker = createStalkerController({
      encounterManager,
      cfg: config,
      events,
      rng: createRng(23),
    });

    const hits: number[] = [];
    let repelled = false;
    events.on('stalkerHit', (p) => hits.push(p.hitsLanded));
    events.on('stalkerRepelled', () => {
      repelled = true;
    });

    expect(stalker.spawnCheck(state, 60)).toBe(true);

    // Reveal & Hit 1
    stalker.tick(state, 0.1, 61);
    expect(state.nightState.stalker.state).toBe('visible');
    expect(stalker.wardHit(state, 61)).toBe(true);
    expect(state.nightState.stalker.state).toBe('hidden');
    expect(state.nightState.stalker.hitsLanded).toBe(1);

    // Reveal & Hit 2
    stalker.tick(state, 0.1, 62);
    expect(state.nightState.stalker.state).toBe('visible');
    expect(stalker.wardHit(state, 62)).toBe(true);
    expect(state.nightState.stalker.state).toBe('hidden');
    expect(state.nightState.stalker.hitsLanded).toBe(2);

    // Reveal & Hit 3 -> Repelled
    stalker.tick(state, 0.1, 63);
    expect(state.nightState.stalker.state).toBe('visible');
    expect(stalker.wardHit(state, 63)).toBe(true);
    expect(state.nightState.stalker.state).toBe('resolved');
    expect(repelled).toBe(true);
    expect(hits).toEqual([1, 2, 3]);
    expect(state.nightState.stalker.cooldownUntilInGameMinute).toBe(123);
  });

  it('triggers gameOver (cause: stalker) if reaction window expires while visible', () => {
    const state = createGameState('single', config);
    state.night = 2;
    state.player.location = 'kitchen';
    state.lights = true;

    const events = createEventBus();
    const encounterManager = createEncounterManager(state, config, events);
    const stalker = createStalkerController({
      encounterManager,
      cfg: config,
      events,
      rng: createRng(29),
    });

    const causes: string[] = [];
    events.on('gameOver', (p) => causes.push(p.cause));

    expect(stalker.spawnCheck(state, 60)).toBe(true);
    stalker.tick(state, 0.1, 61);
    expect(state.nightState.stalker.state).toBe('visible');

    stalker.tick(state, config.tuning.entities.quickTimeWindowRealSeconds, 61);
    expect(causes).toEqual(['stalker']);
    expect(state.nightState.stalker.state).toBe('resolved');
  });

  it('onRoommateContact() clears an active Stalker', () => {
    const state = createGameState('single', config);
    state.night = 2;
    state.player.location = 'kitchen';
    state.lights = true;

    const events = createEventBus();
    const encounterManager = createEncounterManager(state, config, events);
    const stalker = createStalkerController({
      encounterManager,
      cfg: config,
      events,
      rng: createRng(31),
    });

    expect(stalker.spawnCheck(state, 60)).toBe(true);
    stalker.tick(state, 0.1, 61);
    expect(state.nightState.stalker.state).toBe('visible');

    stalker.onRoommateContact(state, events, 62);
    expect(state.nightState.stalker.state).toBe('idle');
    expect(state.nightState.stalker.hitsLanded).toBe(0);
    expect(state.nightState.stalker.section).toBeNull();
  });
});
