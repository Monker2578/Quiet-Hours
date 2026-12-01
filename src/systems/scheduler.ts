import type { ClockBoundaryEvent } from '../core/clock';
import { config as defaultConfig, type GameConfig } from '../core/config';
import type { GameLoop } from '../core/loop';
import type { BedController } from '../entities/bed';
import type { KnockerController } from '../entities/knocker';
import type { ReaperController } from '../entities/reaper';
import type { StalkerController } from '../entities/stalker';
import type { GameState } from '../state/gameState';
import type { RaController } from '../entities/ra';

export interface SchedulerOptions {
  state: GameState;
  bed: BedController;
  reaper?: ReaperController;
  knocker?: KnockerController;
  stalker?: StalkerController;
  ra?: RaController;
  cfg?: GameConfig;
  onBedCheck?: (inGameMinute: number, spawned: boolean) => void;
  onReaperCheck?: (inGameMinute: number, spawned: boolean) => void;
  onKnockerCheck?: (inGameMinute: number, spawned: boolean) => void;
  onStalkerCheck?: (inGameMinute: number, spawned: boolean) => void;
  onRaCheck?: (inGameMinute: number, visited: boolean) => void;
}

export interface GameScheduler {
  handleHourBoundary(event: Extract<ClockBoundaryEvent, { type: 'hour' }>): void;
  attach(loop: GameLoop): () => void;
}

export function createScheduler(options: SchedulerOptions): GameScheduler {
  const {
    state,
    bed,
    reaper,
    knocker,
    stalker,
    ra,
    onBedCheck,
    onReaperCheck,
    onKnockerCheck,
    onStalkerCheck,
    onRaCheck,
  } = options;
  const cfg = options.cfg ?? defaultConfig;

  const handleHourBoundary = (event: Extract<ClockBoundaryEvent, { type: 'hour' }>): void => {
    const checkMinute = event.inGameMinutes;
    bed.refreshCooldown(state, checkMinute);

    if (
      state.night >= cfg.tuning.entities.bed.startNight &&
      cfg.tuning.entities.bed.checkTimesInGameMinutes.includes(checkMinute)
    ) {
      const spawned = bed.spawnCheck(state, checkMinute);
      onBedCheck?.(checkMinute, spawned);
    }

    if (reaper && state.night >= cfg.tuning.entities.reaper.startNight) {
      const reaperSpawned = reaper.spawnCheck(state, checkMinute);
      onReaperCheck?.(checkMinute, reaperSpawned);
    }

    if (knocker && state.night >= cfg.tuning.entities.knocker.startNight) {
      const knockerSpawned = knocker.spawnCheck(state, checkMinute);
      onKnockerCheck?.(checkMinute, knockerSpawned);
    }

    if (stalker && state.night >= cfg.tuning.entities.stalker.startNight) {
      const stalkerSpawned = stalker.spawnCheck(state, checkMinute);
      onStalkerCheck?.(checkMinute, stalkerSpawned);
    }

    if (ra && state.night >= cfg.tuning.ra.startNight) {
      const raVisited = ra.hourlyCheck(checkMinute);
      onRaCheck?.(checkMinute, raVisited);
    }
  };

  return {
    handleHourBoundary,

    attach(loop: GameLoop): () => void {
      return loop.onHour((event) => {
        handleHourBoundary(event);
      });
    },
  };
}