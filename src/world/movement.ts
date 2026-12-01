import { config as defaultConfig, type GameConfig } from '../core/config';
import { gameEvents, type EventBus } from '../core/events';
import type { GameState } from '../state/gameState';
import { buildSectionGraph, type SectionGraph, type SectionId } from './map';

export type MoveRejectionReason =
  | 'unknown-section'
  | 'restricted-section'
  | 'already-there'
  | 'not-adjacent'
  | 'in-transit'
  | 'door-closed';

export type MoveResult =
  | { ok: true; from: SectionId; to: SectionId; durationRealSeconds: number }
  | { ok: false; reason: MoveRejectionReason };

export function getSpeedMultiplier(state: GameState, cfg: GameConfig = defaultConfig): number {
  if (state.player.crouching) {
    return cfg.tuning.player.crouchSpeedMultiplier;
  }
  if (state.player.running) {
    return cfg.tuning.player.runSpeedMultiplier;
  }
  return cfg.tuning.player.walkSpeedMultiplier;
}

export function getStepDurationRealSeconds(
  state: GameState,
  cfg: GameConfig = defaultConfig
): number {
  const multiplier = getSpeedMultiplier(state, cfg);
  return cfg.tuning.player.baseStepRealSeconds / multiplier;
}

export function setCrouching(state: GameState, crouching: boolean): void {
  state.player.crouching = crouching;
  if (crouching) {
    state.player.running = false;
  }
}

export function toggleCrouching(state: GameState): boolean {
  setCrouching(state, !state.player.crouching);
  return state.player.crouching;
}

export function setRunning(state: GameState, running: boolean): void {
  if (running && state.player.crouching) {
    // Crouching takes precedence over sprinting
    state.player.running = false;
    return;
  }
  state.player.running = running;
}

/**
 * Initiates a step into an adjacent player-accessible section (D2).
 * Does not block on a closed suite door in Milestone 4.
 */
export function moveTo(
  state: GameState,
  target: SectionId,
  graph: SectionGraph = buildSectionGraph(defaultConfig),
  cfg: GameConfig = defaultConfig
): MoveResult {
  if (state.player.transition !== null) {
    return { ok: false, reason: 'in-transit' };
  }

  if (!graph.hasSection(target)) {
    return { ok: false, reason: 'unknown-section' };
  }

  const targetNode = graph.getSection(target);
  if (!targetNode.playerAccessible) {
    return { ok: false, reason: 'restricted-section' };
  }

  const from = state.player.location;
  if (from === target) {
    return { ok: false, reason: 'already-there' };
  }

  if (!graph.isAdjacent(from, target)) {
    return { ok: false, reason: 'not-adjacent' };
  }

  const crossesDormDoor =
    (from === 'dorm' && target === 'north-hallway') ||
    (from === 'north-hallway' && target === 'dorm');
  if (crossesDormDoor && state.suiteDoor === 'closed') {
    return { ok: false, reason: 'door-closed' };
  }

  const durationRealSeconds = getStepDurationRealSeconds(state, cfg);
  state.player.transition = {
    from,
    to: target,
    remainingRealSeconds: durationRealSeconds,
    totalRealSeconds: durationRealSeconds,
  };

  return {
    ok: true,
    from,
    to: target,
    durationRealSeconds,
  };
}

/**
 * Advances active player movement transition in real seconds and emits playerMoved on arrival.
 */
export function updateMovement(
  state: GameState,
  deltaRealSeconds: number,
  bus: EventBus = gameEvents
): boolean {
  if (!Number.isFinite(deltaRealSeconds) || deltaRealSeconds < 0) {
    throw new Error(
      `deltaRealSeconds must be a non-negative finite number (got ${deltaRealSeconds}).`
    );
  }

  const transition = state.player.transition;
  if (!transition) {
    return false;
  }

  transition.remainingRealSeconds -= deltaRealSeconds;
  if (transition.remainingRealSeconds <= 0) {
    const { from, to } = transition;
    state.player.location = to;
    state.player.transition = null;
    bus.emit('playerMoved', { from, to });
    return true;
  }

  return false;
}