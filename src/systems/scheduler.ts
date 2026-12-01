import type { ClockBoundaryEvent } from '../core/clock';
import { config as defaultConfig, type GameConfig } from '../core/config';
import type { GameLoop } from '../core/loop';
import type { BedController } from '../entities/bed';
import type { GameState } from '../state/gameState';

export interface SchedulerOptions {
  state: GameState;
  bed: BedController;
  cfg?: GameConfig;
  onBedCheck?: (inGameMinute: number, spawned: boolean) => void;
}

export interface GameScheduler {
  handleHourBoundary(event: Extract<ClockBoundaryEvent, { type: 'hour' }>): void;
  attach(loop: GameLoop): () => void;
}

export function createScheduler(options: SchedulerOptions): GameScheduler {
  const { state, bed, onBedCheck } = options;
  const cfg = options.cfg ?? defaultConfig;

  const handleHourBoundary = (event: Extract<ClockBoundaryEvent, { type: 'hour' }>): void => {
    const checkMinute = event.inGameMinutes;
    bed.refreshCooldown(state, checkMinute);

    if (cfg.tuning.entities.bed.checkTimesInGameMinutes.includes(checkMinute)) {
      const spawned = bed.spawnCheck(state, checkMinute);
      onBedCheck?.(checkMinute, spawned);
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