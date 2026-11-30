import { config as defaultConfig, type GameConfig } from '../core/config';
import { gameEvents, type EventBus } from '../core/events';
import { nextInt, type Rng } from '../core/rng';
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
 * Advances real-time countdowns for roommates exiting the suite.
 */
export function updateRoommates(
  state: GameState,
  deltaRealSeconds: number,
  bus: EventBus = gameEvents
): void {
  if (!Number.isFinite(deltaRealSeconds) || deltaRealSeconds < 0) {
    throw new Error(
      `deltaRealSeconds must be a non-negative finite number (got ${deltaRealSeconds}).`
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