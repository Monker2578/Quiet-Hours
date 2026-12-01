import { config as defaultConfig, type GameConfig, type GameMode } from '../core/config';
import { gameEvents, type EventBus } from '../core/events';
import {
  createGameState,
  startNight,
  type GameState,
  type NightNumber,
  type NightResult,
  type PlayerInventory,
} from './gameState';

export const CHECKPOINT_STORAGE_KEY = 'quiet-hours.checkpoint.v1';
export const CHECKPOINT_VERSION = 1;

export interface CheckpointStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface NightCheckpoint {
  version: number;
  night: NightNumber;
  mode: GameMode;
  credits: number;
  inventory: PlayerInventory;
  screamsLeft: number;
  ramenEaten: number;
  raRefusals: number;
  nightResults: NightResult[];
  seed: number;
  savedAtIso: string;
}

function resolveDefaultStorage(): CheckpointStorage | null {
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function isValidNightNumber(value: unknown): value is NightNumber {
  return value === 1 || value === 2 || value === 3 || value === 4 || value === 5;
}

function isValidMode(value: unknown): value is GameMode {
  return value === 'single' || value === 'double' || value === 'triple';
}

function isValidInventory(value: unknown): value is PlayerInventory {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const inv = value as Record<string, unknown>;
  return (
    typeof inv.ramen === 'number' &&
    typeof inv.candy === 'number' &&
    typeof inv.smallBottle === 'number' &&
    typeof inv.bigBottle === 'number'
  );
}

function isValidNightResult(value: unknown): value is NightResult {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const item = value as Record<string, unknown>;
  return (
    isValidNightNumber(item.night) &&
    typeof item.grade === 'number' &&
    typeof item.mistakes === 'number' &&
    typeof item.wordsTyped === 'number' &&
    typeof item.payout === 'number'
  );
}

export function createCheckpointSnapshot(
  state: Readonly<GameState>,
  seed: number
): NightCheckpoint {
  return {
    version: CHECKPOINT_VERSION,
    night: state.night,
    mode: state.mode,
    credits: state.credits,
    inventory: { ...state.inventory },
    screamsLeft: state.screamsLeft,
    ramenEaten: state.ramenEaten,
    raRefusals: state.raRefusals,
    nightResults: state.nightResults.map((entry) => ({ ...entry })),
    seed,
    savedAtIso: new Date().toISOString(),
  };
}

export function saveCheckpoint(
  state: Readonly<GameState>,
  seed: number,
  storage: CheckpointStorage | null = resolveDefaultStorage(),
  bus: EventBus = gameEvents
): NightCheckpoint | null {
  const snapshot = createCheckpointSnapshot(state, seed);
  if (!storage) {
    return null;
  }
  try {
    storage.setItem(CHECKPOINT_STORAGE_KEY, JSON.stringify(snapshot));
    bus.emit('checkpointSaved', { night: snapshot.night, mode: snapshot.mode });
    return snapshot;
  } catch {
    return null;
  }
}

export function loadCheckpoint(
  storage: CheckpointStorage | null = resolveDefaultStorage()
): NightCheckpoint | null {
  if (!storage) {
    return null;
  }
  try {
    const raw = storage.getItem(CHECKPOINT_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      parsed.version !== CHECKPOINT_VERSION ||
      !isValidNightNumber(parsed.night) ||
      !isValidMode(parsed.mode) ||
      typeof parsed.credits !== 'number' ||
      !isValidInventory(parsed.inventory) ||
      typeof parsed.screamsLeft !== 'number' ||
      typeof parsed.ramenEaten !== 'number' ||
      typeof parsed.raRefusals !== 'number' ||
      !Array.isArray(parsed.nightResults) ||
      !parsed.nightResults.every(isValidNightResult) ||
      typeof parsed.seed !== 'number' ||
      typeof parsed.savedAtIso !== 'string'
    ) {
      return null;
    }
    return parsed as unknown as NightCheckpoint;
  } catch {
    return null;
  }
}

export function restoreFromCheckpoint(
  checkpoint: NightCheckpoint,
  cfg: GameConfig = defaultConfig,
  bus: EventBus = gameEvents
): GameState {
  const state = createGameState(checkpoint.mode, cfg);
  state.credits = checkpoint.credits;
  state.inventory = { ...checkpoint.inventory };
  state.screamsLeft = checkpoint.screamsLeft;
  state.ramenEaten = checkpoint.ramenEaten;
  state.raRefusals = checkpoint.raRefusals;
  state.nightResults = checkpoint.nightResults.map((entry) => ({ ...entry }));
  startNight(state, checkpoint.night, cfg);
  if (!cfg.tuning.progression.resetSanityOnCheckpointResume) {
    state.nightState.sanity = cfg.tuning.sanity.sleepResetValue;
  }
  bus.emit('checkpointRestored', { night: checkpoint.night, mode: checkpoint.mode });
  return state;
}

export function clearCheckpoint(
  storage: CheckpointStorage | null = resolveDefaultStorage(),
  bus: EventBus = gameEvents
): void {
  if (storage) {
    try {
      storage.removeItem(CHECKPOINT_STORAGE_KEY);
    } catch {
      // Ignore storage removal errors in restricted environments.
    }
  }
  bus.emit('saveCleared', {});
}
