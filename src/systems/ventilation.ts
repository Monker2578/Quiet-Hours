import { config as defaultConfig, type GameConfig } from '../core/config';
import { type EventBus, gameEvents } from '../core/events';
import type { GameState } from '../state/gameState';
import { restoreSanity } from './sanity';

/**
 * Returns true if the given section ID is a designated ventilation zone.
 */
export function isVentilationSection(
  sectionId: string,
  cfg: GameConfig = defaultConfig
): boolean {
  return cfg.tuning.ventilation.sections.includes(sectionId);
}

/**
 * Updates hallucination and ventilation recovery state for the current frame.
 * - Activates `hallucinating` when sanity is at or below the zero threshold.
 * - Clears `hallucinating` and resets progress if sanity rises above zero (e.g., via supplies).
 * - Advances `ventilationProgressRealSeconds` while the player is hallucinating in a
 *   designated ventilation section (`bathroom` / `balcony`), restoring sanity and clearing
 *   hallucinations once `recoveryRealSeconds` is reached.
 */
export function updateVentilation(
  state: GameState,
  deltaRealSeconds: number,
  cfg: GameConfig = defaultConfig,
  events: EventBus = gameEvents
): void {
  const night = state.nightState;
  const zeroThreshold = cfg.tuning.sanity.thresholds.zero;

  if (night.sanity <= zeroThreshold) {
    night.hallucinating = true;
  } else {
    if (night.hallucinating) {
      night.hallucinating = false;
      night.ventilationProgressRealSeconds = 0;
    }
    return;
  }

  if (deltaRealSeconds <= 0) {
    return;
  }

  if (isVentilationSection(state.player.location, cfg)) {
    night.ventilationProgressRealSeconds += deltaRealSeconds;
    const required = cfg.tuning.ventilation.recoveryRealSeconds;
    if (night.ventilationProgressRealSeconds >= required) {
      night.hallucinating = false;
      night.ventilationProgressRealSeconds = 0;
      const restored = cfg.tuning.ventilation.sanityRestoredOnRecovery;
      restoreSanity(state, restored, 'ventilation', cfg, events);
      events.emit('ventilationRecovered', {
        section: state.player.location,
        sanityRestored: restored,
      });
    }
  }
}
