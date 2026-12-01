import { config as defaultConfig, type GameConfig } from '../core/config';
import type { GameState } from '../state/gameState';

/**
 * Computes normalized hallucination intensity in [0, 1] from GameState (read-only).
 * Returns 0 when sanity is above the zero threshold and not hallucinating.
 */
export function computeHallucinationIntensity(
  state: Readonly<GameState>,
  cfg: GameConfig = defaultConfig
): number {
  const isHallucinating =
    state.nightState.hallucinating || state.nightState.sanity <= cfg.tuning.sanity.thresholds.zero;
  if (!isHallucinating) {
    return 0;
  }

  const required = cfg.tuning.ventilation.recoveryRealSeconds;
  const progress = Math.max(0, Math.min(1, state.nightState.ventilationProgressRealSeconds / required));
  return Math.max(0, 1 - progress);
}

/**
 * Computes the essay text blur radius in pixels (0..maxBlurPx) from GameState (read-only).
 */
export function computeBlurPx(
  state: Readonly<GameState>,
  cfg: GameConfig = defaultConfig
): number {
  const intensity = computeHallucinationIntensity(state, cfg);
  if (intensity <= 0) {
    return 0;
  }
  return Number((intensity * cfg.tuning.hallucinations.maxBlurPx).toFixed(2));
}
