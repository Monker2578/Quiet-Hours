import type { GameClock } from '../core/clock';
import { config as defaultConfig, type GameConfig } from '../core/config';
import { computeGrade, type EssayState } from '../systems/essay';

export interface EssayScreenCallbacks {
  onSubmitWord: (typedWord: string) => void;
  onSkipSentence?: () => void;
}

export interface EssayScreen {
  render(state: EssayState): void;
  setActive(active: boolean): void;
  isActive(): boolean;
  setBlurLevel(blurLevel: number): void;
  focusInput(): void;
  destroy(): void;
}

/**
 * DOM view for the essay screen. Reads state and clock; never mutates state directly.
 */
export function createEssayScreen(
  container: HTMLElement,
  clock: GameClock,
  callbacks: EssayScreenCallbacks,
  cfg: GameConfig = defaultConfig
): EssayScreen {
  let active = true;
  let blurLevel = 0;

  const wrapper = document.createElement('section');
  wrapper.id = 'essay-screen';
  wrapper.style.border = '1px solid #444';
  wrapper.style.padding = '1rem';
  wrapper.style.marginTop = '1rem';
  wrapper.style.maxWidth = '54rem';

  const headerBar = document.createElement('div');
  headerBar.style.display = 'flex';
  headerBar.style.flexWrap = 'wrap';
  headerBar.style.gap = '1.25rem';
  headerBar.style.marginBottom = '0.75rem';
  headerBar.style.fontWeight = 'bold';

  const modeEl = document.createElement('span');
  modeEl.id = 'essay-mode';

  const progressEl = document.createElement('span');
  progressEl.id = 'essay-progress';

  const mistakesEl = document.createElement('span');
  mistakesEl.id = 'essay-mistakes';

  const remainingEl = document.createElement('span');
  remainingEl.id = 'essay-time-remaining';

  const gradeEl = document.createElement('span');
  gradeEl.id = 'essay-grade';

  headerBar.append(modeEl, progressEl, mistakesEl, remainingEl, gradeEl);

  const targetBox = document.createElement('div');
  targetBox.id = 'essay-target';
  targetBox.style.maxHeight = '14rem';
  targetBox.style.overflowY = 'auto';
  targetBox.style.padding = '0.75rem';
  targetBox.style.border = '1px solid #333';
  targetBox.style.lineHeight = '1.6';
  targetBox.style.marginBottom = '0.75rem';
  targetBox.style.userSelect = 'none';

  const controlsRow = document.createElement('div');
  controlsRow.style.display = 'flex';
  controlsRow.style.gap = '0.5rem';
  controlsRow.style.alignItems = 'center';

  const input = document.createElement('input');
  input.id = 'essay-input';
  input.type = 'text';
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.placeholder = 'Type current word and press Space or Enter...';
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

  const typedHistoryEl = document.createElement('div');
  typedHistoryEl.id = 'essay-typed-history';
  typedHistoryEl.style.marginTop = '0.75rem';
  typedHistoryEl.style.fontSize = '0.9rem';
  typedHistoryEl.style.color = '#aaa';
  typedHistoryEl.style.maxHeight = '5rem';
  typedHistoryEl.style.overflowY = 'auto';

  controlsRow.append(input, skipButton);
  wrapper.append(headerBar, targetBox, controlsRow, typedHistoryEl);
  container.appendChild(wrapper);

  let renderedTargetRef: EssayState['target'] | null = null;
  let wordSpans: HTMLSpanElement[] = [];

  function rebuildTargetSpans(state: EssayState): void {
    targetBox.innerHTML = '';
    wordSpans = state.target.words.map((word, idx) => {
      const span = document.createElement('span');
      span.dataset.wordIndex = String(idx);
      span.textContent = idx < state.target.words.length - 1 ? `${word} ` : word;
      targetBox.appendChild(span);
      return span;
    });
    renderedTargetRef = state.target;
  }

  function applyBlurClass(): void {
    const clamped = Math.max(0, blurLevel);
    targetBox.className = clamped > 0 ? 'essay-blurred' : '';
    targetBox.style.filter = clamped > 0 ? `blur(${clamped}px)` : 'none';
  }

  const handleKeyDown = (event: KeyboardEvent): void => {
    if (!active) {
      return;
    }

    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      event.stopPropagation();
      const draft = input.value.trim();
      input.value = '';
      if (draft.length > 0) {
        callbacks.onSubmitWord(draft);
      }
    }
  };

  const handleSkipClick = (): void => {
    if (!active) {
      return;
    }
    callbacks.onSkipSentence?.();
    input.focus();
  };

  input.addEventListener('keydown', handleKeyDown);
  skipButton.addEventListener('click', handleSkipClick);

  return {
    render(state: EssayState): void {
      if (renderedTargetRef !== state.target) {
        rebuildTargetSpans(state);
      }

      const totalWords = state.target.words.length;
      const totalNightMinutes = cfg.tuning.time.nightDurationInGameMinutes;
      const minutesRemaining = Math.max(0, totalNightMinutes - clock.getWholeInGameMinutes());
      const currentGrade = computeGrade(state, cfg);

      modeEl.textContent = `Mode: ${state.mode.toUpperCase()}`;
      progressEl.textContent = `Words: ${state.wordsDone} / ${totalWords}`;
      mistakesEl.textContent = `Mistakes: ${state.mistakes}`;
      remainingEl.textContent = `Time left: ${minutesRemaining} in-game min`;
      gradeEl.textContent = state.finished
        ? `Final Grade: ${currentGrade}%`
        : `Projected Grade: ${currentGrade}%`;

      for (let i = 0; i < wordSpans.length; i += 1) {
        const span = wordSpans[i];
        const outcome = state.wordOutcomes[i];
        const isCurrent = i === state.wordsDone && !state.finished;

        span.dataset.state = outcome;
        if (outcome === 'correct') {
          span.style.color = '#2e8b57';
          span.style.textDecoration = 'none';
          span.style.backgroundColor = 'transparent';
        } else if (outcome === 'mistake') {
          span.style.color = '#c0392b';
          span.style.textDecoration = 'underline wavy #c0392b';
          span.style.backgroundColor = 'transparent';
        } else if (outcome === 'skipped') {
          // TODO(refine): Spec leaves skipped word display undecided (greyed out vs removed); using greyed-out for prototype.
          span.style.color = '#888888';
          span.style.textDecoration = 'line-through';
          span.style.backgroundColor = 'transparent';
        } else {
          span.style.color = 'inherit';
          span.style.textDecoration = 'none';
          span.style.backgroundColor = isCurrent ? 'rgba(255, 215, 0, 0.25)' : 'transparent';
        }
      }

      const activeSpan = wordSpans[state.wordsDone];
      if (activeSpan && !state.finished) {
        activeSpan.scrollIntoView({ block: 'nearest' });
      }

      typedHistoryEl.textContent =
        state.typedWords.length > 0
          ? `Typed: ${state.typedWords.slice(-25).join(' ')}`
          : 'Typed: (none yet)';

      input.disabled = !active || state.finished;
      skipButton.disabled = !active || state.finished || !callbacks.onSkipSentence;
      applyBlurClass();
    },

    setActive(nextActive: boolean): void {
      active = nextActive;
      input.disabled = !active;
      if (!active) {
        input.blur();
      }
    },

    isActive(): boolean {
      return active;
    },

    setBlurLevel(nextBlurLevel: number): void {
      blurLevel = nextBlurLevel;
      applyBlurClass();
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