import { config as defaultConfig, type GameConfig } from '../core/config';
import {
  gameEvents as defaultEvents,
  type EventBus,
} from '../core/events';
import { createRng, type Rng } from '../core/rng';
import type { GameState } from '../state/gameState';
import type { FootstepsController } from '../systems/footsteps';

export interface RaControllerOptions {
  state: GameState;
  footsteps?: FootstepsController;
  cfg?: GameConfig;
  events?: EventBus;
  rng?: Rng;
}

export interface RaController {
  hourlyCheck(inGameMinute: number): boolean;
  acceptVisit(inGameMinute: number): boolean;
  refuseVisit(inGameMinute: number): boolean;
  tick(deltaRealSeconds: number, inGameMinute: number): void;
}

export function createRaController(options: RaControllerOptions): RaController {
  const { state, footsteps } = options;
  const cfg = options.cfg ?? defaultConfig;
  const events = options.events ?? defaultEvents;
  const rng = options.rng ?? createRng(1);

  function hourlyCheck(inGameMinute: number): boolean {
    state.nightState.ra.resolvedThisHour = false;

    if (state.nightState.ra.activeVisit) {
      return false;
    }

    const roll = rng() * 100;
    if (roll >= cfg.tuning.ra.visitChancePercentPerHour) {
      return false;
    }

    const isReal = rng() * 100 >= cfg.tuning.ra.disguiseChancePercent;
    state.nightState.ra.activeVisit = true;
    state.nightState.ra.isReal = isReal;
    state.nightState.ra.remainingResponseRealSeconds = cfg.tuning.ra.responseWindowRealSeconds;

    events.emit('raVisitStarted', {
      isReal,
      inGameMinute,
      responseWindowRealSeconds: cfg.tuning.ra.responseWindowRealSeconds,
    });

    footsteps?.emitFootstep('ra', 'north-hallway', inGameMinute);
    return true;
  }

  function acceptVisit(inGameMinute: number): boolean {
    if (!state.nightState.ra.activeVisit) {
      return false;
    }

    const { isReal } = state.nightState.ra;
    state.nightState.ra.activeVisit = false;
    state.nightState.ra.resolvedThisHour = true;
    state.nightState.ra.remainingResponseRealSeconds = 0;

    events.emit('raVisitResolved', {
      isReal,
      action: 'accepted',
      refusals: state.raRefusals,
      inGameMinute,
    });

    if (!isReal) {
      events.emit('gameOver', {
        cause: 'ra',
        night: state.night,
        inGameMinute,
      });
    }

    return true;
  }

  function resolveRefusalOrIgnore(
    action: 'refused' | 'ignored',
    inGameMinute: number
  ): boolean {
    if (!state.nightState.ra.activeVisit) {
      return false;
    }

    const { isReal } = state.nightState.ra;
    state.nightState.ra.activeVisit = false;
    state.nightState.ra.resolvedThisHour = true;
    state.nightState.ra.remainingResponseRealSeconds = 0;

    if (isReal) {
      state.raRefusals += 1;
    }

    events.emit('raVisitResolved', {
      isReal,
      action,
      refusals: state.raRefusals,
      inGameMinute,
    });

    if (isReal && state.raRefusals >= cfg.tuning.ra.refusalCap) {
      events.emit('gameOver', {
        cause: 'ra',
        night: state.night,
        inGameMinute,
      });
    }

    return true;
  }

  function refuseVisit(inGameMinute: number): boolean {
    return resolveRefusalOrIgnore('refused', inGameMinute);
  }

  function tick(deltaRealSeconds: number, inGameMinute: number): void {
    if (!state.nightState.ra.activeVisit || deltaRealSeconds <= 0) {
      return;
    }

    state.nightState.ra.remainingResponseRealSeconds = Math.max(
      0,
      state.nightState.ra.remainingResponseRealSeconds - deltaRealSeconds
    );

    if (state.nightState.ra.remainingResponseRealSeconds <= 0) {
      resolveRefusalOrIgnore('ignored', inGameMinute);
    }
  }

  return {
    hourlyCheck,
    acceptVisit,
    refuseVisit,
    tick,
  };
}
