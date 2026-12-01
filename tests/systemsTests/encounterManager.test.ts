import { describe, expect, it } from 'vitest';
import { config } from '../../src/core/config';
import { createEventBus } from '../../src/core/events';
import { createEncounterManager } from '../../src/encounters/encounterManager';
import { createGameState } from '../../src/state/gameState';
import { applyDrain } from '../../src/systems/sanity';

describe('G5-7 & G5-11: Encounter manager and 2x sanity drain', () => {
  it('applies flat 2x sanity drain while an encounter is active and returns to 1x on end', () => {
    const state = createGameState('single', config);
    const events = createEventBus();
    const manager = createEncounterManager(state, config, events);

    expect(manager.getSanityDrainMultiplier()).toBe(1);
    expect(manager.startEncounter('bed', 60)).toBe(true);
    expect(manager.hasActiveEncounter()).toBe(true);
    expect(manager.getSanityDrainMultiplier()).toBe(2);

    // Base drain is 1 per 5 in-game minutes; 2x drain over 5 minutes = 2 sanity lost
    applyDrain(state, 5, manager.hasActiveEncounter(), config, events);
    expect(state.nightState.sanity).toBe(98);

    expect(manager.endEncounter('bed', 'resisted', 60)).toBe(true);
    expect(manager.hasActiveEncounter()).toBe(false);
    expect(manager.getSanityDrainMultiplier()).toBe(1);

    // Normal 1x drain over 5 minutes = 1 sanity lost
    applyDrain(state, 5, manager.hasActiveEncounter(), config, events);
    expect(state.nightState.sanity).toBe(97);
  });

  it('refuses a second startEncounter while one is already active and never stacks drain', () => {
    const state = createGameState('single', config);
    const events = createEventBus();
    const manager = createEncounterManager(state, config, events);

    const started: string[] = [];
    events.on('encounterStarted', (p) => started.push(p.entityId));

    expect(manager.startEncounter('bed', 60)).toBe(true);
    expect(manager.startEncounter('stalker', 60)).toBe(false);

    expect(started).toEqual(['bed']);
    expect(manager.getActiveEntity()).toBe('bed');
    expect(manager.getSanityDrainMultiplier()).toBe(2);

    applyDrain(state, 5, manager.hasActiveEncounter(), config, events);
    expect(state.nightState.sanity).toBe(98);
  });
});