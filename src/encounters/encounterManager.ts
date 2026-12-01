import { config as defaultConfig, type GameConfig } from '../core/config';
import {
  gameEvents as defaultEvents,
  type EncounterOutcome,
  type EntityId,
  type EventBus,
} from '../core/events';
import type { GameState } from '../state/gameState';

export interface EncounterManager {
  hasActiveEncounter(): boolean;
  getActiveEntity(): EntityId | null;
  getSanityDrainMultiplier(): number;
  startEncounter(entityId: EntityId, inGameMinute: number): boolean;
  endEncounter(entityId: EntityId, outcome: EncounterOutcome, inGameMinute: number): boolean;
}

export function createEncounterManager(
  state: GameState,
  cfg: GameConfig = defaultConfig,
  events: EventBus = defaultEvents
): EncounterManager {
  return {
    hasActiveEncounter(): boolean {
      return state.nightState.encounter.activeEntity !== null;
    },

    getActiveEntity(): EntityId | null {
      return state.nightState.encounter.activeEntity;
    },

    getSanityDrainMultiplier(): number {
      return state.nightState.encounter.activeEntity !== null
        ? cfg.tuning.sanity.encounterDrainMultiplier
        : 1;
    },

    startEncounter(entityId: EntityId, inGameMinute: number): boolean {
      if (state.nightState.encounter.activeEntity !== null) {
        return false;
      }

      state.nightState.encounter.activeEntity = entityId;
      events.emit('encounterStarted', {
        entityId,
        inGameMinute,
      });
      return true;
    },

    endEncounter(entityId: EntityId, outcome: EncounterOutcome, inGameMinute: number): boolean {
      if (state.nightState.encounter.activeEntity !== entityId) {
        return false;
      }

      state.nightState.encounter.activeEntity = null;

      if (entityId === 'bed') {
        state.nightState.bed.cooldownUntilInGameMinute =
          inGameMinute + cfg.tuning.entities.bed.cooldownInGameMinutes;
      }

      events.emit('encounterEnded', {
        entityId,
        outcome,
        inGameMinute,
      });
      return true;
    },
  };
}