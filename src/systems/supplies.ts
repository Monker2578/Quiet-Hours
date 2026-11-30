import { config as defaultConfig, type GameConfig, type GameMode } from '../core/config';
import { gameEvents, type BottleSize, type EventBus } from '../core/events';
import type { GameState } from '../state/gameState';
import { restoreSanity } from './sanity';

export type SupplyRejectionReason =
  | 'none-owned'
  | 'no-water'
  | 'not-in-kitchen'
  | 'cap-reached'
  | 'too-early'
  | 'already-cooking'
  | 'not-poured'
  | 'not-ready'
  | 'already-refilling';

export type SupplyActionResult<T extends object = object> =
  | ({ ok: true } & T)
  | { ok: false; reason: SupplyRejectionReason };

function assertValidRamenCount(ramenEatenSoFar: number): void {
  if (!Number.isInteger(ramenEatenSoFar) || ramenEatenSoFar < 0) {
    throw new Error(`ramenEatenSoFar must be a non-negative integer (got ${ramenEatenSoFar}).`);
  }
}

/**
 * Milestone 0 compatibility helper: returns true while ramenEatenSoFar is strictly below the game cap.
 */
export function canEatRamen(
  ramenEatenSoFar: number,
  cfg: GameConfig = defaultConfig
): boolean {
  assertValidRamenCount(ramenEatenSoFar);
  return ramenEatenSoFar < cfg.tuning.supplies.ramen.gameCap;
}

/**
 * Milestone 0 compatibility helper: returns updated ramen count clamped to the game cap.
 */
export function ramenAfterEating(
  ramenEatenSoFar: number,
  cfg: GameConfig = defaultConfig
): number {
  assertValidRamenCount(ramenEatenSoFar);
  return Math.min(cfg.tuning.supplies.ramen.gameCap, ramenEatenSoFar + 1);
}

/**
 * Converts a 24-hour clock hour (0..23) to elapsed hours since nightStartHour (23),
 * handling the 11 p.m. (23) -> midnight (0) wrap cleanly.
 */
function hoursSinceNightStart(hour24: number, nightStartHour: number): number {
  const normalizedHour = ((Math.floor(hour24) % 24) + 24) % 24;
  return (((normalizedHour - nightStartHour) % 24) + 24) % 24;
}

/**
 * Checks whether the water filter can be used at the given 24-hour clock hour for the active mode.
 */
export function canRefill(
  mode: GameMode,
  inGameHour: number,
  cfg: GameConfig = defaultConfig
): boolean {
  const nightStartHour = cfg.tuning.time.nightStartHour;
  const gateHour = cfg.tuning.modes[mode].waterRefillStartHour;
  const currentOffset = hoursSinceNightStart(inGameHour, nightStartHour);
  const gateOffset = hoursSinceNightStart(gateHour, nightStartHour);
  return currentOffset >= gateOffset;
}

function totalAvailableWaterDrinks(state: GameState): number {
  return state.nightState.waterLevel.small + state.nightState.waterLevel.big;
}

function consumeWaterDrinks(state: GameState, drinksNeeded: number): boolean {
  if (totalAvailableWaterDrinks(state) < drinksNeeded) {
    return false;
  }

  let remaining = drinksNeeded;
  const fromSmall = Math.min(state.nightState.waterLevel.small, remaining);
  state.nightState.waterLevel.small -= fromSmall;
  remaining -= fromSmall;

  if (remaining > 0) {
    state.nightState.waterLevel.big -= remaining;
  }
  return true;
}

/**
 * Consumes one candy from inventory and restores sanity immediately.
 */
export function eatCandy(
  state: GameState,
  cfg: GameConfig = defaultConfig,
  bus: EventBus = gameEvents
): SupplyActionResult<{ sanityRestored: number }> {
  if (state.inventory.candy <= 0) {
    return { ok: false, reason: 'none-owned' };
  }

  state.inventory.candy -= 1;
  const restored = restoreSanity(
    state,
    cfg.tuning.supplies.candy.sanityRestore,
    'candy',
    cfg,
    bus
  );
  bus.emit('itemConsumed', { item: 'candy', sanityRestored: restored });
  return { ok: true, sanityRestored: restored };
}

/**
 * Drinks 1 serving of water from an owned bottle (small first, then big) and restores sanity.
 */
export function drink(
  state: GameState,
  cfg: GameConfig = defaultConfig,
  bus: EventBus = gameEvents
): SupplyActionResult<{ bottle: BottleSize; sanityRestored: number }> {
  if (state.nightState.waterLevel.small > 0) {
    state.nightState.waterLevel.small -= 1;
    const restored = restoreSanity(
      state,
      cfg.tuning.supplies.smallBottle.drinkSanityRestore,
      'water-small',
      cfg,
      bus
    );
    bus.emit('itemConsumed', { item: 'smallBottle', sanityRestored: restored });
    return { ok: true, bottle: 'small', sanityRestored: restored };
  }

  if (state.nightState.waterLevel.big > 0) {
    state.nightState.waterLevel.big -= 1;
    const restored = restoreSanity(
      state,
      cfg.tuning.supplies.bigBottle.drinkSanityRestore,
      'water-big',
      cfg,
      bus
    );
    bus.emit('itemConsumed', { item: 'bigBottle', sanityRestored: restored });
    return { ok: true, bottle: 'big', sanityRestored: restored };
  }

  return { ok: false, reason: 'no-water' };
}

/**
 * Starts a 36 in-game minute filter refill for the chosen bottle size in the kitchen.
 */
export function startRefill(
  state: GameState,
  bottle: BottleSize,
  inGameMinute: number,
  inGameHour: number,
  inKitchen = true,
  cfg: GameConfig = defaultConfig,
  bus: EventBus = gameEvents
): SupplyActionResult<{ completeAtGameMinute: number }> {
  if (!inKitchen) {
    return { ok: false, reason: 'not-in-kitchen' };
  }

  const ownedCount =
    bottle === 'small' ? state.inventory.smallBottle : state.inventory.bigBottle;
  if (ownedCount <= 0) {
    return { ok: false, reason: 'none-owned' };
  }

  if (!canRefill(state.mode, inGameHour, cfg)) {
    return { ok: false, reason: 'too-early' };
  }

  if (state.nightState.filter.activeBottle !== null) {
    return { ok: false, reason: 'already-refilling' };
  }

  const duration = cfg.tuning.supplies.refill.filterInGameMinutes;
  const completeAtGameMinute = inGameMinute + duration;
  state.nightState.filter = {
    activeBottle: bottle,
    startedAtGameMinute: inGameMinute,
    completeEmitted: false,
  };

  bus.emit('refillStarted', {
    bottle,
    startedAtGameMinute: inGameMinute,
    completeAtGameMinute,
  });

  return { ok: true, completeAtGameMinute };
}

/**
 * Pure query + lazy completion check for the water filter timer.
 * Both small and big bottles take filterInGameMinutes (36) to fill to capacity.
 */
export function isRefillComplete(
  state: GameState,
  inGameMinute: number,
  cfg: GameConfig = defaultConfig,
  bus: EventBus = gameEvents
): boolean {
  const filter = state.nightState.filter;
  if (filter.activeBottle === null || filter.startedAtGameMinute === null) {
    return false;
  }

  const elapsed = inGameMinute - filter.startedAtGameMinute;
  if (elapsed < cfg.tuning.supplies.refill.filterInGameMinutes) {
    return false;
  }

  const bottle = filter.activeBottle;
  const capacity =
    bottle === 'small'
      ? cfg.tuning.supplies.smallBottle.capacityDrinks
      : cfg.tuning.supplies.bigBottle.capacityDrinks;

  state.nightState.waterLevel[bottle] = capacity;
  state.nightState.filter = {
    activeBottle: null,
    startedAtGameMinute: null,
    completeEmitted: true,
  };

  bus.emit('refillComplete', { bottle, drinks: capacity });
  return true;
}

/**
 * Step 1 of Ramen: pours water from an owned bottle into a dry ramen bowl (empty -> poured).
 */
export function pourWater(
  state: GameState,
  cfg: GameConfig = defaultConfig,
  bus: EventBus = gameEvents
): SupplyActionResult {
  const cap = cfg.tuning.supplies.ramen.gameCap;
  if (state.ramenEaten >= cap) {
    bus.emit('ramenCapReached', { ramenEaten: state.ramenEaten, cap });
    return { ok: false, reason: 'cap-reached' };
  }

  const stage = state.nightState.microwave.stage;
  if (stage === 'cooking') {
    return { ok: false, reason: 'already-cooking' };
  }

  if (state.inventory.ramen <= 0) {
    return { ok: false, reason: 'none-owned' };
  }

  const waterCost = cfg.tuning.supplies.ramen.waterDrinksCost;
  if (!consumeWaterDrinks(state, waterCost)) {
    return { ok: false, reason: 'no-water' };
  }

  state.nightState.microwave = {
    stage: 'poured',
    startedAtGameMinute: null,
    readyEmitted: false,
  };

  return { ok: true };
}

/**
 * Step 2 of Ramen: places a poured ramen bowl into the kitchen microwave (poured -> cooking).
 */
export function startMicrowave(
  state: GameState,
  inGameMinute: number,
  inKitchen = true,
  cfg: GameConfig = defaultConfig,
  bus: EventBus = gameEvents
): SupplyActionResult<{ readyAtGameMinute: number }> {
  if (!inKitchen) {
    return { ok: false, reason: 'not-in-kitchen' };
  }

  const stage = state.nightState.microwave.stage;
  if (stage === 'cooking') {
    return { ok: false, reason: 'already-cooking' };
  }
  if (stage !== 'poured') {
    return { ok: false, reason: 'not-poured' };
  }

  const cookMinutes = cfg.tuning.supplies.ramen.microwaveInGameMinutes;
  const readyAtGameMinute = inGameMinute + cookMinutes;

  state.nightState.microwave = {
    stage: 'cooking',
    startedAtGameMinute: inGameMinute,
    readyEmitted: false,
  };

  bus.emit('microwaveStarted', {
    startedAtGameMinute: inGameMinute,
    readyAtGameMinute,
  });

  return { ok: true, readyAtGameMinute };
}

/**
 * Pure query: returns true once the microwave has cooked for at least microwaveInGameMinutes (3).
 */
export function isReady(
  state: GameState,
  inGameMinute: number,
  cfg: GameConfig = defaultConfig,
  bus: EventBus = gameEvents
): boolean {
  const mw = state.nightState.microwave;
  if (mw.stage === 'ready') {
    return true;
  }
  if (mw.stage !== 'cooking' || mw.startedAtGameMinute === null) {
    return false;
  }

  if (inGameMinute - mw.startedAtGameMinute >= cfg.tuning.supplies.ramen.microwaveInGameMinutes) {
    mw.stage = 'ready';
    if (!mw.readyEmitted) {
      mw.readyEmitted = true;
      bus.emit('microwaveReady', { inGameMinute });
    }
    return true;
  }

  return false;
}

/**
 * Step 3 of Ramen: eats a ready ramen bowl in the kitchen, restoring 60 sanity and incrementing ramenEaten.
 * Enforces the whole-game 5-bowl cap across all nights.
 */
export function eatRamen(
  state: GameState,
  inGameMinute: number,
  inKitchen = true,
  cfg: GameConfig = defaultConfig,
  bus: EventBus = gameEvents
): SupplyActionResult<{ sanityRestored: number; ramenEaten: number }> {
  const cap = cfg.tuning.supplies.ramen.gameCap;
  if (state.ramenEaten >= cap) {
    bus.emit('ramenCapReached', { ramenEaten: state.ramenEaten, cap });
    return { ok: false, reason: 'cap-reached' };
  }

  if (!inKitchen) {
    return { ok: false, reason: 'not-in-kitchen' };
  }

  if (!isReady(state, inGameMinute, cfg, bus)) {
    return { ok: false, reason: 'not-ready' };
  }

  if (state.inventory.ramen <= 0) {
    return { ok: false, reason: 'none-owned' };
  }

  state.inventory.ramen -= 1;
  state.ramenEaten += 1;
  state.nightState.microwave = {
    stage: 'eaten',
    startedAtGameMinute: null,
    readyEmitted: true,
  };

  const restored = restoreSanity(
    state,
    cfg.tuning.supplies.ramen.sanityRestore,
    'ramen',
    cfg,
    bus
  );
  bus.emit('itemConsumed', { item: 'ramen', sanityRestored: restored });

  if (state.ramenEaten >= cap) {
    bus.emit('ramenCapReached', { ramenEaten: state.ramenEaten, cap });
  }

  return { ok: true, sanityRestored: restored, ramenEaten: state.ramenEaten };
}