import { config as defaultConfig, type GameConfig } from '../core/config';
import {
  gameEvents as defaultEvents,
  type EventBus,
  type FootstepSource,
} from '../core/events';
import type { GameState } from '../state/gameState';
import { buildSectionGraph, type SectionId } from '../world/map';

export interface FootstepsController {
  emitFootstep(source: FootstepSource, section: SectionId, inGameMinute: number): boolean;
  tick(deltaRealSeconds: number): void;
  attach(getInGameMinute?: () => number): () => void;
}

export function createFootstepsController(
  state: GameState,
  cfg: GameConfig = defaultConfig,
  events: EventBus = defaultEvents
): FootstepsController {
  const graph = buildSectionGraph(cfg);

  function isAudibleToPlayer(section: SectionId): boolean {
    if (section === state.player.location) {
      return true;
    }
    return graph.getSection(state.player.location).adjacent.includes(section);
  }

  function emitFootstep(
    source: FootstepSource,
    section: SectionId,
    inGameMinute: number
  ): boolean {
    if (
      source === 'player' &&
      cfg.tuning.footsteps.crouchSuppressesPlayerFootsteps &&
      state.player.crouching
    ) {
      return false;
    }

    if (source !== 'player' && !isAudibleToPlayer(section)) {
      return false;
    }

    state.nightState.footsteps.push({
      source,
      section,
      remainingRealSeconds: cfg.tuning.footsteps.cueDurationRealSeconds,
    });

    events.emit('footstepHeard', {
      source,
      section,
      inGameMinute,
    });

    return true;
  }

  function tick(deltaRealSeconds: number): void {
    if (deltaRealSeconds <= 0 || state.nightState.footsteps.length === 0) {
      return;
    }

    const active = [];
    for (const cue of state.nightState.footsteps) {
      const remaining = cue.remainingRealSeconds - deltaRealSeconds;
      if (remaining > 0) {
        active.push({
          ...cue,
          remainingRealSeconds: remaining,
        });
      }
    }
    state.nightState.footsteps = active;
  }

  function attach(getInGameMinute: () => number = () => 0): () => void {
    const offPlayer = events.on('playerMoved', (payload) => {
      emitFootstep('player', payload.to, getInGameMinute());
    });
    const offRoommate = events.on('roommateMoved', (payload) => {
      emitFootstep('roommate', payload.to, getInGameMinute());
    });

    return () => {
      offPlayer();
      offRoommate();
    };
  }

  return {
    emitFootstep,
    tick,
    attach,
  };
}
