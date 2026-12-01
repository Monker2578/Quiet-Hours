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
  setDangerTint(active: boolean): void;
  focusInput(): void;
  destroy(): void;
}

export function createEssayScreen(
  host: HTMLElement,
  clock: GameClock,
  callbacks: EssayScreenCallbacks,
  cfg: GameConfig = defaultConfig
): EssayScreen {
  let active = false;
  let latestState: EssayState | null = null;

  const wrapper = document.createElement('section');
  wrapper.id = 'essay-screen';
  wrapper.style.position = 'fixed';
  wrapper.style.inset = '0';
  wrapper.style.display = 'none';
  wrapper.style.alignItems = 'center';
  wrapper.style.justifyContent = 'center';
  wrapper.style.background = 'rgba(6, 9, 15, 0.72)';
  wrapper.style.zIndex = '50';
  wrapper.style.fontFamily = 'monospace';

  const modal = document.createElement('div');
  modal.style.width = 'min(680px, calc(100vw - 32px))';
  modal.style.background = '#0f172a';
  modal.style.color = '#e2e8f0';
  modal.style.border = '3px solid #475569';
  modal.style.borderRadius = '12px';
  modal.style.padding = '1rem';
  modal.style.boxShadow = '0 20px 50px rgba(0, 0, 0, 0.75)';

  const bezelRow = document.createElement('div');
  bezelRow.style.display = 'flex';
  bezelRow.style.justifyContent = 'space-between';
  bezelRow.style.alignItems = 'center';
  bezelRow.style.borderBottom = '1px solid #334155';
  bezelRow.style.paddingBottom = '0.5rem';
  bezelRow.style.marginBottom = '0.75rem';

  const terminalTitle = document.createElement('span');
  terminalTitle.textContent = 'QUOTA_TERMINAL.EXE // DORM LAPTOP';
  terminalTitle.style.color = '#38bdf8';
  terminalTitle.style.fontWeight = 'bold';
  terminalTitle.style.fontSize = '0.9rem';

  const closeBtn = document.createElement('button');
  closeBtn.id = 'essay-close-btn';
  closeBtn.type = 'button';
  closeBtn.textContent = '[ESC] CLOSE';
  closeBtn.style.background = '#1e293b';
  closeBtn.style.color = '#e2e8f0';
  closeBtn.style.border = '1px solid #475569';
  closeBtn.style.borderRadius = '4px';
  closeBtn.style.padding = '0.2rem 0.5rem';
  closeBtn.style.fontFamily = 'monospace';
  closeBtn.style.cursor = 'pointer';

  bezelRow.append(terminalTitle, closeBtn);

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
  modal.append(bezelRow, headerRow, hintBar, textContainer, controlsRow);
  wrapper.appendChild(modal);
  host.appendChild(wrapper);

  closeBtn.addEventListener('click', () => {
    active = false;
    wrapper.style.display = 'none';
    input.blur();
  });

  const handleKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') {
      event.preventDefault();
      active = false;
      wrapper.style.display = 'none';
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

  const handleInput = (): void => {
    if (latestState) {
      render(latestState);
    }
  };

  input.addEventListener('keydown', handleKeyDown);
  input.addEventListener('input', handleInput);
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
      const outcome = outcomes[i];
      if (outcome === 'correct') {
        span.textContent = words[i];
        span.style.color = '#22c55e';
      } else if (outcome === 'mistake') {
        span.textContent = words[i];
        span.style.color = '#ef4444';
        span.style.textDecoration = 'underline';
      } else if (outcome === 'skipped') {
        // TODO(refine): Design spec leaves visual styling of skipped sentences open; rendered greyed out.
        span.textContent = words[i];
        span.style.color = '#888888';
        span.style.fontStyle = 'italic';
      } else if (i === state.wordsDone && !state.finished) {
        span.style.backgroundColor = '#fff59d';
        span.style.fontWeight = 'bold';
        span.style.padding = '0 2px';
        const typed = input.value;
        for (let c = 0; c < words[i].length; c += 1) {
          const charSpan = document.createElement('span');
          charSpan.textContent = words[i][c];
          if (c < typed.length) {
            charSpan.style.color = '#0284c7';
            charSpan.style.textDecoration = 'underline';
          } else {
            charSpan.style.color = '#111111';
          }
          span.appendChild(charSpan);
        }
      } else {
        span.textContent = words[i];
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
      wrapper.style.display = active ? 'flex' : 'none';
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
      wrapper.style.display = 'flex';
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

    setDangerTint(danger: boolean): void {
      wrapper.style.background = danger ? 'rgba(127, 29, 29, 0.55)' : '';
      wrapper.style.boxShadow = danger ? 'inset 0 0 120px rgba(0, 0, 0, 0.85)' : '';
    },

    focusInput(): void {
      if (active && !input.disabled) {
        input.focus();
      }
    },

    destroy(): void {
      input.removeEventListener('keydown', handleKeyDown);
      input.removeEventListener('input', handleInput);
      skipButton.removeEventListener('click', handleSkipClick);
      wrapper.remove();
    },
  };
}