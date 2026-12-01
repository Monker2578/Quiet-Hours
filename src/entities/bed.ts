import { config as defaultConfig, type GameConfig } from '../core/config';
import { gameEvents as defaultEvents, type EventBus } from '../core/events';
import { nextBool, type Rng } from '../core/rng';
import type { EncounterManager } from '../encounters/encounterManager';
import type { QuickTimeController } from '../encounters/quickTime';
import type { GameState } from '../state/gameState';
import { lightsOn } from '../systems/lights';
import type { SectionId } from '../world/map';
import type { EntityLifecycle } from './entity';

export interface BedController extends EntityLifecycle {
  readonly id: 'bed';
  readonly section: SectionId;
  refreshCooldown(state: GameState, inGameMinute: number): void;
  spawnCheck(state: GameState, inGameMinute: number): boolean;
  tryTriggerEncounter(state: GameState, inGameMinute: number): boolean;
}

export function createBedEntity(
  rng: Rng,
  encounterManager: EncounterManager,
  quickTime: QuickTimeController,
  cfg: GameConfig = defaultConfig,
  events: EventBus = defaultEvents
): BedController {
  const bedSection = cfg.tuning.entities.bed.section as SectionId;

  const refreshCooldown = (state: GameState, inGameMinute: number): void => {
    const bed = state.nightState.bed;
    if (
      bed.state === 'resolved' &&
      bed.cooldownUntilInGameMinute !== null &&
      inGameMinute >= bed.cooldownUntilInGameMinute
    ) {
      bed.state = 'idle';
      bed.cooldownUntilInGameMinute = null;
    }
  };

  const spawnChance = (_state: GameState, activeCfg: GameConfig = cfg): number => {
    return activeCfg.tuning.entities.bed.spawnChancePercent;
  };

  const canSpawn = (
    state: GameState,
    inGameMinute: number,
    activeCfg: GameConfig = cfg
  ): boolean => {
    if (state.night < activeCfg.tuning.entities.bed.startNight) {
      return false;
    }

    refreshCooldown(state, inGameMinute);

    const bed = state.nightState.bed;
    if (bed.state !== 'idle') {
      return false;
    }

    if (
      bed.cooldownUntilInGameMinute !== null &&
      inGameMinute < bed.cooldownUntilInGameMinute
    ) {
      return false;
    }

    // D6: Lights on at a check skips the check (no reroll).
    if (lightsOn(state)) {
      return false;
    }

    if (encounterManager.hasActiveEncounter() || state.nightState.encounter.activeEntity !== null) {
      return false;
    }

    return true;
  };

  const onEncounter = (
    state: GameState,
    bus: EventBus = events,
    inGameMinute: number = 0,
    activeCfg: GameConfig = cfg
  ): void => {
    if (state.nightState.bed.state !== 'active') {
      return;
    }
    if (state.player.location !== (activeCfg.tuning.entities.bed.section as SectionId)) {
      return;
    }
    if (!encounterManager.startEncounter('bed', inGameMinute)) {
      return;
    }

    // D2: Lock player movement/sprint while pulled toward the bed.
    state.player.running = false;
    state.player.transition = null;

    const { pressesRequired, windowRealSeconds } = activeCfg.tuning.entities.bed.quickTime;

    const started = quickTime.start({
      entityId: 'bed',
      pressesRequired,
      windowRealSeconds,
      onSuccess: () => {
        state.nightState.bed.state = 'resolved';
        encounterManager.endEncounter('bed', 'resisted', inGameMinute);
      },
      onFailure: () => {
        encounterManager.endEncounter('bed', 'failed', inGameMinute);
        bus.emit('gameOver', {
          cause: 'bed',
          night: state.night,
          inGameMinute,
        });
      },
    });

    if (!started) {
      encounterManager.endEncounter('bed', 'dismissed', inGameMinute);
    }
  };

  const tryTriggerEncounter = (state: GameState, inGameMinute: number): boolean => {
    if (state.nightState.bed.state !== 'active') {
      return false;
    }
    if (state.player.location !== bedSection) {
      return false;
    }
    if (encounterManager.hasActiveEncounter()) {
      return false;
    }

    onEncounter(state, events, inGameMinute, cfg);
    return encounterManager.getActiveEntity() === 'bed';
  };

  const spawnCheck = (state: GameState, inGameMinute: number): boolean => {
    if (!canSpawn(state, inGameMinute, cfg)) {
      return false;
    }

    const rolled = nextBool(rng, spawnChance(state, cfg) / 100);
    if (!rolled) {
      return false;
    }

    state.nightState.bed.state = 'active';
    events.emit('entitySpawned', {
      entityId: 'bed',
      section: bedSection,
      inGameMinute,
    });

    // D9: If player is in dorm, encounter triggers immediately; otherwise stays active until entry.
    tryTriggerEncounter(state, inGameMinute);
    return true;
  };

  const onRoommateContact = (
    state: GameState,
    bus: EventBus = events,
    inGameMinute: number = 0,
    activeCfg: GameConfig = cfg
  ): void => {
    const bed = state.nightState.bed;
    if (bed.state === 'idle' && encounterManager.getActiveEntity() !== 'bed') {
      return;
    }

    if (quickTime.isActive() && quickTime.getSnapshot().entityId === 'bed') {
      quickTime.cancel();
    }

    bed.state = 'resolved';
    if (encounterManager.getActiveEntity() === 'bed') {
      encounterManager.endEncounter('bed', 'dismissed', inGameMinute);
    } else {
      bed.cooldownUntilInGameMinute =
        inGameMinute + activeCfg.tuning.entities.bed.cooldownInGameMinutes;
      bus.emit('encounterEnded', {
        entityId: 'bed',
        outcome: 'dismissed',
        inGameMinute,
      });
    }
  };

  return {
    id: 'bed',
    section: bedSection,
    spawnChance,
    canSpawn,
    onEncounter,
    onRoommateContact,
    refreshCooldown,
    spawnCheck,
    tryTriggerEncounter,
  };
}