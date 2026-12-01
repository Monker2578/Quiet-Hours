import { config as defaultConfig, type GameConfig } from '../core/config';
import { gameEvents, type EntityId, type EventBus } from '../core/events';
import { nextInt, type Rng } from '../core/rng';
import type { EncounterManager } from '../encounters/encounterManager';
import type { GameState } from '../state/gameState';
import {
  resolveRoommateEntityContact,
  wakeRoommates,
  type EntityRegistry,
} from './roommates';

export type NightNumber = 1 | 2 | 3 | 4 | 5;

export interface QuickTimeCanceler {
  isActive(): boolean;
  cancel?(): void;
}

export type ScreamAttemptResult =
  | {
      attempted: false;
      reason: 'disabled_in_mode' | 'no_screams_left' | 'no_roommates';
    }
  | {
      attempted: true;
      succeeded: boolean;
      screamsLeft: number;
      chancePercent: number;
      voidedEntity: EntityId | null;
    };

export interface AttemptScreamOptions {
  state: GameState;
  rng: Rng;
  inGameMinute: number;
  encounterManager: EncounterManager;
  entities?: EntityRegistry;
  quickTime?: QuickTimeCanceler;
  cfg?: GameConfig;
  bus?: EventBus;
}

/**
 * Returns the configured scream success percentage for a given night (1 to 5).
 * Reads `screams.successCurvePercent` from config without hardcoding curve numbers.
 */
export function successChanceForNight(
  night: NightNumber,
  cfg: GameConfig = defaultConfig
): number {
  const totalNights = cfg.tuning.time.totalNights;
  if (!Number.isInteger(night) || night < 1 || night > totalNights) {
    throw new Error(`night must be an integer between 1 and ${totalNights} (got ${night}).`);
  }

  const curve = cfg.tuning.screams.successCurvePercent;
  const value = curve[night - 1];
  if (typeof value !== 'number' || Number.isNaN(value)) {
    throw new Error(`Missing scream success curve value for night ${night}.`);
  }

  return value;
}

/**
 * Attempts a scream for help:
 * - Guards against single mode, empty roommate roster, or exhausted scream budget.
 * - Decrements `state.screamsLeft` by 1 on attempt.
 * - Evaluates the per-night success curve using seeded RNG.
 * - On success: wakes roommates for `roommateWakeDurationInGameMinutes`, voids any active encounter
 *   without failure penalties, clears the encountered entity, and resolves roommate-section contact.
 */
export function attemptScream(options: AttemptScreamOptions): ScreamAttemptResult {
  const {
    state,
    rng,
    inGameMinute,
    encounterManager,
    entities,
    quickTime,
    cfg = defaultConfig,
    bus = gameEvents,
  } = options;

  if (!cfg.tuning.modes[state.mode].screamsAllowed) {
    return { attempted: false, reason: 'disabled_in_mode' };
  }

  if (state.roommates.length === 0) {
    return { attempted: false, reason: 'no_roommates' };
  }

  if (state.screamsLeft <= 0) {
    return { attempted: false, reason: 'no_screams_left' };
  }

  state.screamsLeft -= 1;
  const chancePercent = successChanceForNight(state.night, cfg);

  bus.emit('screamAttempted', {
    night: state.night,
    screamsLeft: state.screamsLeft,
    chancePercent,
    inGameMinute,
  });

  const roll = nextInt(rng, 1, 100);
  const succeeded = roll <= chancePercent;

  if (!succeeded) {
    bus.emit('screamFailed', {
      night: state.night,
      screamsLeft: state.screamsLeft,
      inGameMinute,
    });
    return {
      attempted: true,
      succeeded: false,
      screamsLeft: state.screamsLeft,
      chancePercent,
      voidedEntity: null,
    };
  }

  const wakeDurationGameMinutes = cfg.tuning.screams.roommateWakeDurationInGameMinutes;
  wakeRoommates(state, wakeDurationGameMinutes, inGameMinute, bus);

  const activeEntity = encounterManager.getActiveEntity();
  if (activeEntity !== null) {
    if (quickTime?.isActive() && quickTime.cancel) {
      quickTime.cancel();
    }
    encounterManager.endEncounter(activeEntity, 'dismissed', inGameMinute);
    if (entities?.[activeEntity]) {
      entities[activeEntity].onRoommateContact(state, bus, inGameMinute, cfg);
    }
  }

  if (entities) {
    resolveRoommateEntityContact(state, entities, encounterManager, inGameMinute, bus, cfg);
  }

  bus.emit('screamSucceeded', {
    night: state.night,
    screamsLeft: state.screamsLeft,
    wakeDurationGameMinutes,
    voidedEntity: activeEntity,
    inGameMinute,
  });

  return {
    attempted: true,
    succeeded: true,
    screamsLeft: state.screamsLeft,
    chancePercent,
    voidedEntity: activeEntity,
  };
}