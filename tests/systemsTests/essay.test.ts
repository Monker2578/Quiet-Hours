import { describe, expect, it } from 'vitest';
import { config } from '../../src/core/config';
import { createEventBus } from '../../src/core/events';
import { createRng } from '../../src/core/rng';
import {
  buildTarget,
  canSkip,
  computeGrade,
  createEssayState,
  finishEssay,
  gradeFor,
  skipSentence,
  submitWord,
} from '../../src/systems/essay';

describe('essay grade math (gradeFor)', () => {
  it('returns 100 when there are no mistakes in any mode', () => {
    expect(gradeFor(0, 'single')).toBe(100);
    expect(gradeFor(0, 'double')).toBe(100);
    expect(gradeFor(0, 'triple')).toBe(100);
  });

  it('deducts 1 point per mistake in single mode', () => {
    expect(gradeFor(1, 'single')).toBe(99);
    expect(gradeFor(25, 'single')).toBe(75);
    expect(gradeFor(99, 'single')).toBe(1);
    expect(gradeFor(100, 'single')).toBe(0);
  });

  it('deducts 2 points per mistake in double mode', () => {
    expect(gradeFor(1, 'double')).toBe(98);
    expect(gradeFor(15, 'double')).toBe(70);
    expect(gradeFor(49, 'double')).toBe(2);
    expect(gradeFor(50, 'double')).toBe(0);
  });

  it('deducts 2 points per mistake in triple mode', () => {
    expect(gradeFor(1, 'triple')).toBe(98);
    expect(gradeFor(20, 'triple')).toBe(60);
    expect(gradeFor(49, 'triple')).toBe(2);
    expect(gradeFor(50, 'triple')).toBe(0);
  });

  it('clamps the grade at 0 when mistake penalties exceed 100', () => {
    expect(gradeFor(101, 'single')).toBe(0);
    expect(gradeFor(500, 'single')).toBe(0);
    expect(gradeFor(51, 'double')).toBe(0);
    expect(gradeFor(200, 'triple')).toBe(0);
  });

  it('throws on invalid mistake counts', () => {
    expect(() => gradeFor(-1, 'single')).toThrowError(/non-negative integer/);
    expect(() => gradeFor(1.5, 'double')).toThrowError(/non-negative integer/);
    expect(() => gradeFor(Number.NaN, 'triple')).toThrowError(/non-negative integer/);
  });
});

describe('essay target generation (buildTarget)', () => {
  it('matches the configured word count exactly for all three modes', () => {
    expect(buildTarget('single', createRng(100)).words).toHaveLength(
      config.tuning.modes.single.essayWords
    );
    expect(buildTarget('double', createRng(100)).words).toHaveLength(
      config.tuning.modes.double.essayWords
    );
    expect(buildTarget('triple', createRng(100)).words).toHaveLength(
      config.tuning.modes.triple.essayWords
    );
  });

  it('produces identical targets for the same seed and mode, and different targets for different seeds', () => {
    const targetA = buildTarget('double', createRng(4242));
    const targetB = buildTarget('double', createRng(4242));
    const targetC = buildTarget('double', createRng(9999));

    expect(targetA.text).toBe(targetB.text);
    expect(targetA.words).toEqual(targetB.words);
    expect(targetA.sentenceStarts).toEqual(targetB.sentenceStarts);
    expect(targetA.text).not.toBe(targetC.text);
  });
});

describe('essay word submission and scoring', () => {
  it('counts 0 mistakes on exact match and exactly 1 mistake regardless of how many letters are wrong', () => {
    const bus = createEventBus();
    let state = createEssayState('single', createRng(123), config);
    const [w0, w1] = state.target.words;

    const r0 = submitWord(state, w0, bus, config);
    state = r0.state;
    expect(r0.mistake).toBe(false);
    expect(state.mistakes).toBe(0);
    expect(state.wordsDone).toBe(1);

    const r1 = submitWord(state, `${w1}x`, bus, config);
    state = r1.state;
    expect(r1.mistake).toBe(true);
    expect(state.mistakes).toBe(1);

    const r2 = submitWord(state, 'zzzzzzzzzz', bus, config);
    state = r2.state;
    expect(r2.mistake).toBe(true);
    expect(state.mistakes).toBe(2);
    expect(state.wordsDone).toBe(3);
  });

  it('treats case and punctuation mismatches as mistakes', () => {
    const bus = createEventBus();
    const customConfig = structuredClone(config);
    customConfig.text.essay.corpus = ['The infrastructure expanded.'];
    customConfig.tuning.modes.single.essayWords = 3;

    let state = createEssayState('single', createRng(1), customConfig);

    const r0 = submitWord(state, 'the', bus, customConfig);
    state = r0.state;
    expect(r0.mistake).toBe(true);

    const r1 = submitWord(state, 'infrastructure', bus, customConfig);
    state = r1.state;
    expect(r1.mistake).toBe(false);

    const r2 = submitWord(state, 'expanded', bus, customConfig);
    state = r2.state;
    expect(r2.mistake).toBe(true);
    expect(state.mistakes).toBe(2);
  });

  it('penalizes mistakes more heavily in double and triple mode than single mode', () => {
    const bus = createEventBus();
    let singleState = createEssayState('single', createRng(7), config);
    let doubleState = createEssayState('double', createRng(7), config);
    let tripleState = createEssayState('triple', createRng(7), config);

    for (let i = 0; i < singleState.target.words.length; i += 1) {
      const word = i < 10 ? 'WRONG_WORD' : singleState.target.words[i];
      singleState = submitWord(singleState, word, bus, config).state;
    }
    for (let i = 0; i < doubleState.target.words.length; i += 1) {
      const word = i < 10 ? 'WRONG_WORD' : doubleState.target.words[i];
      doubleState = submitWord(doubleState, word, bus, config).state;
    }
    for (let i = 0; i < tripleState.target.words.length; i += 1) {
      const word = i < 10 ? 'WRONG_WORD' : tripleState.target.words[i];
      tripleState = submitWord(tripleState, word, bus, config).state;
    }

    expect(computeGrade(singleState, config)).toBe(90);
    expect(computeGrade(doubleState, config)).toBe(80);
    expect(computeGrade(tripleState, config)).toBe(80);
  });

  it('clamps grade at 0 and 100 across modes', () => {
    const bus = createEventBus();
    let singleState = createEssayState('single', createRng(9), config);
    for (let i = 0; i < singleState.target.words.length; i += 1) {
      const word = i < 100 ? 'WRONG_WORD' : singleState.target.words[i];
      singleState = submitWord(singleState, word, bus, config).state;
    }
    expect(computeGrade(singleState, config)).toBe(0);

    let doubleState = createEssayState('double', createRng(9), config);
    for (let i = 0; i < doubleState.target.words.length; i += 1) {
      const word = i < 50 ? 'WRONG_WORD' : doubleState.target.words[i];
      doubleState = submitWord(doubleState, word, bus, config).state;
    }
    expect(computeGrade(doubleState, config)).toBe(0);

    const cleanState = {
      ...singleState,
      wordsDone: singleState.target.words.length,
      mistakes: 0,
    };
    expect(computeGrade(cleanState, config)).toBe(100);
  });

  it('grades partial completion proportionally at turn-in', () => {
    const bus = createEventBus();
    let state = createEssayState('single', createRng(55), config);
    const halfWords = Math.floor(state.target.words.length / 2);

    for (let i = 0; i < halfWords; i += 1) {
      state = submitWord(state, state.target.words[i], bus, config).state;
    }

    state = finishEssay(state, bus, config);
    expect(computeGrade(state, config)).toBe(50);
  });
});

describe('essay sentence skip and events', () => {
  it('blocks skip when lights are on or within cooldown, and allows after cooldown without adding mistakes', () => {
    const bus = createEventBus();
    const customConfig = structuredClone(config);
    customConfig.text.essay.corpus = [
      'First sentence has four.',
      'Second sentence has four.',
      'Third sentence has four.',
    ];
    customConfig.tuning.modes.single.essayWords = 12;

    let state = createEssayState('single', createRng(10), customConfig);
    const secondSentenceStart = state.target.sentenceStarts[1];
    const thirdSentenceStart = state.target.sentenceStarts[2];

    expect(canSkip(state, true, 0, customConfig)).toBe(false);
    const blockedByLights = skipSentence(state, true, 0, bus, customConfig);
    expect(blockedByLights.wordsDone).toBe(0);

    expect(canSkip(state, false, 0, customConfig)).toBe(true);
    state = skipSentence(state, false, 0, bus, customConfig);
    expect(state.wordsDone).toBe(secondSentenceStart);
    expect(state.mistakes).toBe(0);

    expect(canSkip(state, false, 9, customConfig)).toBe(false);
    const blockedByCooldown = skipSentence(state, false, 9, bus, customConfig);
    expect(blockedByCooldown.wordsDone).toBe(secondSentenceStart);

    expect(canSkip(state, false, 10, customConfig)).toBe(true);
    state = skipSentence(state, false, 10, bus, customConfig);
    expect(state.wordsDone).toBe(thirdSentenceStart);
    expect(state.mistakes).toBe(0);
  });

  it('emits essayMistype once per mistake and essayFinished once when completed or turned in', () => {
    const bus = createEventBus();
    const customConfig = structuredClone(config);
    customConfig.text.essay.corpus = ['One two three.'];
    customConfig.tuning.modes.single.essayWords = 3;

    const mistypes: Array<{ wordIndex: number; mistakes: number }> = [];
    const finishes: Array<{ grade: number; mistakes: number }> = [];

    bus.on('essayMistype', ({ wordIndex, mistakes }) => {
      mistypes.push({ wordIndex, mistakes });
    });
    bus.on('essayFinished', ({ grade, mistakes }) => {
      finishes.push({ grade, mistakes });
    });

    let state = createEssayState('single', createRng(3), customConfig);

    state = submitWord(state, 'One', bus, customConfig).state;
    state = submitWord(state, 'WRONG', bus, customConfig).state;
    state = submitWord(state, 'three.', bus, customConfig).state;

    state = finishEssay(state, bus, customConfig);

    expect(mistypes).toEqual([{ wordIndex: 1, mistakes: 1 }]);
    expect(finishes).toEqual([{ grade: 99, mistakes: 1 }]);
  });
});