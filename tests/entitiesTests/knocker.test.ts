import { describe, expect, it } from 'vitest';
import { config } from '../../src/core/config';
import { createEventBus } from '../../src/core/events';
import { createRng } from '../../src/core/rng';
import { createEncounterManager } from '../../src/encounters/encounterManager';
import { createKnockerController } from '../../src/entities/knocker';
import { createGameState } from '../../src/state/gameState';
import { sectionToWindowId, setWindowState } from '../../src/world/windows';

describe('Window Knocker Entity (G7-4)', () => {
  it('does not spawn before startNight and spawns deterministically on or after startNight', () => {
    const state = createGameState('single', config);
    const events = createEventBus();
    const encounterManager = createEncounterManager(state, config, events);
    const knocker = createKnockerController({
      encounterManager,
      cfg: config,
      events,
      rng: createRng(7),
    });

    state.night = 2;
    expect(knocker.canSpawn(state, 60)).toBe(false);
    expect(knocker.spawnCheck(state, 60)).toBe(false);

    state.night = 3;
    expect(knocker.canSpawn(state, 60)).toBe(true);
    expect(knocker.spawnCheck(state, 60)).toBe(true);
    expect(state.nightState.knocker.state).toBe('knocking');
    expect(['dorm', 'common-room']).toContain(state.nightState.knocker.windowSection);
  });

  it('escalates knocking -> unraveling -> gameOver (cause: knocker) when window stays open', () => {
    const state = createGameState('single', config);
    state.night = 3;
    const events = createEventBus();
    const encounterManager = createEncounterManager(state, config, events);
    const knocker = createKnockerController({
      encounterManager,
      cfg: config,
      events,
      rng: createRng(11),
    });

    const causes: string[] = [];
    events.on('gameOver', (payload) => {
      causes.push(payload.cause);
    });

    expect(knocker.spawnCheck(state, 60)).toBe(true);
    const windowSection = state.nightState.knocker.windowSection!;
    const windowId = sectionToWindowId(windowSection);
    setWindowState(state, windowId, 'open', events);

    // Advance past warningPhaseRealSeconds (30s) -> unraveling
    knocker.tick(state, config.tuning.entities.knocker.warningPhaseRealSeconds, 61);
    expect(state.nightState.knocker.state).toBe('unraveling');
    expect(state.windows[windowId]).toBe('unraveling');
    expect(state.nightState.encounter.activeEntity).toBe('knocker');

    // Advance past quickTimeWindowRealSeconds (3s) -> breach & gameOver
    knocker.tick(state, config.tuning.entities.quickTimeWindowRealSeconds, 61);
    expect(causes).toEqual(['knocker']);
    expect(state.nightState.knocker.state).toBe('resolved');
  });

  it('locking the window stops the Knocker and enters cooldown', () => {
    const state = createGameState('single', config);
    state.night = 3;
    const events = createEventBus();
    const encounterManager = createEncounterManager(state, config, events);
    const knocker = createKnockerController({
      encounterManager,
      cfg: config,
      events,
      rng: createRng(13),
    });

    expect(knocker.spawnCheck(state, 60)).toBe(true);
    const windowSection = state.nightState.knocker.windowSection!;
    const windowId = sectionToWindowId(windowSection);
    setWindowState(state, windowId, 'open', events);

    // Player locks the window
    setWindowState(state, windowId, 'locked', events);
    knocker.tick(state, 1, 61);

    expect(state.nightState.knocker.state).toBe('resolved');
    expect(state.nightState.knocker.cooldownUntilInGameMinute).toBe(121);
    expect(knocker.canSpawn(state, 100)).toBe(false);
  });

  it('onRoommateContact() clears an active Knocker', () => {
    const state = createGameState('single', config);
    state.night = 3;
    const events = createEventBus();
    const encounterManager = createEncounterManager(state, config, events);
    const knocker = createKnockerController({
      encounterManager,
      cfg: config,
      events,
      rng: createRng(17),
    });

    expect(knocker.spawnCheck(state, 60)).toBe(true);
    expect(state.nightState.knocker.state).toBe('knocking');

    knocker.onRoommateContact(state, events, 62);
    expect(state.nightState.knocker.state).toBe('idle');
    expect(state.nightState.knocker.windowSection).toBeNull();
  });
});
