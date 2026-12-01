import { config as defaultConfig, type GameConfig } from '../core/config';
import { gameEvents as defaultEvents, type EventBus } from '../core/events';
import { createRng, type Rng } from '../core/rng';
import type { EncounterManager } from '../encounters/encounterManager';
import type { GameState } from '../state/gameState';
import type { SectionId } from '../world/map';
import type { EntityLifecycle } from './entity';

export interface StalkerControllerOptions {
  encounterManager: EncounterManager;
  cfg?: GameConfig;
  events?: EventBus;
  rng?: Rng;
}

export interface StalkerController extends EntityLifecycle {
  spawnCheck(state: GameState, inGameMinute: number): boolean;
  tick(state: GameState, deltaRealSeconds: number, inGameMinute: number): void;
  wardHit(state: GameState, inGameMinute: number): boolean;
  refreshCooldown(state: GameState, inGameMinute: number): void;
}

export function createStalkerController(options: StalkerControllerOptions): StalkerController {
  const cfg = options.cfg ?? defaultConfig;
  const events = options.events ?? defaultEvents;
  const rng = options.rng ?? createRng(1);
  const { encounterManager } = options;

  const section: SectionId = 'kitchen';

  function spawnChance(state: GameState, overrideCfg: GameConfig = cfg): number {
    if (state.night < overrideCfg.tuning.entities.stalker.startNight) {
      return 0;
    }
    return Math.min(100, Math.max(0, overrideCfg.tuning.entities.stalker.spawnChanceBasePercent));
  }

  function canSpawn(
    state: GameState,
    inGameMinute: number,
    overrideCfg: GameConfig = cfg
  ): boolean {
    if (state.night < overrideCfg.tuning.entities.stalker.startNight) {
      return false;
    }
    if (state.nightState.stalker.state !== 'idle') {
      return false;
    }
    if (
      state.nightState.stalker.cooldownUntilInGameMinute !== null &&
      inGameMinute < state.nightState.stalker.cooldownUntilInGameMinute
    ) {
      return false;
    }
    if (state.nightState.encounter.activeEntity !== null) {
      return false;
    }
    return true;
  }

  function onEncounter(
    state: GameState,
    eventBus: EventBus,
    inGameMinute: number,
    overrideCfg: GameConfig = cfg
  ): void {
    encounterManager.startEncounter('stalker', inGameMinute);
    state.nightState.stalker.state = 'visible';
    state.nightState.stalker.remainingWindowSeconds =
      overrideCfg.tuning.entities.quickTimeWindowRealSeconds;

    eventBus.emit('stalkerRevealed', {
      section,
      hitsLanded: state.nightState.stalker.hitsLanded,
      inGameMinute,
    });
  }

  function onRoommateContact(
    state: GameState,
    _eventBus: EventBus,
    inGameMinute: number
  ): void {
    if (
      state.nightState.stalker.state === 'idle' ||
      state.nightState.stalker.state === 'resolved'
    ) {
      return;
    }

    if (state.nightState.encounter.activeEntity === 'stalker') {
      encounterManager.endEncounter('stalker', 'dismissed', inGameMinute);
    }

    state.nightState.stalker.state = 'idle';
    state.nightState.stalker.section = null;
    state.nightState.stalker.hitsLanded = 0;
    state.nightState.stalker.remainingWindowSeconds = 0;
  }

  function refreshCooldown(state: GameState, inGameMinute: number): void {
    if (
      state.nightState.stalker.state === 'resolved' &&
      state.nightState.stalker.cooldownUntilInGameMinute !== null &&
      inGameMinute >= state.nightState.stalker.cooldownUntilInGameMinute
    ) {
      state.nightState.stalker.state = 'idle';
      state.nightState.stalker.cooldownUntilInGameMinute = null;
    }
  }

  function spawnCheck(state: GameState, inGameMinute: number): boolean {
    refreshCooldown(state, inGameMinute);
    if (!canSpawn(state, inGameMinute, cfg)) {
      return false;
    }

    const chance = spawnChance(state, cfg);
    if (rng() * 100 >= chance) {
      return false;
    }

    state.nightState.stalker.state = 'hidden';
    state.nightState.stalker.section = section;
    state.nightState.stalker.hitsLanded = 0;
    state.nightState.stalker.remainingWindowSeconds = 0;

    events.emit('entitySpawned', {
      entityId: 'stalker',
      section,
      inGameMinute,
    });
    events.emit('stalkerSpawned', {
      section,
      inGameMinute,
    });

    return true;
  }

  function wardHit(state: GameState, inGameMinute: number): boolean {
    const stalkerState = state.nightState.stalker;
    if (stalkerState.state !== 'visible' || state.player.location !== section) {
      return false;
    }

    const hitsRequired = cfg.tuning.entities.stalker.maxHitsBeforeGameOver;
    stalkerState.hitsLanded += 1;

    events.emit('stalkerHit', {
      section,
      hitsLanded: stalkerState.hitsLanded,
      hitsRequired,
      inGameMinute,
    });

    if (stalkerState.hitsLanded >= hitsRequired) {
      if (state.nightState.encounter.activeEntity === 'stalker') {
        encounterManager.endEncounter('stalker', 'resisted', inGameMinute);
      }
      stalkerState.state = 'resolved';
      stalkerState.section = null;
      stalkerState.remainingWindowSeconds = 0;
      stalkerState.cooldownUntilInGameMinute =
        inGameMinute + cfg.tuning.entities.stalker.spawnCheckIntervalInGameHours * 60;

      events.emit('stalkerRepelled', {
        section,
        inGameMinute,
      });
    } else {
      if (state.nightState.encounter.activeEntity === 'stalker') {
        encounterManager.endEncounter('stalker', 'dismissed', inGameMinute);
      }
      stalkerState.state = 'hidden';
      stalkerState.remainingWindowSeconds = 0;
    }

    return true;
  }

  function tick(state: GameState, deltaRealSeconds: number, inGameMinute: number): void {
    refreshCooldown(state, inGameMinute);

    const stalkerState = state.nightState.stalker;
    if (stalkerState.state === 'idle' || stalkerState.state === 'resolved') {
      return;
    }

    if (stalkerState.state === 'hidden') {
      if (state.player.location === section && state.lights) {
        onEncounter(state, events, inGameMinute, cfg);
      }
      return;
    }

    if (stalkerState.state === 'visible') {
      stalkerState.remainingWindowSeconds = Math.max(
        0,
        stalkerState.remainingWindowSeconds - deltaRealSeconds
      );

      if (stalkerState.remainingWindowSeconds <= 0) {
        if (state.nightState.encounter.activeEntity === 'stalker') {
          encounterManager.endEncounter('stalker', 'failed', inGameMinute);
        }
        stalkerState.state = 'resolved';
        stalkerState.section = null;
        stalkerState.remainingWindowSeconds = 0;

        events.emit('gameOver', {
          cause: 'stalker',
          night: state.night,
          inGameMinute,
        });
      }
    }
  }

  return {
    id: 'stalker',
    section,
    spawnChance,
    canSpawn,
    onEncounter,
    onRoommateContact,
    spawnCheck,
    tick,
    wardHit,
    refreshCooldown,
  };
}
