import { gameEvents, type EventBus, type SuiteDoorState } from '../core/events';
import type { GameState } from '../state/gameState';

export function isSuiteDoorOpen(state: GameState): boolean {
  return state.suiteDoor === 'open';
}

export function setSuiteDoor(
  state: GameState,
  next: SuiteDoorState,
  bus: EventBus = gameEvents
): boolean {
  if (state.suiteDoor === next) {
    return false;
  }
  const previous = state.suiteDoor;
  state.suiteDoor = next;
  bus.emit('doorChanged', {
    door: 'suite',
    previous,
    current: next,
  });
  return true;
}

/**
 * Toggles the suite door between 'closed' and 'open'.
 * Treats 'unlocked' (from Milestone 6) as closed-but-openable -> transitions to 'open'.
 */
export function toggleSuiteDoor(state: GameState, bus: EventBus = gameEvents): SuiteDoorState {
  const next: SuiteDoorState = state.suiteDoor === 'open' ? 'closed' : 'open';
  setSuiteDoor(state, next, bus);
  return state.suiteDoor;
}