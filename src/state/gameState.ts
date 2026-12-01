import { config as defaultConfig, type GameConfig, type GameMode } from '../core/config';
import type { SuiteDoorState, WindowState } from '../core/events';
import type { SectionId } from '../world/map';
import {
  createNightState,
  type BedLifecycleState,
  type BedState,
  type EncounterState,
  type NightState,
} from './nightState';

export type { BedLifecycleState, BedState, EncounterState };
export type NightNumber = 1 | 2 | 3 | 4 | 5;
export type RunPhase = 'title' | 'playing' | 'intermission' | 'hospital' | 'finished';

export interface NightResult {
  night: NightNumber;
  grade: number;
  mistakes: number;
  wordsTyped: number;
  payout: number;
}

export interface PlayerInventory {
  ramen: number;
  candy: number;
  smallBottle: number;
  bigBottle: number;
}

export interface PlayerTransitionState {
  from: SectionId;
  to: SectionId;
  remainingRealSeconds: number;
  totalRealSeconds: number;
}

export interface PlayerState {
  location: SectionId;
  crouching: boolean;
  running: boolean;
  transition: PlayerTransitionState | null;
}

export type RoommateRole = 'roamer' | 'sleeper';
export type RoommateActivityState = 'awake' | 'asleep';

export interface RoommateState {
  id: string;
  label: string;
  role: RoommateRole;
  location: SectionId;
  state: RoommateActivityState;
  pendingExitTo: SectionId | null;
  exitCueRemainingRealSeconds: number;
}

export interface WindowsState {
  dorm: WindowState;
  commonRoom: WindowState;
}

export interface GameState {
  mode: GameMode;
  night: NightNumber;
  phase: RunPhase;
  credits: number;
  ramenEaten: number;
  inventory: PlayerInventory;
  screamsLeft: number;
  raRefusals: number;
  nightResults: NightResult[];
  player: PlayerState;
  roommates: RoommateState[];
  suiteDoor: SuiteDoorState;
  windows: WindowsState;
  lights: boolean;
  nightState: NightState;
}

function createInitialRoommates(mode: GameMode): RoommateState[] {
  if (mode === 'single') {
    return [];
  }

  const roamer: RoommateState = {
    id: 'roommate-1',
    label: 'Suitemate',
    role: 'roamer',
    location: 'suite',
    state: 'awake',
    pendingExitTo: null,
    exitCueRemainingRealSeconds: 0,
  };

  if (mode === 'double') {
    return [roamer];
  }

  const sleeper: RoommateState = {
    id: 'roommate-2',
    label: 'Common Roommate',
    role: 'sleeper',
    location: 'common-room',
    state: 'awake',
    pendingExitTo: null,
    exitCueRemainingRealSeconds: 0,
  };

  return [roamer, sleeper];
}

function createInitialPlayer(cfg: GameConfig): PlayerState {
  return {
    location: cfg.tuning.player.startSection as SectionId,
    crouching: false,
    running: false,
    transition: null,
  };
}

function createInitialWindows(cfg: GameConfig): WindowsState {
  return {
    dorm: cfg.tuning.windows.defaultDormWindowState,
    commonRoom: cfg.tuning.windows.defaultCommonRoomWindowState,
  };
}

export function createGameState(
  mode: GameMode = 'single',
  cfg: GameConfig = defaultConfig
): GameState {
  return {
    mode,
    night: 1,
    phase: 'playing',
    credits: cfg.tuning.economy.startingCredits,
    ramenEaten: 0,
    inventory: {
      ramen: 0,
      candy: 0,
      smallBottle: 0,
      bigBottle: 0,
    },
    screamsLeft: cfg.tuning.modes[mode].screamsAllowed ? cfg.tuning.screams.totalBudget : 0,
    raRefusals: 0,
    nightResults: [],
    player: createInitialPlayer(cfg),
    roommates: createInitialRoommates(mode),
    suiteDoor: cfg.tuning.doors.defaultSuiteDoorState,
    windows: createInitialWindows(cfg),
    lights: false,
    nightState: createNightState(cfg),
  };
}

/**
 * Transitions to the specified night and resets per-night values.
 * Sole place where sanity, lightsOnRealSecondsLeft, bed state/cooldown, and active encounter reset.
 * Persistent values (credits, ramenEaten, inventory, screamsLeft, raRefusals) are preserved.
 */
export function startNight(
  state: GameState,
  night: NightNumber,
  cfg: GameConfig = defaultConfig
): GameState {
  state.night = night;
  state.phase = 'playing';
  state.player = createInitialPlayer(cfg);
  state.roommates = createInitialRoommates(state.mode);
  state.suiteDoor = cfg.tuning.doors.defaultSuiteDoorState;
  state.windows = createInitialWindows(cfg);
  state.lights = false;
  state.nightState = createNightState(cfg);
  return state;
}

export function recordNightResult(state: GameState, result: NightResult): void {
  const existingIndex = state.nightResults.findIndex((entry) => entry.night === result.night);
  if (existingIndex >= 0) {
    state.nightResults[existingIndex] = { ...result };
  } else {
    state.nightResults.push({ ...result });
    state.nightResults.sort((a, b) => a.night - b.night);
  }
}

export function computeOverallGrade(results: readonly NightResult[]): number {
  if (results.length === 0) {
    return 0;
  }
  const sum = results.reduce((acc, item) => acc + item.grade, 0);
  return Math.round((sum / results.length) * 10) / 10;
}

export function resolveLetterGrade(
  grade: number,
  cfg: GameConfig = defaultConfig
): 'A' | 'B' | 'C' | 'D' | 'F' {
  const thresholds = cfg.tuning.progression.gradeThresholds;
  if (grade >= thresholds.A) return 'A';
  if (grade >= thresholds.B) return 'B';
  if (grade >= thresholds.C) return 'C';
  if (grade >= thresholds.D) return 'D';
  return 'F';
}