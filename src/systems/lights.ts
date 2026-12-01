import { gameEvents, type EventBus } from '../core/events';
import type { GameState } from '../state/gameState';
import type { SectionId } from '../world/map';

export function isRoomLit(state: Readonly<GameState>, sectionId: SectionId): boolean {
  if (sectionId === 'common-room' && state.mode === 'triple') {
    return state.roommates.some((rm) => rm.location === 'common-room');
  }
  return state.lights;
}

export function lightsOn(state: GameState): boolean {
  return state.lights;
}

export function setLights(
  state: GameState,
  on: boolean,
  bus: EventBus = gameEvents
): boolean {
  // D8: Once budget reaches 0, lights cannot be turned on until the next night.
  if (on && state.nightState.lightsOnRealSecondsLeft <= 0) {
    return false;
  }

  if (state.lights === on) {
    return false;
  }

  state.lights = on;
  bus.emit('lightsChanged', {
    on: state.lights,
    realSecondsLeft: state.nightState.lightsOnRealSecondsLeft,
    forcedOff: false,
  });
  return true;
}

export function toggleLights(state: GameState, bus: EventBus = gameEvents): boolean {
  return setLights(state, !state.lights, bus);
}

/**
 * Drains the real-second lights budget only while lights are on.
 * At 0, forces lights off for the remainder of the night (D8).
 */
export function drainLightsBudget(
  state: GameState,
  deltaRealSeconds: number,
  bus: EventBus = gameEvents
): number {
  if (!Number.isFinite(deltaRealSeconds) || deltaRealSeconds < 0) {
    throw new Error(
      `deltaRealSeconds must be a non-negative finite number (got ${deltaRealSeconds}).`
    );
  }

  if (!state.lights || deltaRealSeconds === 0) {
    return state.nightState.lightsOnRealSecondsLeft;
  }

  const nextLeft = Math.max(0, state.nightState.lightsOnRealSecondsLeft - deltaRealSeconds);
  state.nightState.lightsOnRealSecondsLeft = nextLeft;

  if (nextLeft === 0 && state.lights) {
    state.lights = false;
    bus.emit('lightsChanged', {
      on: false,
      realSecondsLeft: 0,
      forcedOff: true,
    });
  }

  return state.nightState.lightsOnRealSecondsLeft;
}