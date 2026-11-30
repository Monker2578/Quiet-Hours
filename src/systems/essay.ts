import { config as defaultConfig, type GameConfig, type GameMode } from '../core/config';
import { gameEvents, type EventBus } from '../core/events';
import { nextInt, type Rng } from '../core/rng';
import type { GameState } from '../state/gameState';
import { lightsOn } from './lights';

export type WordOutcome = 'pending' | 'correct' | 'mistake' | 'skipped';

export interface EssayTarget {
  text: string;
  words: string[];
  /** Word indices where each sentence starts (always begins with 0). */
  sentenceStarts: number[];
}

export interface EssayState {
  mode: GameMode;
  target: EssayTarget;
  /** Number of target words processed so far (typed + skipped). */
  wordsDone: number;
  /** Count of committed words that did not match the target word. */
  mistakes: number;
  /** History of committed words in order. */
  typedWords: string[];
  /** Per-word status aligned by index with target.words. */
  wordOutcomes: WordOutcome[];
  /** In-game minute when the last sentence skip occurred, or null if never skipped. */
  lastSkipInGameMinute: number | null;
  /** Whether the essay has been finished (completed all words or turned in). */
  finished: boolean;
}

export interface SubmitWordResult {
  state: EssayState;
  mistake: boolean;
  committed: boolean;
}

function clampGrade(raw: number, maxGrade: number): number {
  return Math.max(0, Math.min(maxGrade, raw));
}

/**
 * Computes the essay grade assuming 100% completion (used by Milestone 0 grade math tests).
 */
export function gradeFor(
  mistakes: number,
  mode: GameMode,
  cfg: GameConfig = defaultConfig
): number {
  if (!Number.isInteger(mistakes) || mistakes < 0) {
    throw new Error(`mistakes must be a non-negative integer (got ${mistakes}).`);
  }

  const penaltyPerMistake = cfg.tuning.modes[mode].mistakePenalty;
  const maxGrade = cfg.tuning.essay.gradeMax;
  return clampGrade(maxGrade - mistakes * penaltyPerMistake, maxGrade);
}

/**
 * Builds a deterministic target essay of exact word length for the given mode.
 */
export function buildTarget(
  mode: GameMode,
  rng: Rng,
  cfg: GameConfig = defaultConfig
): EssayTarget {
  const requiredWords = cfg.tuning.modes[mode].essayWords;
  const corpus = cfg.text.essay.corpus;

  if (corpus.length === 0) {
    throw new Error('Essay corpus cannot be empty.');
  }

  const words: string[] = [];
  const sentenceStarts: number[] = [];

  while (words.length < requiredWords) {
    const sentenceIndex = nextInt(rng, 0, corpus.length - 1);
    const sentence = corpus[sentenceIndex];
    const sentenceWords = sentence
      .trim()
      .split(/\s+/)
      .filter((token) => token.length > 0);

    if (sentenceWords.length === 0) {
      continue;
    }

    sentenceStarts.push(words.length);

    for (const token of sentenceWords) {
      if (words.length >= requiredWords) {
        break;
      }
      words.push(token);
    }
  }

  return {
    text: words.join(' '),
    words,
    sentenceStarts,
  };
}

/**
 * Initializes a fresh essay state for a night/run.
 */
export function createEssayState(
  mode: GameMode,
  rng: Rng,
  cfg: GameConfig = defaultConfig
): EssayState {
  const target = buildTarget(mode, rng, cfg);
  return {
    mode,
    target,
    wordsDone: 0,
    mistakes: 0,
    typedWords: [],
    wordOutcomes: Array.from({ length: target.words.length }, () => 'pending'),
    lastSkipInGameMinute: null,
    finished: false,
  };
}

/**
 * Computes the current essay grade:
 * round((wordsDone / totalWords) * 100) - (mistakes * mistakePenalty), clamped to [0, gradeMax].
 */
export function computeGrade(state: EssayState, cfg: GameConfig = defaultConfig): number {
  const totalWords = state.target.words.length;
  if (totalWords === 0) {
    return 0;
  }

  const maxGrade = cfg.tuning.essay.gradeMax;
  const penaltyPerMistake = cfg.tuning.modes[state.mode].mistakePenalty;
  const completionPoints = Math.round((state.wordsDone / totalWords) * maxGrade);
  const rawGrade = completionPoints - state.mistakes * penaltyPerMistake;

  return clampGrade(rawGrade, maxGrade);
}

/**
 * Commits a single typed word against the next target word.
 * One chance per word: exact case- and punctuation-sensitive match or 1 mistake.
 */
export function submitWord(
  state: EssayState,
  typed: string,
  bus: EventBus = gameEvents,
  cfg: GameConfig = defaultConfig
): SubmitWordResult {
  const cleaned = typed.trim();
  if (state.finished || state.wordsDone >= state.target.words.length || cleaned.length === 0) {
    return {
      state,
      mistake: false,
      committed: false,
    };
  }

  const wordIndex = state.wordsDone;
  const expected = state.target.words[wordIndex];
  const isMistake = cleaned !== expected;

  const nextWordsDone = wordIndex + 1;
  const nextMistakes = isMistake ? state.mistakes + 1 : state.mistakes;
  const nextOutcomes = state.wordOutcomes.slice();
  nextOutcomes[wordIndex] = isMistake ? 'mistake' : 'correct';

  const completedAllWords = nextWordsDone >= state.target.words.length;

  const nextState: EssayState = {
    ...state,
    wordsDone: nextWordsDone,
    mistakes: nextMistakes,
    typedWords: [...state.typedWords, cleaned],
    wordOutcomes: nextOutcomes,
    finished: completedAllWords,
  };

  if (isMistake) {
    bus.emit('essayMistype', {
      wordIndex,
      expected,
      actual: cleaned,
      mistakes: nextMistakes,
    });
  }

  if (completedAllWords && !state.finished) {
    bus.emit('essayFinished', {
      mode: nextState.mode,
      wordsDone: nextState.wordsDone,
      totalWords: nextState.target.words.length,
      mistakes: nextState.mistakes,
      grade: computeGrade(nextState, cfg),
    });
  }

  return {
    state: nextState,
    mistake: isMistake,
    committed: true,
  };
}

/**
 * Returns the word index of the next sentence boundary strictly after `wordsDone`,
 * or `target.words.length` if on the final sentence.
 */
export function getNextSentenceStart(state: EssayState): number {
  const totalWords = state.target.words.length;
  for (const startIdx of state.target.sentenceStarts) {
    if (startIdx > state.wordsDone) {
      return startIdx;
    }
  }
  return totalWords;
}

/**
 * True only when lights are off, essay is not finished, and skipCooldownGameMinutes
 * has elapsed since the previous skip.
 */
export function canSkip(
  state: EssayState,
  lightsOnFlag = false,
  inGameMinute = 0,
  cfg: GameConfig = defaultConfig
): boolean {
  if (lightsOnFlag || state.finished || state.wordsDone >= state.target.words.length) {
    return false;
  }

  if (state.lastSkipInGameMinute === null) {
    return true;
  }

  const cooldown = cfg.tuning.essay.skipCooldownGameMinutes;
  return inGameMinute - state.lastSkipInGameMinute >= cooldown;
}

/**
 * State-coupled skip check reading `lightsOn(gameState)` directly (Milestone 4 G4-9).
 */
export function canSkipInGame(
  essayState: EssayState,
  gameState: GameState,
  inGameMinute: number,
  cfg: GameConfig = defaultConfig
): boolean {
  return canSkip(essayState, lightsOn(gameState), inGameMinute, cfg);
}

/**
 * Advances `wordsDone` to the start of the next sentence without adding mistakes.
 * If blocked by lights or cooldown, returns the state unchanged.
 */
export function skipSentence(
  state: EssayState,
  lightsOnFlag = false,
  inGameMinute = 0,
  bus: EventBus = gameEvents,
  cfg: GameConfig = defaultConfig
): EssayState {
  if (!canSkip(state, lightsOnFlag, inGameMinute, cfg)) {
    return state;
  }

  const nextIndex = getNextSentenceStart(state);
  if (nextIndex <= state.wordsDone) {
    return state;
  }

  const nextOutcomes = state.wordOutcomes.slice();
  for (let i = state.wordsDone; i < nextIndex; i += 1) {
    nextOutcomes[i] = 'skipped';
  }

  const completedAllWords = nextIndex >= state.target.words.length;
  const nextState: EssayState = {
    ...state,
    wordsDone: nextIndex,
    wordOutcomes: nextOutcomes,
    lastSkipInGameMinute: inGameMinute,
    finished: completedAllWords,
  };

  if (completedAllWords && !state.finished) {
    bus.emit('essayFinished', {
      mode: nextState.mode,
      wordsDone: nextState.wordsDone,
      totalWords: nextState.target.words.length,
      mistakes: nextState.mistakes,
      grade: computeGrade(nextState, cfg),
    });
  }

  return nextState;
}

/**
 * State-coupled sentence skip reading `lightsOn(gameState)` directly (Milestone 4 G4-9).
 */
export function skipSentenceInGame(
  essayState: EssayState,
  gameState: GameState,
  inGameMinute: number,
  bus: EventBus = gameEvents,
  cfg: GameConfig = defaultConfig
): EssayState {
  return skipSentence(essayState, lightsOn(gameState), inGameMinute, bus, cfg);
}

/**
 * Marks the essay as turned in (e.g., at 7:00 a.m.) and emits `essayFinished` once.
 */
export function finishEssay(
  state: EssayState,
  bus: EventBus = gameEvents,
  cfg: GameConfig = defaultConfig
): EssayState {
  if (state.finished) {
    return state;
  }

  const nextState: EssayState = {
    ...state,
    finished: true,
  };

  bus.emit('essayFinished', {
    mode: nextState.mode,
    wordsDone: nextState.wordsDone,
    totalWords: nextState.target.words.length,
    mistakes: nextState.mistakes,
    grade: computeGrade(nextState, cfg),
  });

  return nextState;
}