import { config as defaultConfig, type GameConfig } from '../core/config';
import {
  gameEvents as defaultEvents,
  type EventBus,
} from '../core/events';
import { createRng, type Rng } from '../core/rng';
import type { EncounterManager } from '../encounters/encounterManager';
import type { GameState } from '../state/gameState';
import type { FootstepsController } from '../systems/footsteps';
import type { SectionId } from '../world/map';
import type { EntityLifecycle } from './entity';

export interface ReaperControllerOptions {
  encounterManager: EncounterManager;
  footsteps?: FootstepsController;
  cfg?: GameConfig;
  events?: EventBus;
  rng?: Rng;
}

export interface ReaperController extends EntityLifecycle {
  spawnCheck(state: GameState, inGameMinute: number): boolean;
  tick(state: GameState, deltaRealSeconds: number, inGameMinute: number): void;
}

export function createReaperController(options: ReaperControllerOptions): ReaperController {
  const cfg = options.cfg ?? defaultConfig;
  const events = options.events ?? defaultEvents;
  const rng = options.rng ?? createRng(1);
  const { encounterManager, footsteps } = options;

  const defaultSection: SectionId = 'north-hallway';

  function spawnChance(state: GameState, overrideCfg: GameConfig = cfg): number {
    const base = overrideCfg.tuning.entities.reaper.spawnChanceBasePercent;
    const multiplier =
      state.nightState.sanity > overrideCfg.tuning.sanity.reaperThresholdSanity
        ? overrideCfg.tuning.sanity.reaperAboveThresholdMultiplier
        : overrideCfg.tuning.sanity.reaperBelowThresholdMultiplier;

    return Math.min(100, Math.max(0, base * multiplier));
  }

  function canSpawn(
    state: GameState,
    inGameMinute: number,
    overrideCfg: GameConfig = cfg
  ): boolean {
    if (state.night < overrideCfg.tuning.entities.reaper.startNight) {
      return false;
    }
    if (state.nightState.reaper.state !== 'idle') {
      return false;
    }
    if (
      state.nightState.reaper.cooldownUntilInGameMinute !== null &&
      inGameMinute < state.nightState.reaper.cooldownUntilInGameMinute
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
    const started = encounterManager.startEncounter('reaper', inGameMinute);
    if (!started) {
      return;
    }

    const section = state.nightState.reaper.section ?? defaultSection;
    state.nightState.reaper.state = 'alarm';
    state.nightState.reaper.alarmRemainingRealSeconds =
      overrideCfg.tuning.entities.reaper.walkingAlarmFadeRealSeconds;

    eventBus.emit('reaperAlarmTriggered', {
      section,
      inGameMinute,
      reason: state.lights ? 'lights-on' : 'movement-detected',
    });
  }

  function onRoommateContact(
    state: GameState,
    eventBus: EventBus,
    inGameMinute: number
  ): void {
    if (state.nightState.reaper.state === 'idle') {
      return;
    }

    state.nightState.reaper.state = 'idle';
    state.nightState.reaper.section = null;
    state.nightState.reaper.alarmRemainingRealSeconds = 0;

    if (encounterManager.getActiveEntity() === 'reaper') {
      encounterManager.endEncounter('reaper', 'dismissed', inGameMinute);
    }

    eventBus.emit('reaperAlarmTriggered', {
      section: defaultSection,
      inGameMinute,
      reason: 'roommate-contact',
    });
  }

  function spawnCheck(state: GameState, inGameMinute: number): boolean {
    if (!canSpawn(state, inGameMinute, cfg)) {
      return false;
    }

    const chance = spawnChance(state, cfg);
    const roll = rng() * 100;
    if (roll >= chance) {
      return false;
    }

    state.nightState.reaper.state = 'active';
    state.nightState.reaper.section = defaultSection;
    state.nightState.reaper.alarmRemainingRealSeconds = 0;

    events.emit('entitySpawned', {
      entityId: 'reaper',
      section: defaultSection,
      inGameMinute,
    });

    footsteps?.emitFootstep('reaper', defaultSection, inGameMinute);
    return true;
  }

  function isPlayerDetected(state: GameState): boolean {
    const reaperSection = state.nightState.reaper.section;
    if (reaperSection === null || state.player.location !== reaperSection) {
      return false;
    }
    return state.lights || !state.player.crouching;
  }

  function tick(state: GameState, deltaRealSeconds: number, inGameMinute: number): void {
    if (deltaRealSeconds <= 0) {
      return;
    }

    if (state.nightState.reaper.state === 'active') {
      if (isPlayerDetected(state)) {
        onEncounter(state, events, inGameMinute, cfg);
      }
      return;
    }

    if (state.nightState.reaper.state === 'alarm') {
      state.nightState.reaper.alarmRemainingRealSeconds = Math.max(
        0,
        state.nightState.reaper.alarmRemainingRealSeconds - deltaRealSeconds
      );

      if (!isPlayerDetected(state)) {
        state.nightState.reaper.state = 'idle';
        state.nightState.reaper.section = null;
        state.nightState.reaper.alarmRemainingRealSeconds = 0;
        encounterManager.endEncounter('reaper', 'resisted', inGameMinute);
        return;
      }

      if (state.nightState.reaper.alarmRemainingRealSeconds <= 0) {
        state.nightState.reaper.state = 'resolved';
        encounterManager.endEncounter('reaper', 'failed', inGameMinute);
        events.emit('gameOver', {
          cause: 'reaper',
          night: state.night,
          inGameMinute,
        });
      }
    }
  }

  return {
    id: 'reaper',
    section: defaultSection,
    spawnChance,
    canSpawn,
    onEncounter,
    onRoommateContact,
    spawnCheck,
    tick,
  };
}
