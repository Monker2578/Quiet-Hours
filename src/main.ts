import { createClockFromConfig } from './core/clock';
import { config, type GameMode } from './core/config';
import { gameEvents } from './core/events';
import { createGameLoop } from './core/loop';
import { createRng } from './core/rng';
import {
  computeGrade,
  createEssayState,
  finishEssay,
  skipSentence,
  submitWord,
} from './systems/essay';
import { createEssayScreen } from './ui/essayScreen';

const DEFAULT_PLAYTEST_SEED = 2026;
const DEFAULT_PLAYTEST_MODE: GameMode = 'single';

function formatClockTime(hour24: number, minute: number): string {
  const period = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  const paddedMinute = String(minute).padStart(2, '0');
  return `${hour12}:${paddedMinute} ${period}`;
}

function mount(): void {
  const root = document.getElementById('app');
  if (!root) {
    throw new Error('Missing #app container in index.html.');
  }

  root.innerHTML = '';

  const container = document.createElement('main');
  container.style.fontFamily = 'monospace';
  container.style.padding = '1.5rem';

  const heading = document.createElement('h1');
  heading.textContent = 'Quiet Hours';

  const clockDisplay = document.createElement('p');
  clockDisplay.id = 'clock-display';

  const statusDisplay = document.createElement('p');
  statusDisplay.id = 'clock-status';

  const modeToolbar = document.createElement('div');
  modeToolbar.style.display = 'flex';
  modeToolbar.style.gap = '0.5rem';
  modeToolbar.style.marginBottom = '0.5rem';

  container.append(heading, clockDisplay, statusDisplay, modeToolbar);
  root.appendChild(container);

  const clock = createClockFromConfig(config);
  const loop = createGameLoop(clock);

  let currentMode: GameMode = DEFAULT_PLAYTEST_MODE;
  let essayState = createEssayState(currentMode, createRng(DEFAULT_PLAYTEST_SEED), config);

  const essayScreen = createEssayScreen(
    container,
    clock,
    {
      onSubmitWord(typedWord: string): void {
        const result = submitWord(essayState, typedWord, gameEvents, config);
        essayState = result.state;
        essayScreen.render(essayState);
      },
      onSkipSentence(): void {
        const inGameMinute = clock.getWholeInGameMinutes();
        essayState = skipSentence(essayState, false, inGameMinute, gameEvents, config);
        essayScreen.render(essayState);
      },
    },
    config
  );

  for (const mode of ['single', 'double', 'triple'] as const) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = `Start ${mode.toUpperCase()} (${config.tuning.modes[mode].essayWords}w)`;
    btn.style.fontFamily = 'monospace';
    btn.addEventListener('click', () => {
      currentMode = mode;
      clock.reset();
      essayState = createEssayState(currentMode, createRng(DEFAULT_PLAYTEST_SEED), config);
      essayScreen.setActive(true);
      essayScreen.render(essayState);
      essayScreen.focusInput();
    });
    modeToolbar.appendChild(btn);
  }

  const updateClockHud = (): void => {
    const hour = clock.getCurrentHour();
    const minute = clock.getCurrentMinuteOfHour();
    const elapsedMinutes = clock.getWholeInGameMinutes();
    const totalMinutes = config.tuning.time.nightDurationInGameMinutes;
    const remainingMinutes = Math.max(0, totalMinutes - elapsedMinutes);

    clockDisplay.textContent = `Time: ${formatClockTime(hour, minute)} (${remainingMinutes} in-game min until 7:00 AM)`;
    statusDisplay.textContent = clock.isNightComplete()
      ? `Status: 7:00 AM Turn-in — Final Grade: ${computeGrade(essayState, config)}%`
      : loop.isPaused()
        ? 'Status: Paused'
        : 'Status: Running';
  };

  gameEvents.on('essayMistype', ({ wordIndex, expected, actual, mistakes }) => {
    console.info(
      `[Essay] Mistype at word #${wordIndex + 1}: expected "${expected}", got "${actual}" (mistakes: ${mistakes})`
    );
  });

  gameEvents.on('essayFinished', ({ mode, wordsDone, totalWords, mistakes, grade }) => {
    console.info(
      `[Essay] Finished (${mode}): ${wordsDone}/${totalWords} words, ${mistakes} mistakes, grade ${grade}%`
    );
  });

  loop.onTick(() => {
    if (clock.isNightComplete() && !essayState.finished) {
      essayState = finishEssay(essayState, gameEvents, config);
    }
  });

  loop.onHour((event) => {
    const label = formatClockTime(event.hour, 0);
    console.info(`[Hour] ${label} (${event.inGameMinutes} in-game min elapsed)`);
    if (event.hour === config.tuning.essay.turnInHour) {
      essayState = finishEssay(essayState, gameEvents, config);
      console.info(
        `[Essay] Turn-in boundary reached at 7:00 AM. Final grade: ${computeGrade(essayState, config)}%`
      );
    }
  });

  loop.onRender(() => {
    updateClockHud();
    essayScreen.render(essayState);
  });

  updateClockHud();
  essayScreen.render(essayState);
  essayScreen.focusInput();
  loop.start();
}

mount();