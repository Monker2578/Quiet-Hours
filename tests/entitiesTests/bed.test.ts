import { describe, expect, it } from 'vitest';
import { createClockFromConfig } from '../../src/core/clock';
import { config } from '../../src/core/config';
import { createEventBus } from '../../src/core/events';
import { createRng, nextBool } from '../../src/core/rng';
import { createEncounterManager } from '../../src/encounters/encounterManager';
import { createQuickTimeController } from '../../src/encounters/quickTime';
import { createBedEntity } from '../../src/entities/bed';
import { createGameState } from '../../src/state/gameState';
import { setLights } from '../../src/systems/lights';
import { createScheduler } from '../../src/systems/scheduler';

function findPassingSeed(probability = 0.5): number {
  let seed = 1;
  while (!nextBool(createRng(seed), probability)) {
    seed += 1;
  }
  return seed;
}

describe('G5-4 & G5-6 & G5-9 & G5-11: Bed spawn schedule, lights block, cooldown, and encounter flow', () => {
  it('runs spawn checks only at the four configured minutes (60, 180, 300, 420) across a full night', () => {
    const state = createGameState('single', config);
    const events = createEventBus();
    const rng = createRng(12345);
    const encounters = createEncounterManager(state, config, events);
    const qt = createQuickTimeController(events);
    const bed = createBedEntity(rng, encounters, qt, config, events);

    const checkedMinutes: number[] = [];
    const scheduler = createScheduler({
      state,
      bed,
      cfg: config,
      onBedCheck(inGameMinute) {
        checkedMinutes.push(inGameMinute);
      },
    });

    const clock = createClockFromConfig(config, (ev) => {
      if (ev.type === 'hour') {
        scheduler.handleHourBoundary(ev);
      }
    });

    // Advance full 480 in-game minutes (11 PM to 7 AM = 2400 real seconds)
    for (let s = 0; s < 2400; s += 5) {
      clock.tick(5);
      // Keep bed idle so every scheduled check executes
      if (qt.isActive()) {
        qt.cancel();
        encounters.endEncounter('bed', 'dismissed', clock.getWholeInGameMinutes());
      }
      state.nightState.bed.state = 'idle';
      state.nightState.bed.cooldownUntilInGameMinute = null;
    }

    expect(clock.isNightComplete()).toBe(true);
    expect(checkedMinutes).toEqual([60, 180, 300, 420]);
  });

  it('skips spawn check when lights are on without rerolling, and resumes when lights turn off (scenario)', () => {
    const state = createGameState('single', config);
    const events = createEventBus();
    const passingSeed = findPassingSeed(0.5);

    const rng = createRng(passingSeed);
    const encounters = createEncounterManager(state, config, events);
    const qt = createQuickTimeController(events);
    const bed = createBedEntity(rng, encounters, qt, config, events);

    // Lights on at 4:00 a.m. (minute 300)
    setLights(state, true, events);
    expect(bed.spawnCheck(state, 300)).toBe(false);
    expect(state.nightState.bed.state).toBe('idle');

    // Turning lights off right after does NOT retroactively reroll minute 300
    setLights(state, false, events);
    expect(state.nightState.bed.state).toBe('idle');

    // Next check at 6:00 a.m. (minute 420) with lights off rolls and activates
    expect(bed.spawnCheck(state, 420)).toBe(true);
    expect(state.nightState.bed.state).toBe('active');
    expect(encounters.getActiveEntity()).toBe('bed');
  });

  it('produces an empirical ~50% spawn rate and replays identically with the same seed', () => {
    const runBatch = (seed: number): boolean[] => {
      const rng = createRng(seed);
      const results: boolean[] = [];
      for (let i = 0; i < 400; i += 1) {
        const state = createGameState('single', config);
        const events = createEventBus();
        const encounters = createEncounterManager(state, config, events);
        const qt = createQuickTimeController(events);
        const bed = createBedEntity(rng, encounters, qt, config, events);
        results.push(bed.spawnCheck(state, 60));
      }
      return results;
    };

    const first = runBatch(2026);
    const second = runBatch(2026);
    expect(first).toEqual(second);

    const spawns = first.filter(Boolean).length;
    expect(spawns).toBeGreaterThan(165);
    expect(spawns).toBeLessThan(235);
  });

  it('holds active state when player is outside dorm and triggers encounter on dorm entry (D9)', () => {
    const state = createGameState('single', config);
    state.player.location = 'kitchen';
    const events = createEventBus();
    const passingSeed = findPassingSeed(0.5);

    const encounters = createEncounterManager(state, config, events);
    const qt = createQuickTimeController(events);
    const bed = createBedEntity(createRng(passingSeed), encounters, qt, config, events);

    expect(bed.spawnCheck(state, 60)).toBe(true);
    expect(state.nightState.bed.state).toBe('active');
    expect(encounters.hasActiveEncounter()).toBe(false);
    expect(qt.isActive()).toBe(false);

    // Player enters dorm at minute 75
    state.player.location = 'dorm';
    expect(bed.tryTriggerEncounter(state, 75)).toBe(true);
    expect(encounters.getActiveEntity()).toBe('bed');
    expect(qt.isActive()).toBe(true);
  });

  it('blocks checks during 120-minute cooldown after resisting and resumes at next grid check (scenario)', () => {
    const state = createGameState('single', config);
    const events = createEventBus();
    const passingSeed = findPassingSeed(0.5);

    const encounters = createEncounterManager(state, config, events);
    const qt = createQuickTimeController(events);
    const bed = createBedEntity(createRng(passingSeed), encounters, qt, config, events);

    // Spawn at midnight (minute 60)
    expect(bed.spawnCheck(state, 60)).toBe(true);
    expect(encounters.getActiveEntity()).toBe('bed');

    // Player resists (8 presses) -> resolved, cooldownUntil = 60 + 120 = 180
    for (let i = 0; i < 8; i += 1) {
      qt.press();
    }
    expect(state.nightState.bed.state).toBe('resolved');
    expect(state.nightState.bed.cooldownUntilInGameMinute).toBe(180);

    // Check during active cooldown (minute 120 / 1 a.m.) is blocked
    expect(bed.canSpawn(state, 120)).toBe(false);

    // Suppose encounter ended at 1:00 a.m. (minute 120) -> cooldown ends at 3:00 a.m. (minute 240)
    state.nightState.bed.state = 'resolved';
    state.nightState.bed.cooldownUntilInGameMinute = 240;

    // 2:00 a.m. (minute 180) is still blocked by cooldown
    expect(bed.canSpawn(state, 180)).toBe(false);
    // 4:00 a.m. (minute 300, next grid check after 3:00 a.m.) allows spawn again
    expect(bed.canSpawn(state, 300)).toBe(true);
  });

  it('emits gameOver with cause bed when quick-time expires', () => {
    const state = createGameState('single', config);
    const events = createEventBus();
    const passingSeed = findPassingSeed(0.5);

    const gameOvers: Array<{ cause: string; night: number; inGameMinute: number }> = [];
    events.on('gameOver', (payload) => gameOvers.push(payload));

    const encounters = createEncounterManager(state, config, events);
    const qt = createQuickTimeController(events);
    const bed = createBedEntity(createRng(passingSeed), encounters, qt, config, events);

    bed.spawnCheck(state, 60);
    qt.tick(3.0);

    expect(gameOvers).toEqual([{ cause: 'bed', night: 1, inGameMinute: 60 }]);
    expect(encounters.hasActiveEncounter()).toBe(false);
  });

  it('dismisses active or spawned bed cleanly when onRoommateContact is called', () => {
    const state = createGameState('double', config);
    const events = createEventBus();
    const passingSeed = findPassingSeed(0.5);

    const ended: string[] = [];
    events.on('encounterEnded', (p) => ended.push(p.outcome));

    const encounters = createEncounterManager(state, config, events);
    const qt = createQuickTimeController(events);
    const bed = createBedEntity(createRng(passingSeed), encounters, qt, config, events);

    bed.spawnCheck(state, 60);
    expect(qt.isActive()).toBe(true);

    bed.onRoommateContact(state, events, 65, config);
    expect(qt.isActive()).toBe(false);
    expect(encounters.hasActiveEncounter()).toBe(false);
    expect(state.nightState.bed.state).toBe('resolved');
    expect(state.nightState.bed.cooldownUntilInGameMinute).toBe(185);
    expect(ended).toEqual(['dismissed']);
  });
});