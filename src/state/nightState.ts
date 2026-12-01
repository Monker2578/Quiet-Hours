import { config as defaultConfig, type GameConfig } from '../core/config';
import type { BottleSize, EntityId, FootstepSource } from '../core/events';
import type { SectionId } from '../world/map';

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

export type BedLifecycleState = 'idle' | 'active' | 'resolved';

export interface BedState {
  state: BedLifecycleState;
  cooldownUntilInGameMinute: number | null;
}

export interface EncounterState {
  activeEntity: EntityId | null;
}

export type ReaperLifecycleState = 'idle' | 'active' | 'alarm' | 'resolved';

export interface ReaperState {
  state: ReaperLifecycleState;
  section: SectionId | null;
  alarmRemainingRealSeconds: number;
  cooldownUntilInGameMinute: number | null;
}

export interface RaVisitState {
  activeVisit: boolean;
  isReal: boolean;
  remainingResponseRealSeconds: number;
  resolvedThisHour: boolean;
}

export type KnockerLifecycleState = 'idle' | 'knocking' | 'unraveling' | 'active' | 'resolved';

export interface KnockerState {
  state: KnockerLifecycleState;
  windowSection: 'dorm' | 'common-room' | null;
  remainingPhaseSeconds: number;
  cooldownUntilInGameMinute: number | null;
}

export type StalkerLifecycleState = 'idle' | 'hidden' | 'visible' | 'resolved';

export interface StalkerState {
  state: StalkerLifecycleState;
  section: SectionId | null;
  hitsLanded: number;
  remainingWindowSeconds: number;
  cooldownUntilInGameMinute: number | null;
}

export interface FootstepCue {
  source: FootstepSource;
  section: SectionId;
  remainingRealSeconds: number;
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
  bed: BedState;
  encounter: EncounterState;
  reaper: ReaperState;
  knocker: KnockerState;
  stalker: StalkerState;
  ra: RaVisitState;
  footsteps: FootstepCue[];
  roommateWakeRemainingGameMinutes: number;
  hallucinating: boolean;
  ventilationProgressRealSeconds: number;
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
    bed: {
      state: 'idle',
      cooldownUntilInGameMinute: null,
    },
    encounter: {
      activeEntity: null,
    },
    reaper: {
      state: 'idle',
      section: null,
      alarmRemainingRealSeconds: 0,
      cooldownUntilInGameMinute: null,
    },
    knocker: {
      state: 'idle',
      windowSection: null,
      remainingPhaseSeconds: 0,
      cooldownUntilInGameMinute: null,
    },
    stalker: {
      state: 'idle',
      section: null,
      hitsLanded: 0,
      remainingWindowSeconds: 0,
      cooldownUntilInGameMinute: null,
    },
    ra: {
      activeVisit: false,
      isReal: true,
      remainingResponseRealSeconds: 0,
      resolvedThisHour: false,
    },
    footsteps: [],
    roommateWakeRemainingGameMinutes: 0,
    hallucinating: false,
    ventilationProgressRealSeconds: 0,
  };
}