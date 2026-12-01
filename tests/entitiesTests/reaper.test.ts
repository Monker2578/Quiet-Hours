import { describe, expect, it } from 'vitest';
import { config } from '../../src/core/config';
import { createEventBus } from '../../src/core/events';
import { createRng } from '../../src/core/rng';
import { createEncounterManager } from '../../src/encounters/encounterManager';
import { createReaperController } from '../../src/entities/reaper';
import { createGameState } from '../../src/state/gameState';

describe('reaper entity', () => {
  it('computes spawnChance from sanity threshold and multipliers', () => {
    const state = createGameState('single', config);
    const events = createEventBus();
    const encounterManager = createEncounterManager(state, config, events);
    const reaper = createReaperController({ encounterManager, cfg: config, events, rng: createRng(1) });

    state.nightState.sanity = 80;
    expect(reaper.spawnChance(state)).toBe(25);

    state.nightState.sanity = 20;
    expect(reaper.spawnChance(state)).toBe(50);
  });

  it('respects startNight and active encounter lock in canSpawn', () => {
    const state = createGameState('single', config);
    const events = createEventBus();
    const encounterManager = createEncounterManager(state, config, events);
    const reaper = createReaperController({ encounterManager, cfg: config, events, rng: createRng(1) });

    state.night = 0 as never;
    expect(reaper.canSpawn(state, 60)).toBe(false);

    state.night = 1;
    expect(reaper.canSpawn(state, 60)).toBe(true);
  });

  it('triggers alarm on detection and ends in gameOver if player does not hide/crouch', () => {
    const state = createGameState('single', config);
    state.night = 3;
    state.player.location = 'north-hallway';
    state.lights = true;

    const events = createEventBus();
    const gameOvers: string[] = [];
    events.on('gameOver', (p) => gameOvers.push(p.cause));

    const encounterManager = createEncounterManager(state, config, events);
    const reaper = createReaperController({ encounterManager, cfg: config, events, rng: createRng(1) });

    state.nightState.reaper.state = 'active';
    state.nightState.reaper.section = 'north-hallway';

    reaper.tick(state, 0.1, 60);
    expect(state.nightState.reaper.state).toBe('alarm');
    expect(encounterManager.getActiveEntity()).toBe('reaper');

    reaper.tick(state, config.tuning.entities.reaper.walkingAlarmFadeRealSeconds + 0.1, 60);
    expect(state.nightState.reaper.state).toBe('resolved');
    expect(gameOvers).toEqual(['reaper']);
  });

  it('dismisses alarm if player crouches with lights off before fade', () => {
    const state = createGameState('single', config);
    state.night = 3;
    state.player.location = 'north-hallway';
    state.lights = true;

    const events = createEventBus();
    const encounterManager = createEncounterManager(state, config, events);
    const reaper = createReaperController({ encounterManager, cfg: config, events, rng: createRng(1) });

    state.nightState.reaper.state = 'active';
    state.nightState.reaper.section = 'north-hallway';
    reaper.tick(state, 0.1, 60);
    expect(state.nightState.reaper.state).toBe('alarm');

    state.lights = false;
    state.player.crouching = true;
    reaper.tick(state, 0.1, 60);
    expect(state.nightState.reaper.state).toBe('idle');
    expect(encounterManager.getActiveEntity()).toBeNull();
  });

  it('handles onRoommateContact cleanly', () => {
    const state = createGameState('double', config);
    state.night = 3;
    const events = createEventBus();
    const encounterManager = createEncounterManager(state, config, events);
    const reaper = createReaperController({ encounterManager, cfg: config, events, rng: createRng(1) });

    state.nightState.reaper.state = 'active';
    state.nightState.reaper.section = 'north-hallway';
    reaper.onRoommateContact(state, events, 120);
    expect(state.nightState.reaper.state).toBe('idle');
  });
});
