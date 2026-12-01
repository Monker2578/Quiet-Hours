import { config as defaultConfig, type GameConfig } from '../core/config';
import { gameEvents as defaultEvents, type EventBus } from '../core/events';
import { createRng, type Rng } from '../core/rng';
import type { EncounterManager } from '../encounters/encounterManager';
import type { GameState } from '../state/gameState';
import type { SectionId } from '../world/map';
import { isClosed, sectionToWindowId, setWindowState } from '../world/windows';
import type { EntityLifecycle } from './entity';

export interface KnockerControllerOptions {
  encounterManager: EncounterManager;
  cfg?: GameConfig;
  events?: EventBus;
  rng?: Rng;
}

export interface KnockerController extends EntityLifecycle {
  spawnCheck(state: GameState, inGameMinute: number): boolean;
  tick(state: GameState, deltaRealSeconds: number, inGameMinute: number): void;
  refreshCooldown(state: GameState, inGameMinute: number): void;
}

export function createKnockerController(options: KnockerControllerOptions): KnockerController {
  const cfg = options.cfg ?? defaultConfig;
  const events = options.events ?? defaultEvents;
  const rng = options.rng ?? createRng(1);
  const { encounterManager } = options;

  const defaultSection: SectionId = 'dorm';

  function spawnChance(state: GameState, overrideCfg: GameConfig = cfg): number {
    if (state.night < overrideCfg.tuning.entities.knocker.startNight) {
      return 0;
    }
    return Math.min(100, Math.max(0, overrideCfg.tuning.entities.knocker.spawnChanceBasePercent));
  }

  function canSpawn(
    state: GameState,
    inGameMinute: number,
    overrideCfg: GameConfig = cfg
  ): boolean {
    if (state.night < overrideCfg.tuning.entities.knocker.startNight) {
      return false;
    }
    if (state.nightState.knocker.state !== 'idle') {
      return false;
    }
    if (
      state.nightState.knocker.cooldownUntilInGameMinute !== null &&
      inGameMinute < state.nightState.knocker.cooldownUntilInGameMinute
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
    const windowSection = state.nightState.knocker.windowSection ?? 'dorm';
    const windowId = sectionToWindowId(windowSection);

    encounterManager.startEncounter('knocker', inGameMinute);
    state.nightState.knocker.state = 'unraveling';
    state.nightState.knocker.remainingPhaseSeconds =
      overrideCfg.tuning.entities.quickTimeWindowRealSeconds;

    setWindowState(state, windowId, 'unraveling', eventBus);
    eventBus.emit('windowUnraveling', {
      window: windowId,
      section: windowSection,
      inGameMinute,
    });
  }

  function onRoommateContact(
    state: GameState,
    _eventBus: EventBus,
    inGameMinute: number
  ): void {
    if (
      state.nightState.knocker.state === 'idle' ||
      state.nightState.knocker.state === 'resolved'
    ) {
      return;
    }

    if (state.nightState.encounter.activeEntity === 'knocker') {
      encounterManager.endEncounter('knocker', 'dismissed', inGameMinute);
    }

    state.nightState.knocker.state = 'idle';
    state.nightState.knocker.windowSection = null;
    state.nightState.knocker.remainingPhaseSeconds = 0;
  }

  function refreshCooldown(state: GameState, inGameMinute: number): void {
    if (
      state.nightState.knocker.state === 'resolved' &&
      state.nightState.knocker.cooldownUntilInGameMinute !== null &&
      inGameMinute >= state.nightState.knocker.cooldownUntilInGameMinute
    ) {
      state.nightState.knocker.state = 'idle';
      state.nightState.knocker.cooldownUntilInGameMinute = null;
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

    let windowSection: 'dorm' | 'common-room';
    if (state.night === 1) {
      const allowed = cfg.tuning.entities.knocker.night1AllowedWindowSections as Array<
        'dorm' | 'common-room'
      >;
      windowSection = allowed[Math.floor(rng() * allowed.length)] ?? 'dorm';
    } else {
      windowSection = rng() < 0.5 ? 'dorm' : 'common-room';
    }
    const windowId = sectionToWindowId(windowSection);

    state.nightState.knocker.state = 'knocking';
    state.nightState.knocker.windowSection = windowSection;
    state.nightState.knocker.remainingPhaseSeconds =
      cfg.tuning.entities.knocker.warningPhaseRealSeconds;

    events.emit('entitySpawned', {
      entityId: 'knocker',
      section: windowSection,
      inGameMinute,
    });
    events.emit('knockerStarted', {
      window: windowId,
      section: windowSection,
      inGameMinute,
    });

    return true;
  }

  function tick(state: GameState, deltaRealSeconds: number, inGameMinute: number): void {
    refreshCooldown(state, inGameMinute);

    const knockerState = state.nightState.knocker;
    if (knockerState.state === 'idle' || knockerState.state === 'resolved') {
      return;
    }

    const windowSection = knockerState.windowSection ?? 'dorm';
    const windowId = sectionToWindowId(windowSection);

    if (isClosed(state.windows[windowId])) {
      if (state.nightState.encounter.activeEntity === 'knocker') {
        encounterManager.endEncounter('knocker', 'resisted', inGameMinute);
      }
      knockerState.state = 'resolved';
      knockerState.windowSection = null;
      knockerState.remainingPhaseSeconds = 0;
      knockerState.cooldownUntilInGameMinute =
        inGameMinute + cfg.tuning.entities.knocker.spawnCheckIntervalInGameHours * 60;
      return;
    }

    knockerState.remainingPhaseSeconds = Math.max(
      0,
      knockerState.remainingPhaseSeconds - deltaRealSeconds
    );

    if (knockerState.remainingPhaseSeconds > 0) {
      return;
    }

    if (knockerState.state === 'knocking') {
      onEncounter(state, events, inGameMinute, cfg);
      return;
    }

    if (knockerState.state === 'unraveling' || knockerState.state === 'active') {
      if (state.nightState.encounter.activeEntity === 'knocker') {
        encounterManager.endEncounter('knocker', 'failed', inGameMinute);
      }
      knockerState.state = 'resolved';
      knockerState.windowSection = null;
      knockerState.remainingPhaseSeconds = 0;

      events.emit('knockerBreached', {
        window: windowId,
        section: windowSection,
        inGameMinute,
      });
      events.emit('gameOver', {
        cause: 'knocker',
        night: state.night,
        inGameMinute,
      });
    }
  }

  return {
    id: 'knocker',
    section: defaultSection,
    spawnChance,
    canSpawn,
    onEncounter,
    onRoommateContact,
    spawnCheck,
    tick,
    refreshCooldown,
  };
}
