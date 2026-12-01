import { gameEvents, type EventBus, type WindowId, type WindowState } from '../core/events';
import type { GameState } from '../state/gameState';

/**
 * Spec rule: a window counts as closed ONLY when it is 'locked'.
 * Both 'open' and 'unraveling' count as not closed.
 */
export function isClosed(window: WindowState): boolean {
  return window === 'locked';
}

export function setWindowState(
  state: GameState,
  window: WindowId,
  next: WindowState,
  bus: EventBus = gameEvents
): boolean {
  const previous = state.windows[window];
  if (previous === next) {
    return false;
  }
  state.windows[window] = next;
  bus.emit('windowChanged', {
    window,
    previous,
    current: next,
  });
  return true;
}

export function sectionToWindowId(section: 'dorm' | 'common-room'): WindowId {
  return section === 'dorm' ? 'dorm' : 'commonRoom';
}

export function windowIdToSection(window: WindowId): 'dorm' | 'common-room' {
  return window === 'dorm' ? 'dorm' : 'common-room';
}

/**
 * Toggles a window between 'open' and 'locked' (D11).
 */
export function toggleWindow(
  state: GameState,
  window: WindowId,
  bus: EventBus = gameEvents
): WindowState {
  const previous = state.windows[window];
  const next: WindowState = previous === 'locked' ? 'open' : 'locked';
  setWindowState(state, window, next, bus);
  return state.windows[window];
}