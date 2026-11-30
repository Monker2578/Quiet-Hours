import type { GameClock } from '../core/clock';
import { config as defaultConfig, type GameConfig } from '../core/config';
import { computeGrade, type EssayState } from '../systems/essay';

export interface EssayScreenCallbacks {
  onSubmitWord(typedWord: string): void;
  onSkipSentence(): void;
}

export interface EssayScreen {
  render(state: EssayState): void;
  setActive(active: boolean): void;
  isActive(): boolean;
  /** Opens the essay screen only when the player is in 'dorm'. Returns false otherwise. */
  openInSection(sectionId: string): boolean;
  /** Closes the essay screen while preserving typed progress if the player leaves 'dorm' (D9). */
  syncPlayerSection(sectionId: string): void;
  setBlurLevel(blurLevel: number): void;
  focusInput(): void;
  destroy(): void;
}

export function createEssayScreen(
  host: HTMLElement,
  clock: GameClock,
  callbacks: EssayScreenCallbacks,
  cfg: GameConfig = defaultConfig
): EssayScreen {
  let active = true;
  let latestState: EssayState | null = null;

  const wrapper = document.createElement('section');
  wrapper.id = 'essay-screen';
  wrapper.style.border = '1px solid #444';
  wrapper.style.padding = '1rem';
  wrapper.style.marginTop = '1rem';
  wrapper.style.fontFamily = 'monospace';

  const headerRow = document.createElement('div');
  headerRow.style.display = 'flex';
  headerRow.style.justifyContent = 'space-between';
  headerRow.style.flexWrap = 'wrap';
  headerRow.style.gap = '0.75rem';
  headerRow.style.marginBottom = '0.75rem';

  const progressLabel = document.createElement('span');
  progressLabel.id = 'essay-progress';

  const mistakesLabel = document.createElement('span');
  mistakesLabel.id = 'essay-mistakes';

  const gradeLabel = document.createElement('span');
  gradeLabel.id = 'essay-grade';

  const timerLabel = document.createElement('span');
  timerLabel.id = 'essay-time-remaining';

  headerRow.append(progressLabel, mistakesLabel, gradeLabel, timerLabel);

  const hintBar = document.createElement('p');
  hintBar.style.fontSize = '0.85rem';
  hintBar.style.color = '#888';
  hintBar.style.margin = '0 0 0.5rem 0';
  hintBar.textContent =
    'Type in the box below (Space/Enter commits word). Press Esc to unfocus so WASD/E/F move & interact.';

  const textContainer = document.createElement('div');
  textContainer.id = 'essay-target-text';
  textContainer.style.maxHeight = '180px';
  textContainer.style.overflowY = 'auto';
  textContainer.style.padding = '0.75rem';
  textContainer.style.border = '1px solid #666';
  textContainer.style.lineHeight = '1.6';
  textContainer.style.marginBottom = '0.75rem';
  textContainer.style.userSelect = 'none';

  const controlsRow = document.createElement('div');
  controlsRow.style.display = 'flex';
  controlsRow.style.gap = '0.5rem';
  controlsRow.style.alignItems = 'center';

  const input = document.createElement('input');
  input.id = 'essay-input';
  input.type = 'text';
  input.autocomplete = 'off';
  input.autocapitalize = 'off';
  input.spellcheck = false;
  input.placeholder = 'Click here to type next word (Esc to exit typing)...';
  input.style.flex = '1';
  input.style.padding = '0.5rem';
  input.style.fontFamily = 'monospace';
  input.style.fontSize = '1rem';

  const skipButton = document.createElement('button');
  skipButton.id = 'essay-skip-btn';
  skipButton.type = 'button';
  skipButton.textContent = 'Skip Sentence';
  skipButton.style.padding = '0.5rem 0.75rem';
  skipButton.style.fontFamily = 'monospace';

  controlsRow.append(input, skipButton);
  wrapper.append(headerRow, hintBar, textContainer, controlsRow);
  host.appendChild(wrapper);

  const handleKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') {
      event.preventDefault();
      input.blur();
      return;
    }

    if (!active || !latestState || latestState.finished) {
      return;
    }

    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      const word = input.value.trim();
      if (word.length > 0) {
        input.value = '';
        callbacks.onSubmitWord(word);
      }
    }
  };

  const handleSkipClick = (): void => {
    if (!active || !latestState || latestState.finished) {
      return;
    }
    callbacks.onSkipSentence();
    if (active) {
      input.focus();
    }
  };

  input.addEventListener('keydown', handleKeyDown);
  skipButton.addEventListener('click', handleSkipClick);

  const render = (state: EssayState): void => {
    latestState = state;
    const totalWords = state.target.words.length;
    const currentGrade = computeGrade(state, cfg);
    const totalNightMinutes = cfg.tuning.time.nightDurationInGameMinutes;
    const remainingMinutes = Math.max(0, totalNightMinutes - clock.getWholeInGameMinutes());

    progressLabel.textContent = `Words: ${state.wordsDone} / ${totalWords}`;
    mistakesLabel.textContent = `Mistakes: ${state.mistakes}`;
    gradeLabel.textContent = `Grade: ${currentGrade}%`;
    timerLabel.textContent = `Time Left: ${remainingMinutes} in-game min`;

    input.disabled = !active || state.finished;
    skipButton.disabled = !active || state.finished;

    if (state.finished) {
      input.placeholder = 'Essay turned in.';
    } else if (!active) {
      input.placeholder = 'Essay paused (screen inactive).';
    } else {
      input.placeholder = 'Click here to type next word (Esc to exit typing)...';
    }

    const fragment = document.createDocumentFragment();
    const words = state.target.words;
    const outcomes = state.wordOutcomes;

    for (let i = 0; i < words.length; i += 1) {
      const span = document.createElement('span');
      span.textContent = words[i];
      const outcome = outcomes[i];

      if (outcome === 'correct') {
        span.style.color = '#2e7d32';
      } else if (outcome === 'mistake') {
        span.style.color = '#c62828';
        span.style.textDecoration = 'underline';
      } else if (outcome === 'skipped') {
        // TODO(refine): Design spec leaves visual styling of skipped sentences open; rendered greyed out.
        span.style.color = '#888888';
        span.style.fontStyle = 'italic';
      } else if (i === state.wordsDone && !state.finished) {
        span.style.backgroundColor = '#fff59d';
        span.style.color = '#111111';
        span.style.fontWeight = 'bold';
        span.style.padding = '0 2px';
      }

      fragment.appendChild(span);
      if (i < words.length - 1) {
        fragment.appendChild(document.createTextNode(' '));
      }
    }

    textContainer.replaceChildren(fragment);
  };

  return {
    render,

    setActive(nextActive: boolean): void {
      active = nextActive;
      wrapper.style.display = active ? 'block' : 'none';
      input.disabled = !active || Boolean(latestState?.finished);
      if (!active) {
        input.blur();
      }
    },

    isActive(): boolean {
      return active;
    },

    openInSection(sectionId: string): boolean {
      if (sectionId !== 'dorm') {
        return false;
      }
      active = true;
      wrapper.style.display = 'block';
      input.disabled = Boolean(latestState?.finished);
      if (!input.disabled) {
        input.focus();
      }
      return true;
    },

    syncPlayerSection(sectionId: string): void {
      if (sectionId !== 'dorm' && active) {
        // D9: Leaving the dorm closes the essay screen while preserving typed progress.
        active = false;
        input.blur();
        input.disabled = true;
        wrapper.style.display = 'none';
      }
    },

    setBlurLevel(blurLevel: number): void {
      const safeBlur = Math.max(0, Number.isFinite(blurLevel) ? blurLevel : 0);
      textContainer.style.filter = safeBlur > 0 ? `blur(${safeBlur}px)` : 'none';
    },

    focusInput(): void {
      if (active && !input.disabled) {
        input.focus();
      }
    },

    destroy(): void {
      input.removeEventListener('keydown', handleKeyDown);
      skipButton.removeEventListener('click', handleSkipClick);
      wrapper.remove();
    },
  };
}