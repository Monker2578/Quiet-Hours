import { config as defaultConfig, type GameConfig } from '../core/config';
import type { BottleSize } from '../core/events';

export type RamenStage = 'empty' | 'poured' | 'cooking' | 'ready' | 'eaten';

export interface RamenTimerState {
  stage: RamenStage;
  startedAtGameMinute: number | null;
  readyEmitted: boolean;
}

export interface FilterTimerState {
  activeBottle: BottleSize | null;
  startedAtGameMinute: number | null;
  completeEmitted: boolean;
}

export interface NightState {
  sanity: number;
  drainAccumulator: number;
  belowLowThresholdLatched: boolean;
  zeroThresholdLatched: boolean;
  lightsOnRealSecondsLeft: number;
  // TODO(refine): Design spec does not specify whether leftover bottle water survives between nights; stored per-night so bottles empty when a night ends.
  waterLevel: {
    small: number;
    big: number;
  };
  microwave: RamenTimerState;
  filter: FilterTimerState;
}

export function createNightState(cfg: GameConfig = defaultConfig): NightState {
  const initialSanity = cfg.tuning.sanity.sleepResetValue;
  return {
    sanity: initialSanity,
    drainAccumulator: 0,
    belowLowThresholdLatched: initialSanity < cfg.tuning.sanity.thresholds.low,
    zeroThresholdLatched: initialSanity <= cfg.tuning.sanity.thresholds.zero,
    lightsOnRealSecondsLeft: cfg.tuning.lights.budgetRealSecondsPerNight,
    waterLevel: {
      small: 0,
      big: 0,
    },
    microwave: {
      stage: 'empty',
      startedAtGameMinute: null,
      readyEmitted: false,
    },
    filter: {
      activeBottle: null,
      startedAtGameMinute: null,
      completeEmitted: false,
    },
  };
}