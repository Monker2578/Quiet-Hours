import { config as defaultConfig, type GameConfig, type GameMode } from '../core/config';
import { createNightState, type NightState } from './nightState';

export type NightNumber = 1 | 2 | 3 | 4 | 5;

export interface PlayerInventory {
  ramen: number;
  candy: number;
  smallBottle: number;
  bigBottle: number;
}

export interface GameState {
  mode: GameMode;
  night: NightNumber;
  credits: number;
  ramenEaten: number;
  inventory: PlayerInventory;
  screamsLeft: number;
  raRefusals: number;
  nightState: NightState;
}

export function createGameState(
  mode: GameMode = 'single',
  cfg: GameConfig = defaultConfig
): GameState {
  return {
    mode,
    night: 1,
    credits: cfg.tuning.economy.startingCredits,
    ramenEaten: 0,
    inventory: {
      ramen: 0,
      candy: 0,
      smallBottle: 0,
      bigBottle: 0,
    },
    screamsLeft: cfg.tuning.screams.totalBudget,
    raRefusals: 0,
    nightState: createNightState(cfg),
  };
}

/**
 * Transitions to the specified night and resets per-night values.
 * This is the sole place sanity resets to sleepResetValue (100).
 * Persistent values (credits, ramenEaten, inventory, screamsLeft, raRefusals) are preserved.
 */
export function startNight(
  state: GameState,
  night: NightNumber,
  cfg: GameConfig = defaultConfig
): GameState {
  state.night = night;
  state.nightState = createNightState(cfg);
  return state;
}