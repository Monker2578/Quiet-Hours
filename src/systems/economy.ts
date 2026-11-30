import { config as defaultConfig, type GameConfig } from '../core/config';
import { gameEvents, type EventBus, type ShopItemId } from '../core/events';
import type { GameState } from '../state/gameState';

export type PurchaseRejectionReason =
  | 'invalid-quantity'
  | 'insufficient-credits'
  | 'cap-reached';

export type PurchaseResult =
  | { ok: true; item: ShopItemId; qty: number; cost: number; creditsLeft: number }
  | { ok: false; item: ShopItemId; reason: PurchaseRejectionReason };

export interface NightPayout {
  floor: number;
  performance: number;
  total: number;
}

/**
 * Computes nightly payout: payFloor (100) + clamp(grade, 0, payCapFromPerformance (100)).
 * Never recomputes essay grades.
 */
export function computeNightPayout(
  grade: number,
  cfg: GameConfig = defaultConfig
): NightPayout {
  const safeGrade = Number.isFinite(grade) ? grade : 0;
  const floor = cfg.tuning.economy.payFloor;
  const cap = cfg.tuning.economy.payCapFromPerformance;
  const performance = Math.max(0, Math.min(cap, Math.round(safeGrade)));
  return {
    floor,
    performance,
    total: floor + performance,
  };
}

/**
 * Awards nightly credits to state and emits creditsChanged and nightPaid.
 */
export function awardNightPay(
  state: GameState,
  grade: number,
  cfg: GameConfig = defaultConfig,
  bus: EventBus = gameEvents
): NightPayout {
  const payout = computeNightPayout(grade, cfg);
  const previous = state.credits;
  state.credits = Math.max(0, previous + payout.total);

  bus.emit('creditsChanged', {
    previous,
    current: state.credits,
    reason: `night-${state.night}-payout`,
  });

  bus.emit('nightPaid', {
    night: state.night,
    grade: payout.performance,
    floor: payout.floor,
    performance: payout.performance,
    total: payout.total,
  });

  return payout;
}

/**
 * Subscribes to essayFinished on the given EventBus and pays out floor + grade once per event.
 * Returns an unsubscribe function.
 */
export function registerEconomyListeners(
  state: GameState,
  cfg: GameConfig = defaultConfig,
  bus: EventBus = gameEvents
): () => void {
  return bus.on('essayFinished', (payload) => {
    awardNightPay(state, payload.grade, cfg, bus);
  });
}

export function getItemPrice(item: ShopItemId, cfg: GameConfig = defaultConfig): number {
  return cfg.tuning.prices[item];
}

export function canAfford(
  state: GameState,
  item: ShopItemId,
  qty = 1,
  cfg: GameConfig = defaultConfig
): boolean {
  if (!Number.isInteger(qty) || qty <= 0) {
    return false;
  }
  const totalCost = getItemPrice(item, cfg) * qty;
  return state.credits >= totalCost;
}

/**
 * Atomically purchases `qty` units of `item`.
 * If credits are insufficient or the ramen whole-game cap would be exceeded, applies nothing.
 */
export function purchase(
  state: GameState,
  item: ShopItemId,
  qty = 1,
  cfg: GameConfig = defaultConfig,
  bus: EventBus = gameEvents
): PurchaseResult {
  if (!Number.isInteger(qty) || qty <= 0) {
    bus.emit('purchaseRejected', { item, reason: 'invalid-quantity' });
    return { ok: false, item, reason: 'invalid-quantity' };
  }

  // TODO(refine): Spec limits eating to 5 ramen bowls per game; block purchasing beyond eaten + owned >= cap so credits cannot be wasted.
  if (item === 'ramen') {
    const cap = cfg.tuning.supplies.ramen.gameCap;
    if (state.ramenEaten + state.inventory.ramen + qty > cap) {
      bus.emit('purchaseRejected', { item, reason: 'cap-reached' });
      return { ok: false, item, reason: 'cap-reached' };
    }
  }

  const totalCost = getItemPrice(item, cfg) * qty;
  if (state.credits < totalCost) {
    bus.emit('purchaseRejected', { item, reason: 'insufficient-credits' });
    return { ok: false, item, reason: 'insufficient-credits' };
  }

  const previous = state.credits;
  state.credits = previous - totalCost;
  state.inventory[item] += qty;

  bus.emit('creditsChanged', {
    previous,
    current: state.credits,
    reason: `purchase-${item}`,
  });

  bus.emit('purchaseMade', {
    item,
    qty,
    cost: totalCost,
    creditsLeft: state.credits,
  });

  return {
    ok: true,
    item,
    qty,
    cost: totalCost,
    creditsLeft: state.credits,
  };
}