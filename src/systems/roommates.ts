import { config as defaultConfig, type GameConfig } from '../core/config';
import { gameEvents, type EntityId, type EventBus } from '../core/events';
import { nextInt, type Rng } from '../core/rng';
import type { EncounterManager } from '../encounters/encounterManager';
import type { GameState, RoommateState } from '../state/gameState';
import { buildSectionGraph, type SectionGraph, type SectionId } from '../world/map';

const DORM_SECTION: SectionId = 'dorm';
const SUITE_SECTION: SectionId = 'suite';
const COMMON_ROOM_SECTION: SectionId = 'common-room';

/**
 * Returns the valid roommate destinations from `current` (excluding `dorm` per D10).
 */
export function getAllowedRoommateDestinations(
  current: SectionId,
  graph: SectionGraph
): SectionId[] {
  return graph.neighbors(current).filter((id) => id !== DORM_SECTION);
}

/**
 * Puts triple mode's sleeper roommate to sleep at 3 a.m. in common-room (D7).
 */
export function handleRoommateSleepHour(
  state: GameState,
  bus: EventBus = gameEvents
): void {
  if (state.nightState.roommateWakeRemainingGameMinutes > 0) {
    return;
  }

  for (const roommate of state.roommates) {
    if (roommate.role === 'sleeper' && roommate.state !== 'asleep') {
      roommate.location = COMMON_ROOM_SECTION;
      roommate.state = 'asleep';
      roommate.pendingExitTo = null;
      roommate.exitCueRemainingRealSeconds = 0;
      bus.emit('roommateSlept', {
        roommateId: roommate.id,
        location: roommate.location,
      });
    }
  }
}

/**
 * Evaluates a 3-in-game-minute movement roll for awake roaming roommates using the seeded RNG.
 * Leaving `suite` queues a 10-real-second door cue before stepping into `common-room` (D4, D6).
 */
export function rollRoommateMovement(
  state: GameState,
  rng: Rng,
  graph: SectionGraph = buildSectionGraph(defaultConfig),
  cfg: GameConfig = defaultConfig,
  bus: EventBus = gameEvents
): void {
  for (const roommate of state.roommates) {
    if (roommate.role !== 'roamer' || roommate.state === 'asleep') {
      continue;
    }

    // Already waiting on the suite door cue countdown
    if (roommate.pendingExitTo !== null) {
      continue;
    }

    const options = getAllowedRoommateDestinations(roommate.location, graph);
    if (options.length === 0) {
      continue;
    }

    // Include staying put as one option so movement feels natural rather than hyperactive
    const choices: SectionId[] = [roommate.location, ...options];
    const picked = choices[nextInt(rng, 0, choices.length - 1)];

    if (picked === roommate.location) {
      continue;
    }

    if (roommate.location === SUITE_SECTION) {
      const cueSeconds = cfg.tuning.roommates.suiteExitCueRealSeconds;
      roommate.pendingExitTo = picked;
      roommate.exitCueRemainingRealSeconds = cueSeconds;
      bus.emit('roommateDoorCue', {
        roommateId: roommate.id,
        from: SUITE_SECTION,
        to: picked,
        secondsUntilExit: cueSeconds,
      });
    } else {
      const previous = roommate.location;
      roommate.location = picked;
      bus.emit('roommateMoved', {
        roommateId: roommate.id,
        from: previous,
        to: picked,
      });
    }
  }
}

/**
 * Advances real-time countdowns for roommates exiting the suite and scream wake timers.
 */
export function updateRoommates(
  state: GameState,
  deltaRealSeconds: number,
  bus: EventBus = gameEvents,
  cfg: GameConfig = defaultConfig
): void {
  if (!Number.isFinite(deltaRealSeconds) || deltaRealSeconds < 0) {
    throw new Error(
      `deltaRealSeconds must be a non-negative finite number (got ${deltaRealSeconds}).`
    );
  }

  if (state.nightState.roommateWakeRemainingGameMinutes > 0) {
    const deltaGameMinutes = deltaRealSeconds / cfg.tuning.time.realSecondsPerInGameMinute;
    state.nightState.roommateWakeRemainingGameMinutes = Math.max(
      0,
      state.nightState.roommateWakeRemainingGameMinutes - deltaGameMinutes
    );
  }

  for (const roommate of state.roommates) {
    if (roommate.pendingExitTo === null) {
      continue;
    }

    roommate.exitCueRemainingRealSeconds -= deltaRealSeconds;
    if (roommate.exitCueRemainingRealSeconds <= 0) {
      const from = roommate.location;
      const to = roommate.pendingExitTo;
      roommate.location = to;
      roommate.pendingExitTo = null;
      roommate.exitCueRemainingRealSeconds = 0;
      bus.emit('roommateMoved', {
        roommateId: roommate.id,
        from,
        to,
      });
    }
  }
}

export function getRoommatesInSection(
  state: GameState,
  section: SectionId
): RoommateState[] {
  return state.roommates.filter((r) => r.location === section);
}

/**
 * Wakes all roommates for `durationGameMinutes` (e.g. after a successful scream).
 */
export function wakeRoommates(
  state: GameState,
  durationGameMinutes: number,
  inGameMinute: number,
  bus: EventBus = gameEvents
): string[] {
  if (state.roommates.length === 0) {
    return [];
  }

  state.nightState.roommateWakeRemainingGameMinutes = Math.max(
    state.nightState.roommateWakeRemainingGameMinutes,
    durationGameMinutes
  );

  const wokenIds: string[] = [];
  for (const roommate of state.roommates) {
    roommate.state = 'awake';
    wokenIds.push(roommate.id);
  }

  bus.emit('roommatesWoken', {
    roommateIds: wokenIds,
    wakeDurationGameMinutes: state.nightState.roommateWakeRemainingGameMinutes,
    inGameMinute,
  });

  return wokenIds;
}

export interface RoommateContactTarget {
  onRoommateContact(state: GameState, events: EventBus, inGameMinute: number, cfg?: GameConfig): void;
}

export type EntityRegistry = Partial<Record<EntityId, RoommateContactTarget>>;

function isEntityActiveInSection(
  state: GameState,
  entityId: EntityId,
  section: SectionId,
  cfg: GameConfig
): boolean {
  switch (entityId) {
    case 'bed':
      return (
        state.nightState.bed.state === 'active' &&
        section === cfg.tuning.entities.bed.section
      );
    case 'reaper':
      return (
        (state.nightState.reaper.state === 'active' ||
          state.nightState.reaper.state === 'alarm') &&
        state.nightState.reaper.section === section
      );
    case 'knocker':
      return (
        (state.nightState.knocker.state === 'knocking' ||
          state.nightState.knocker.state === 'unraveling' ||
          state.nightState.knocker.state === 'active') &&
        state.nightState.knocker.windowSection === section
      );
    case 'stalker':
      return (
        (state.nightState.stalker.state === 'hidden' ||
          state.nightState.stalker.state === 'visible') &&
        state.nightState.stalker.section === section
      );
  }
}

/**
 * Checks if any awake roommate occupies the same section as an active entity.
 * Invokes `onRoommateContact()` on the entity, voids any active encounter, and emits `entityDestroyedByRoommate`.
 */
export function resolveRoommateEntityContact(
  state: GameState,
  entities: EntityRegistry,
  encounterManager: EncounterManager,
  inGameMinute: number,
  bus: EventBus = gameEvents,
  cfg: GameConfig = defaultConfig
): EntityId[] {
  const destroyed: EntityId[] = [];
  const entityIds: EntityId[] = ['bed', 'reaper', 'knocker', 'stalker'];

  for (const roommate of state.roommates) {
    if (roommate.state !== 'awake') {
      continue;
    }

    for (const entityId of entityIds) {
      const entity = entities[entityId];
      if (!entity) {
        continue;
      }

      if (!isEntityActiveInSection(state, entityId, roommate.location, cfg)) {
        continue;
      }

      entity.onRoommateContact(state, bus, inGameMinute, cfg);

      if (encounterManager.getActiveEntity() === entityId) {
        encounterManager.endEncounter(entityId, 'dismissed', inGameMinute);
      }

      bus.emit('entityDestroyedByRoommate', {
        entityId,
        roommateId: roommate.id,
        section: roommate.location,
        inGameMinute,
      });

      destroyed.push(entityId);
    }
  }

  return destroyed;
}