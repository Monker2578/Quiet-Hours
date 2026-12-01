import { config as defaultConfig, type GameConfig } from '../core/config';
import { gameEvents, type EventBus } from '../core/events';
import type { GameState } from '../state/gameState';
import type { NightState } from '../state/nightState';

export type SanityHolder = GameState | NightState;

function getNightState(holder: SanityHolder): NightState {
  return 'nightState' in holder ? holder.nightState : holder;
}

function clampSanity(value: number, cfg: GameConfig): number {
  const { min, max } = cfg.tuning.sanity;
  return Math.max(min, Math.min(max, Math.round(value)));
}

function syncThresholdsAndEmit(
  night: NightState,
  previous: number,
  reason: string,
  bus: EventBus,
  cfg: GameConfig
): void {
  const current = night.sanity;
  const { low, zero } = cfg.tuning.sanity.thresholds;

  if (current !== previous) {
    bus.emit('sanityChanged', { previous, current, reason });
  }

  // Re-arm latches when sanity recovers back above the threshold.
  if (current >= low) {
    night.belowLowThresholdLatched = false;
  } else if (!night.belowLowThresholdLatched) {
    night.belowLowThresholdLatched = true;
    bus.emit('sanityBelow20', { sanity: current });
  }

  if (current > zero) {
    night.zeroThresholdLatched = false;
  } else if (!night.zeroThresholdLatched) {
    night.zeroThresholdLatched = true;
    bus.emit('sanityZero', { sanity: current });
  }
}

/**
 * Advances sanity drain by deltaGameMinutes using a fractional accumulator so sanity stays an integer.
 * Encounter doubling is a flat boolean multiplier (2x when encounterActive is true, never stacking).
 * Sanity reaching 0 emits sanityZero and never triggers a game-over path.
 */
export function applyDrain(
  holder: SanityHolder,
  deltaGameMinutes: number,
  encounterActive = false,
  cfg: GameConfig = defaultConfig,
  bus: EventBus = gameEvents
): number {
  if (!Number.isFinite(deltaGameMinutes) || deltaGameMinutes < 0) {
    throw new Error(`deltaGameMinutes must be a non-negative finite number (got ${deltaGameMinutes}).`);
  }

  const night = getNightState(holder);
  if (deltaGameMinutes === 0) {
    return night.sanity;
  }

  // Deliberately boolean: multiple simultaneous encounters stay flat at 2x, never 4x.
  const multiplier = encounterActive ? cfg.tuning.sanity.encounterDrainMultiplier : 1;
  const interval = cfg.tuning.sanity.baseDrainIntervalInGameMinutes;
  const drainAmount = cfg.tuning.sanity.baseDrainAmount;

  night.drainAccumulator += deltaGameMinutes * multiplier;

  let pointsDrained = 0;
  while (night.drainAccumulator >= interval) {
    night.drainAccumulator -= interval;
    pointsDrained += drainAmount;
  }

  if (pointsDrained > 0) {
    const previous = night.sanity;
    night.sanity = clampSanity(previous - pointsDrained, cfg);
    syncThresholdsAndEmit(night, previous, encounterActive ? 'encounter-drain' : 'base-drain', bus, cfg);
  }

  return night.sanity;
}

/**
 * Restores sanity clamped at sanity.max (100). Returns the actual sanity points restored.
 */
export function restoreSanity(
  holder: SanityHolder,
  amount: number,
  reason = 'restore',
  cfg: GameConfig = defaultConfig,
  bus: EventBus = gameEvents
): number {
  if (!Number.isFinite(amount) || amount < 0) {
    throw new Error(`restore amount must be a non-negative finite number (got ${amount}).`);
  }

  const night = getNightState(holder);
  const previous = night.sanity;
  const next = clampSanity(previous + amount, cfg);
  night.sanity = next;

  const actualApplied = next - previous;
  syncThresholdsAndEmit(night, previous, reason, bus, cfg);
  return actualApplied;
}

/**
 * Directly drains sanity clamped at sanity.min (0). Returns the actual sanity points lost.
 */
export function drainSanity(
  holder: SanityHolder,
  amount: number,
  reason = 'drain',
  cfg: GameConfig = defaultConfig,
  bus: EventBus = gameEvents
): number {
  if (!Number.isFinite(amount) || amount < 0) {
    throw new Error(`drain amount must be a non-negative finite number (got ${amount}).`);
  }

  const night = getNightState(holder);
  const previous = night.sanity;
  const next = clampSanity(previous - amount, cfg);
  night.sanity = next;

  const actualLost = previous - next;
  syncThresholdsAndEmit(night, previous, reason, bus, cfg);
  return actualLost;
}