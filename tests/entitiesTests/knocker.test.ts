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

    state.night = 0 as never;
    expect(knocker.canSpawn(state, 60)).toBe(false);
    expect(knocker.spawnCheck(state, 60)).toBe(false);

    state.night = 1;
    expect(knocker.canSpawn(state, 60)).toBe(true);
    expect(knocker.spawnCheck(state, 60)).toBe(true);
    expect(state.nightState.knocker.state).toBe('knocking');
    expect(state.nightState.knocker.windowSection).toBe('dorm');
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

  it('restricts Night 1 to dorm window only and can open it, while Night 2+ allows both dorm and common-room', () => {
    const events = createEventBus();

    // Night 1: across many seeds, only 'dorm' is ever selected, and it can enter/unravel
    for (let seed = 1; seed <= 20; seed += 1) {
      const state = createGameState('single', config);
      state.night = 1;
      const encounterManager = createEncounterManager(state, config, events);
      const knocker = createKnockerController({
        encounterManager,
        cfg: config,
        events,
        rng: createRng(seed),
      });

      expect(knocker.spawnCheck(state, 60)).toBe(true);
      expect(state.nightState.knocker.windowSection).toBe('dorm');

      // Open dorm window and advance past warning phase -> enters unraveling on dorm window
      setWindowState(state, 'dorm', 'open', events);
      knocker.tick(state, config.tuning.entities.knocker.warningPhaseRealSeconds, 61);
      expect(state.nightState.knocker.state).toBe('unraveling');
      expect(state.windows.dorm).toBe('unraveling');
    }

    // Night 2+: both 'dorm' and 'common-room' are eligible
    const seenSections = new Set<string | null>();
    for (let seed = 1; seed <= 20; seed += 1) {
      const state = createGameState('single', config);
      state.night = 2;
      const encounterManager = createEncounterManager(state, config, events);
      const knocker = createKnockerController({
        encounterManager,
        cfg: config,
        events,
        rng: createRng(seed),
      });

      expect(knocker.spawnCheck(state, 60)).toBe(true);
      seenSections.add(state.nightState.knocker.windowSection);
    }
    expect(seenSections.has('dorm')).toBe(true);
    expect(seenSections.has('common-room')).toBe(true);
  });
});
