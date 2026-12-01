import rawSections from '../../config/sections.json';
import rawText from '../../config/text.json';
import rawTuning from '../../config/tuning.json';

export type GameMode = 'single' | 'double' | 'triple';

export interface ModeConfig {
  essayWords: number;
  roommateCount: number;
  screamsAllowed: boolean;
  waterRefillStartHour: number;
  roommateSleepHour?: number;
  mistakePenalty: number;
  payoffBonus: number | null;
}

export interface BedEntityConfig {
  startNight: number;
  section: string;
  checkTimesInGameMinutes: number[];
  spawnChancePercent: number;
  cooldownInGameMinutes: number;
  quickTime: {
    pressesRequired: number;
    windowRealSeconds: number;
  };
}

export interface TuningConfig {
  time: {
    realSecondsPerInGameMinute: number;
    inGameSpeedMultiplier: number;
    nightStartHour: number;
    nightEndHour: number;
    nightDurationInGameMinutes: number;
    nightDurationRealMinutes: number;
    totalNights: number;
  };
  sanity: {
    max: number;
    min: number;
    thresholds: {
      low: number;
      zero: number;
    };
    hallucinationThreshold: number;
    sleepResetValue: number;
    resumeAfterDeathReset: number | null;
    baseDrainAmount: number;
    baseDrainIntervalInGameMinutes: number;
    encounterDrainMultiplier: number;
    energyDrinkDelta: number;
    reaperThresholdSanity: number;
    reaperAboveThresholdMultiplier: number;
    reaperBelowThresholdMultiplier: number;
  };
  supplies: {
    ramen: {
      sanityRestore: number;
      gameCap: number;
      microwaveInGameMinutes: number;
      dormWaterPourInGameSeconds: number;
      waterDrinksCost: number;
    };
    candy: {
      sanityRestore: number;
      gameCap: number | null;
    };
    smallBottle: {
      capacityDrinks: number;
      drinkSanityRestore: number;
    };
    bigBottle: {
      capacityDrinks: number;
      drinkSanityRestore: number;
    };
    refill: {
      filterRealMinutes: number;
      filterInGameMinutes: number;
    };
  };
  prices: {
    candy: number;
    ramen: number;
    smallBottle: number;
    bigBottle: number;
  };
  economy: {
    startingCredits: number;
    payFloor: number;
    payCapFromPerformance: number;
    maxPayPerNight: number;
    sentenceSkipIntervalInGameMinutes: number;
    sentenceSkipIntervalRealSeconds: number;
  };
  essay: {
    turnInHour: number;
    skipCooldownGameMinutes: number;
    gradeMax: number;
  };
  modes: Record<GameMode, ModeConfig>;
  player: {
    startSection: string;
    baseStepRealSeconds: number;
    walkSpeedMultiplier: number;
    runSpeedMultiplier: number;
    crouchSpeedMultiplier: number;
  };
  roommates: {
    moveRollIntervalInGameMinutes: number;
    suiteExitCueRealSeconds: number;
  };
  doors: {
    defaultSuiteDoorState: 'closed' | 'open' | 'unlocked';
  };
  windows: {
    defaultDormWindowState: 'open' | 'locked' | 'unraveling';
    defaultCommonRoomWindowState: 'open' | 'locked' | 'unraveling';
  };
  screams: {
    totalBudget: number;
    gameOverOnAttempt: number;
    successCurvePercent: number[];
    roommateWakeDurationInGameMinutes: number;
  };
  entities: {
    quickTimeWindowRealSeconds: number;
    bed: BedEntityConfig;
    stalker: {
      startNight: number;
      spawnCheckIntervalInGameHours: number;
      spawnChanceBasePercent: number;
      maxHitsBeforeGameOver: number;
      quickTimePresses: number;
    };
    reaper: {
      startNight: number;
      spawnCheckIntervalInGameHours: number;
      spawnChanceBasePercent: number;
      crouchSpeedMultiplier: number;
      walkingAlarmFadeRealSeconds: number;
      suiteDoorUnlockChancePercent: number;
      disguiseSpeed: number | null;
    };
    knocker: {
      startNight: number;
      enterStartNight: number;
      night1AllowedWindowSections: string[];
      spawnCheckIntervalInGameHours: number;
      spawnChanceBasePercent: number;
      warningPhaseRealSeconds: number;
      unravelingQuickTimePresses: number;
      windowOpeningStartNight: number | null;
      windowOpeningSpeed: number | null;
    };
  };
  ventilation: {
    freshAirIntervalInGameHours: number;
    openDurationInGameMinutes: number;
    openDurationRealSeconds: number;
    blurRecoveryRate: number | null;
    sections: string[];
    recoveryRealSeconds: number;
    sanityRestoredOnRecovery: number;
  };
  hallucinations: {
    maxBlurPx: number;
    pulseRateHz: number;
  };
  audio: {
    enabledByDefault: boolean;
    masterVolume: number;
  };
  lights: {
    budgetRealMinutesPerNight: number;
    budgetInGameMinutesPerNight: number;
    budgetRealSecondsPerNight: number;
  };
  ra: {
    startNight: number;
    visitChancePercentPerHour: number;
    visitStartHour: number;
    knockCount: number;
    refusalCap: number;
    responseWindowRealSeconds: number;
    disguiseChancePercent: number;
  };
  footsteps: {
    cueDurationRealSeconds: number;
    adjacentHearingRange: number;
    crouchSuppressesPlayerFootsteps: boolean;
  };
  progression: {
    resetSanityOnCheckpointResume: boolean;
    gradeThresholds: {
      A: number;
      B: number;
      C: number;
      D: number;
    };
  };
}

export interface SectionLayout {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SectionNode {
  id: string;
  label: string;
  playerAccessible: boolean;
  adjacent: string[];
  layout: SectionLayout;
}

export interface SectionsConfig {
  sections: SectionNode[];
}

export interface TextConfig {
  lines: {
    characterExamples: string[];
  };
  endings: {
    hospital: {
      bed: string;
      reaper: string;
      knocker: string;
      stalker: string;
      ra: string;
      question: string | null;
    };
    finish: string;
  };
  characters: {
    player: {
      quotaLines: string[];
    };
  };
  essay: {
    corpus: string[];
  };
}

export interface GameConfig {
  tuning: TuningConfig;
  sections: SectionsConfig;
  text: TextConfig;
}

type NumberRule =
  | 'number'
  | 'positive'
  | 'nonNegative'
  | 'positiveInt'
  | 'nonNegativeInt'
  | 'percent'
  | 'probability'
  | 'hour';

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function assertObject(value: unknown, path: string): Record<string, unknown> {
  if (!isPlainObject(value)) {
    throw new Error(`Config validation failed: "${path}" must be an object.`);
  }
  return value;
}

function assertNoUnknownKeys(
  obj: Record<string, unknown>,
  allowed: readonly string[],
  path: string
): void {
  const allowedSet = new Set(allowed);
  for (const key of Object.keys(obj)) {
    if (!allowedSet.has(key)) {
      throw new Error(`Config validation failed: unknown key "${path}.${key}".`);
    }
  }
}

function assertNumber(
  obj: Record<string, unknown>,
  key: string,
  path: string,
  rule: NumberRule,
  nullable = false
): number | null {
  const fullPath = `${path}.${key}`;
  if (!(key in obj)) {
    throw new Error(`Config validation failed: missing required key "${fullPath}".`);
  }
  const value = obj[key];
  if (value === null) {
    if (nullable) {
      return null;
    }
    throw new Error(`Config validation failed: "${fullPath}" cannot be null.`);
  }
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(
      `Config validation failed: "${fullPath}" must be a finite number (got ${String(value)}).`
    );
  }

  switch (rule) {
    case 'number':
      break;
    case 'positive':
      if (value <= 0) {
        throw new Error(`Config validation failed: "${fullPath}" must be > 0 (got ${value}).`);
      }
      break;
    case 'nonNegative':
      if (value < 0) {
        throw new Error(`Config validation failed: "${fullPath}" must be >= 0 (got ${value}).`);
      }
      break;
    case 'positiveInt':
      if (!Number.isInteger(value) || value <= 0) {
        throw new Error(
          `Config validation failed: "${fullPath}" must be a positive integer (got ${value}).`
        );
      }
      break;
    case 'nonNegativeInt':
      if (!Number.isInteger(value) || value < 0) {
        throw new Error(
          `Config validation failed: "${fullPath}" must be a non-negative integer (got ${value}).`
        );
      }
      break;
    case 'percent':
      if (value < 0 || value > 100) {
        throw new Error(
          `Config validation failed: "${fullPath}" must be between 0 and 100 (got ${value}).`
        );
      }
      break;
    case 'probability':
      if (value < 0 || value > 1) {
        throw new Error(
          `Config validation failed: "${fullPath}" must be between 0 and 1 (got ${value}).`
        );
      }
      break;
    case 'hour':
      if (!Number.isInteger(value) || value < 0 || value > 23) {
        throw new Error(
          `Config validation failed: "${fullPath}" must be an integer hour 0..23 (got ${value}).`
        );
      }
      break;
  }

  return value;
}

function assertBoolean(obj: Record<string, unknown>, key: string, path: string): boolean {
  const fullPath = `${path}.${key}`;
  if (!(key in obj)) {
    throw new Error(`Config validation failed: missing required key "${fullPath}".`);
  }
  const value = obj[key];
  if (typeof value !== 'boolean') {
    throw new Error(
      `Config validation failed: "${fullPath}" must be a boolean (got ${String(value)}).`
    );
  }
  return value;
}

function assertString(
  obj: Record<string, unknown>,
  key: string,
  path: string,
  nullable = false
): string | null {
  const fullPath = `${path}.${key}`;
  if (!(key in obj)) {
    throw new Error(`Config validation failed: missing required key "${fullPath}".`);
  }
  const value = obj[key];
  if (value === null) {
    if (nullable) {
      return null;
    }
    throw new Error(`Config validation failed: "${fullPath}" cannot be null.`);
  }
  if (typeof value !== 'string') {
    throw new Error(
      `Config validation failed: "${fullPath}" must be a string (got ${String(value)}).`
    );
  }
  return value;
}

function assertStringArray(obj: Record<string, unknown>, key: string, path: string): string[] {
  const fullPath = `${path}.${key}`;
  if (!(key in obj)) {
    throw new Error(`Config validation failed: missing required key "${fullPath}".`);
  }
  const value = obj[key];
  if (!Array.isArray(value) || !value.every((entry) => typeof entry === 'string')) {
    throw new Error(`Config validation failed: "${fullPath}" must be an array of strings.`);
  }
  return value;
}

function assertIntArray(
  obj: Record<string, unknown>,
  key: string,
  path: string,
  minValue: number,
  maxValue: number
): number[] {
  const fullPath = `${path}.${key}`;
  if (!(key in obj)) {
    throw new Error(`Config validation failed: missing required key "${fullPath}".`);
  }
  const value = obj[key];
  if (
    !Array.isArray(value) ||
    value.length === 0 ||
    !value.every(
      (entry) =>
        typeof entry === 'number' &&
        Number.isInteger(entry) &&
        entry >= minValue &&
        entry <= maxValue
    )
  ) {
    throw new Error(
      `Config validation failed: "${fullPath}" must be a non-empty array of integers between ${minValue} and ${maxValue}.`
    );
  }
  return value;
}

export function validateTuning(raw: unknown): TuningConfig {
  const root = assertObject(raw, 'tuning');
  assertNoUnknownKeys(
    root,
    [
      'time',
      'sanity',
      'supplies',
      'prices',
      'economy',
      'essay',
      'modes',
      'player',
      'roommates',
      'doors',
      'windows',
      'screams',
      'entities',
      'ventilation',
      'hallucinations',
      'audio',
      'lights',
      'ra',
      'footsteps',
      'progression',
    ],
    'tuning'
  );

  // time
  const time = assertObject(root.time, 'tuning.time');
  assertNoUnknownKeys(
    time,
    [
      'realSecondsPerInGameMinute',
      'inGameSpeedMultiplier',
      'nightStartHour',
      'nightEndHour',
      'nightDurationInGameMinutes',
      'nightDurationRealMinutes',
      'totalNights',
    ],
    'tuning.time'
  );
  assertNumber(time, 'realSecondsPerInGameMinute', 'tuning.time', 'positive');
  assertNumber(time, 'inGameSpeedMultiplier', 'tuning.time', 'positive');
  assertNumber(time, 'nightStartHour', 'tuning.time', 'hour');
  assertNumber(time, 'nightEndHour', 'tuning.time', 'hour');
  const nightDurationInGameMinutes = assertNumber(
    time,
    'nightDurationInGameMinutes',
    'tuning.time',
    'positiveInt'
  )!;
  assertNumber(time, 'nightDurationRealMinutes', 'tuning.time', 'positive');
  assertNumber(time, 'totalNights', 'tuning.time', 'positiveInt');

  // sanity
  const sanity = assertObject(root.sanity, 'tuning.sanity');
  assertNoUnknownKeys(
    sanity,
    [
      'max',
      'min',
      'thresholds',
      'hallucinationThreshold',
      'sleepResetValue',
      'resumeAfterDeathReset',
      'baseDrainAmount',
      'baseDrainIntervalInGameMinutes',
      'encounterDrainMultiplier',
      'energyDrinkDelta',
      'reaperThresholdSanity',
      'reaperAboveThresholdMultiplier',
      'reaperBelowThresholdMultiplier',
    ],
    'tuning.sanity'
  );
  const maxSanity = assertNumber(sanity, 'max', 'tuning.sanity', 'positiveInt')!;
  const minSanity = assertNumber(sanity, 'min', 'tuning.sanity', 'nonNegativeInt')!;
  if (minSanity >= maxSanity) {
    throw new Error('Config validation failed: "tuning.sanity.min" must be less than "max".');
  }

  const thresholds = assertObject(sanity.thresholds, 'tuning.sanity.thresholds');
  assertNoUnknownKeys(thresholds, ['low', 'zero'], 'tuning.sanity.thresholds');
  assertNumber(thresholds, 'low', 'tuning.sanity.thresholds', 'nonNegativeInt');
  assertNumber(thresholds, 'zero', 'tuning.sanity.thresholds', 'nonNegativeInt');

  assertNumber(sanity, 'hallucinationThreshold', 'tuning.sanity', 'nonNegativeInt');
  assertNumber(sanity, 'sleepResetValue', 'tuning.sanity', 'nonNegativeInt');
  assertNumber(sanity, 'resumeAfterDeathReset', 'tuning.sanity', 'nonNegativeInt', true);
  assertNumber(sanity, 'baseDrainAmount', 'tuning.sanity', 'positive');
  assertNumber(sanity, 'baseDrainIntervalInGameMinutes', 'tuning.sanity', 'positive');
  assertNumber(sanity, 'encounterDrainMultiplier', 'tuning.sanity', 'positive');
  assertNumber(sanity, 'energyDrinkDelta', 'tuning.sanity', 'number');
  assertNumber(sanity, 'reaperThresholdSanity', 'tuning.sanity', 'percent');
  assertNumber(sanity, 'reaperAboveThresholdMultiplier', 'tuning.sanity', 'probability');
  assertNumber(sanity, 'reaperBelowThresholdMultiplier', 'tuning.sanity', 'probability');

  // supplies
  const supplies = assertObject(root.supplies, 'tuning.supplies');
  assertNoUnknownKeys(
    supplies,
    ['ramen', 'candy', 'smallBottle', 'bigBottle', 'refill'],
    'tuning.supplies'
  );

  const ramen = assertObject(supplies.ramen, 'tuning.supplies.ramen');
  assertNoUnknownKeys(
    ramen,
    [
      'sanityRestore',
      'gameCap',
      'microwaveInGameMinutes',
      'dormWaterPourInGameSeconds',
      'waterDrinksCost',
    ],
    'tuning.supplies.ramen'
  );
  assertNumber(ramen, 'sanityRestore', 'tuning.supplies.ramen', 'nonNegative');
  assertNumber(ramen, 'gameCap', 'tuning.supplies.ramen', 'nonNegativeInt');
  assertNumber(ramen, 'microwaveInGameMinutes', 'tuning.supplies.ramen', 'positive');
  assertNumber(ramen, 'dormWaterPourInGameSeconds', 'tuning.supplies.ramen', 'positive');
  assertNumber(ramen, 'waterDrinksCost', 'tuning.supplies.ramen', 'positiveInt');

  const candy = assertObject(supplies.candy, 'tuning.supplies.candy');
  assertNoUnknownKeys(candy, ['sanityRestore', 'gameCap'], 'tuning.supplies.candy');
  assertNumber(candy, 'sanityRestore', 'tuning.supplies.candy', 'nonNegative');
  assertNumber(candy, 'gameCap', 'tuning.supplies.candy', 'nonNegativeInt', true);

  const smallBottle = assertObject(supplies.smallBottle, 'tuning.supplies.smallBottle');
  assertNoUnknownKeys(
    smallBottle,
    ['capacityDrinks', 'drinkSanityRestore'],
    'tuning.supplies.smallBottle'
  );
  assertNumber(smallBottle, 'capacityDrinks', 'tuning.supplies.smallBottle', 'positiveInt');
  assertNumber(smallBottle, 'drinkSanityRestore', 'tuning.supplies.smallBottle', 'nonNegative');

  const bigBottle = assertObject(supplies.bigBottle, 'tuning.supplies.bigBottle');
  assertNoUnknownKeys(
    bigBottle,
    ['capacityDrinks', 'drinkSanityRestore'],
    'tuning.supplies.bigBottle'
  );
  assertNumber(bigBottle, 'capacityDrinks', 'tuning.supplies.bigBottle', 'positiveInt');
  assertNumber(bigBottle, 'drinkSanityRestore', 'tuning.supplies.bigBottle', 'nonNegative');

  const refill = assertObject(supplies.refill, 'tuning.supplies.refill');
  assertNoUnknownKeys(
    refill,
    ['filterRealMinutes', 'filterInGameMinutes'],
    'tuning.supplies.refill'
  );
  assertNumber(refill, 'filterRealMinutes', 'tuning.supplies.refill', 'positive');
  assertNumber(refill, 'filterInGameMinutes', 'tuning.supplies.refill', 'positive');

  // prices
  const prices = assertObject(root.prices, 'tuning.prices');
  assertNoUnknownKeys(prices, ['candy', 'ramen', 'smallBottle', 'bigBottle'], 'tuning.prices');
  assertNumber(prices, 'candy', 'tuning.prices', 'nonNegativeInt');
  assertNumber(prices, 'ramen', 'tuning.prices', 'nonNegativeInt');
  assertNumber(prices, 'smallBottle', 'tuning.prices', 'nonNegativeInt');
  assertNumber(prices, 'bigBottle', 'tuning.prices', 'nonNegativeInt');

  // economy
  const economy = assertObject(root.economy, 'tuning.economy');
  assertNoUnknownKeys(
    economy,
    [
      'startingCredits',
      'payFloor',
      'payCapFromPerformance',
      'maxPayPerNight',
      'sentenceSkipIntervalInGameMinutes',
      'sentenceSkipIntervalRealSeconds',
    ],
    'tuning.economy'
  );
  assertNumber(economy, 'startingCredits', 'tuning.economy', 'nonNegativeInt');
  assertNumber(economy, 'payFloor', 'tuning.economy', 'nonNegativeInt');
  assertNumber(economy, 'payCapFromPerformance', 'tuning.economy', 'nonNegativeInt');
  assertNumber(economy, 'maxPayPerNight', 'tuning.economy', 'nonNegativeInt');
  assertNumber(economy, 'sentenceSkipIntervalInGameMinutes', 'tuning.economy', 'positive');
  assertNumber(economy, 'sentenceSkipIntervalRealSeconds', 'tuning.economy', 'positive');

  // essay
  const essay = assertObject(root.essay, 'tuning.essay');
  assertNoUnknownKeys(essay, ['turnInHour', 'skipCooldownGameMinutes', 'gradeMax'], 'tuning.essay');
  assertNumber(essay, 'turnInHour', 'tuning.essay', 'hour');
  assertNumber(essay, 'skipCooldownGameMinutes', 'tuning.essay', 'positive');
  assertNumber(essay, 'gradeMax', 'tuning.essay', 'positiveInt');

  // modes
  const modes = assertObject(root.modes, 'tuning.modes');
  assertNoUnknownKeys(modes, ['single', 'double', 'triple'], 'tuning.modes');
  for (const modeName of ['single', 'double', 'triple'] as const) {
    const modePath = `tuning.modes.${modeName}`;
    const modeObj = assertObject(modes[modeName], modePath);
    const allowedKeys =
      modeName === 'single'
        ? [
            'essayWords',
            'roommateCount',
            'screamsAllowed',
            'waterRefillStartHour',
            'mistakePenalty',
            'payoffBonus',
          ]
        : [
            'essayWords',
            'roommateCount',
            'screamsAllowed',
            'waterRefillStartHour',
            'roommateSleepHour',
            'mistakePenalty',
            'payoffBonus',
          ];
    assertNoUnknownKeys(modeObj, allowedKeys, modePath);
    assertNumber(modeObj, 'essayWords', modePath, 'positiveInt');
    assertNumber(modeObj, 'roommateCount', modePath, 'nonNegativeInt');
    assertBoolean(modeObj, 'screamsAllowed', modePath);
    assertNumber(modeObj, 'waterRefillStartHour', modePath, 'hour');
    if (modeName !== 'single' || 'roommateSleepHour' in modeObj) {
      assertNumber(modeObj, 'roommateSleepHour', modePath, 'hour');
    }
    assertNumber(modeObj, 'mistakePenalty', modePath, 'nonNegativeInt');
    assertNumber(modeObj, 'payoffBonus', modePath, 'number', true);
  }

  // player (Milestone 4)
  const player = assertObject(root.player, 'tuning.player');
  assertNoUnknownKeys(
    player,
    [
      'startSection',
      'baseStepRealSeconds',
      'walkSpeedMultiplier',
      'runSpeedMultiplier',
      'crouchSpeedMultiplier',
    ],
    'tuning.player'
  );
  assertString(player, 'startSection', 'tuning.player');
  assertNumber(player, 'baseStepRealSeconds', 'tuning.player', 'positive');
  assertNumber(player, 'walkSpeedMultiplier', 'tuning.player', 'positive');
  assertNumber(player, 'runSpeedMultiplier', 'tuning.player', 'positive');
  assertNumber(player, 'crouchSpeedMultiplier', 'tuning.player', 'positive');

  // roommates (Milestone 4)
  const roommates = assertObject(root.roommates, 'tuning.roommates');
  assertNoUnknownKeys(
    roommates,
    ['moveRollIntervalInGameMinutes', 'suiteExitCueRealSeconds'],
    'tuning.roommates'
  );
  assertNumber(roommates, 'moveRollIntervalInGameMinutes', 'tuning.roommates', 'positive');
  assertNumber(roommates, 'suiteExitCueRealSeconds', 'tuning.roommates', 'positive');

  // doors (Milestone 4)
  const doors = assertObject(root.doors, 'tuning.doors');
  assertNoUnknownKeys(doors, ['defaultSuiteDoorState'], 'tuning.doors');
  const suiteDoorDefault = assertString(doors, 'defaultSuiteDoorState', 'tuning.doors');
  if (
    suiteDoorDefault !== 'closed' &&
    suiteDoorDefault !== 'open' &&
    suiteDoorDefault !== 'unlocked'
  ) {
    throw new Error(
      `Config validation failed: "tuning.doors.defaultSuiteDoorState" must be closed, open, or unlocked (got "${suiteDoorDefault}").`
    );
  }

  // windows (Milestone 4)
  const windows = assertObject(root.windows, 'tuning.windows');
  assertNoUnknownKeys(
    windows,
    ['defaultDormWindowState', 'defaultCommonRoomWindowState'],
    'tuning.windows'
  );
  for (const winKey of ['defaultDormWindowState', 'defaultCommonRoomWindowState'] as const) {
    const winVal = assertString(windows, winKey, 'tuning.windows');
    if (winVal !== 'open' && winVal !== 'locked' && winVal !== 'unraveling') {
      throw new Error(
        `Config validation failed: "tuning.windows.${winKey}" must be open, locked, or unraveling (got "${winVal}").`
      );
    }
  }

  // screams
  const screams = assertObject(root.screams, 'tuning.screams');
  assertNoUnknownKeys(
    screams,
    ['totalBudget', 'gameOverOnAttempt', 'successCurvePercent', 'roommateWakeDurationInGameMinutes'],
    'tuning.screams'
  );
  assertNumber(screams, 'totalBudget', 'tuning.screams', 'positiveInt');
  assertNumber(screams, 'gameOverOnAttempt', 'tuning.screams', 'positiveInt');
  assertNumber(screams, 'roommateWakeDurationInGameMinutes', 'tuning.screams', 'positive');
  const expectedNights = (root.time as Record<string, unknown>).totalNights;
  if (
    !Array.isArray(screams.successCurvePercent) ||
    screams.successCurvePercent.length !== expectedNights ||
    !screams.successCurvePercent.every(
      (entry) => typeof entry === 'number' && Number.isFinite(entry) && entry >= 0 && entry <= 100
    )
  ) {
    throw new Error(
      `Config validation failed: "tuning.screams.successCurvePercent" must be an array of ${String(expectedNights)} percentages (0..100).`
    );
  }

  // entities
  const entities = assertObject(root.entities, 'tuning.entities');
  assertNoUnknownKeys(
    entities,
    ['quickTimeWindowRealSeconds', 'bed', 'stalker', 'reaper', 'knocker'],
    'tuning.entities'
  );
  assertNumber(entities, 'quickTimeWindowRealSeconds', 'tuning.entities', 'positive');

  // entities.bed (Milestone 5: G5-2)
  const bed = assertObject(entities.bed, 'tuning.entities.bed');
  assertNoUnknownKeys(
    bed,
    [
      'startNight',
      'section',
      'checkTimesInGameMinutes',
      'spawnChancePercent',
      'cooldownInGameMinutes',
      'quickTime',
    ],
    'tuning.entities.bed'
  );
  assertNumber(bed, 'startNight', 'tuning.entities.bed', 'positiveInt');
  const bedSection = assertString(bed, 'section', 'tuning.entities.bed')!;
  if (bedSection.trim().length === 0) {
    throw new Error('Config validation failed: "tuning.entities.bed.section" must be non-empty.');
  }
  assertIntArray(
    bed,
    'checkTimesInGameMinutes',
    'tuning.entities.bed',
    0,
    nightDurationInGameMinutes
  );
  assertNumber(bed, 'spawnChancePercent', 'tuning.entities.bed', 'percent');
  assertNumber(bed, 'cooldownInGameMinutes', 'tuning.entities.bed', 'nonNegativeInt');

  const bedQuickTime = assertObject(bed.quickTime, 'tuning.entities.bed.quickTime');
  assertNoUnknownKeys(
    bedQuickTime,
    ['pressesRequired', 'windowRealSeconds'],
    'tuning.entities.bed.quickTime'
  );
  assertNumber(bedQuickTime, 'pressesRequired', 'tuning.entities.bed.quickTime', 'positiveInt');
  assertNumber(bedQuickTime, 'windowRealSeconds', 'tuning.entities.bed.quickTime', 'positive');

  const stalker = assertObject(entities.stalker, 'tuning.entities.stalker');
  assertNoUnknownKeys(
    stalker,
    [
      'startNight',
      'spawnCheckIntervalInGameHours',
      'spawnChanceBasePercent',
      'maxHitsBeforeGameOver',
      'quickTimePresses',
    ],
    'tuning.entities.stalker'
  );
  assertNumber(stalker, 'startNight', 'tuning.entities.stalker', 'positiveInt');
  assertNumber(stalker, 'spawnCheckIntervalInGameHours', 'tuning.entities.stalker', 'positive');
  assertNumber(stalker, 'spawnChanceBasePercent', 'tuning.entities.stalker', 'percent');
  assertNumber(stalker, 'maxHitsBeforeGameOver', 'tuning.entities.stalker', 'positiveInt');
  assertNumber(stalker, 'quickTimePresses', 'tuning.entities.stalker', 'positiveInt');

  const reaper = assertObject(entities.reaper, 'tuning.entities.reaper');
  assertNoUnknownKeys(
    reaper,
    [
      'startNight',
      'spawnCheckIntervalInGameHours',
      'spawnChanceBasePercent',
      'crouchSpeedMultiplier',
      'walkingAlarmFadeRealSeconds',
      'suiteDoorUnlockChancePercent',
      'disguiseSpeed',
    ],
    'tuning.entities.reaper'
  );
  assertNumber(reaper, 'startNight', 'tuning.entities.reaper', 'positiveInt');
  assertNumber(reaper, 'spawnCheckIntervalInGameHours', 'tuning.entities.reaper', 'positive');
  assertNumber(reaper, 'spawnChanceBasePercent', 'tuning.entities.reaper', 'percent');
  assertNumber(reaper, 'crouchSpeedMultiplier', 'tuning.entities.reaper', 'positive');
  assertNumber(reaper, 'walkingAlarmFadeRealSeconds', 'tuning.entities.reaper', 'positive');
  assertNumber(reaper, 'suiteDoorUnlockChancePercent', 'tuning.entities.reaper', 'percent');
  assertNumber(reaper, 'disguiseSpeed', 'tuning.entities.reaper', 'positive', true);

  const knocker = assertObject(entities.knocker, 'tuning.entities.knocker');
  assertNoUnknownKeys(
    knocker,
    [
      'startNight',
      'enterStartNight',
      'night1AllowedWindowSections',
      'spawnCheckIntervalInGameHours',
      'spawnChanceBasePercent',
      'warningPhaseRealSeconds',
      'unravelingQuickTimePresses',
      'windowOpeningStartNight',
      'windowOpeningSpeed',
    ],
    'tuning.entities.knocker'
  );
  assertNumber(knocker, 'startNight', 'tuning.entities.knocker', 'positiveInt');
  assertNumber(knocker, 'enterStartNight', 'tuning.entities.knocker', 'positiveInt');
  const night1AllowedWindowSections = knocker.night1AllowedWindowSections;
  if (
    !Array.isArray(night1AllowedWindowSections) ||
    night1AllowedWindowSections.length === 0 ||
    night1AllowedWindowSections.some((s) => typeof s !== 'string' || s.trim().length === 0)
  ) {
    throw new Error(
      'Config validation failed: "tuning.entities.knocker.night1AllowedWindowSections" must be a non-empty array of non-empty strings.'
    );
  }
  assertNumber(knocker, 'spawnCheckIntervalInGameHours', 'tuning.entities.knocker', 'positive');
  assertNumber(knocker, 'spawnChanceBasePercent', 'tuning.entities.knocker', 'percent');
  assertNumber(knocker, 'warningPhaseRealSeconds', 'tuning.entities.knocker', 'positive');
  assertNumber(knocker, 'unravelingQuickTimePresses', 'tuning.entities.knocker', 'positiveInt');
  assertNumber(knocker, 'windowOpeningStartNight', 'tuning.entities.knocker', 'positiveInt', true);
  assertNumber(knocker, 'windowOpeningSpeed', 'tuning.entities.knocker', 'positive', true);

  // ventilation
  const ventilation = assertObject(root.ventilation, 'tuning.ventilation');
  assertNoUnknownKeys(
    ventilation,
    [
      'freshAirIntervalInGameHours',
      'openDurationInGameMinutes',
      'openDurationRealSeconds',
      'blurRecoveryRate',
      'sections',
      'recoveryRealSeconds',
      'sanityRestoredOnRecovery',
    ],
    'tuning.ventilation'
  );
  assertNumber(ventilation, 'freshAirIntervalInGameHours', 'tuning.ventilation', 'positive');
  assertNumber(ventilation, 'openDurationInGameMinutes', 'tuning.ventilation', 'positive');
  assertNumber(ventilation, 'openDurationRealSeconds', 'tuning.ventilation', 'positive');
  assertNumber(ventilation, 'blurRecoveryRate', 'tuning.ventilation', 'positive', true);
  if (!Array.isArray(ventilation.sections) || ventilation.sections.length === 0) {
    throw new Error('Config validation failed: "tuning.ventilation.sections" must be a non-empty array.');
  }
  for (let i = 0; i < ventilation.sections.length; i += 1) {
    if (typeof ventilation.sections[i] !== 'string' || ventilation.sections[i].trim() === '') {
      throw new Error(
        `Config validation failed: "tuning.ventilation.sections[${i}]" must be a non-empty string.`
      );
    }
  }
  assertNumber(ventilation, 'recoveryRealSeconds', 'tuning.ventilation', 'positive');
  assertNumber(ventilation, 'sanityRestoredOnRecovery', 'tuning.ventilation', 'positive');

  // hallucinations
  const hallucinations = assertObject(root.hallucinations, 'tuning.hallucinations');
  assertNoUnknownKeys(hallucinations, ['maxBlurPx', 'pulseRateHz'], 'tuning.hallucinations');
  assertNumber(hallucinations, 'maxBlurPx', 'tuning.hallucinations', 'nonNegative');
  assertNumber(hallucinations, 'pulseRateHz', 'tuning.hallucinations', 'positive');

  // audio
  const audio = assertObject(root.audio, 'tuning.audio');
  assertNoUnknownKeys(audio, ['enabledByDefault', 'masterVolume'], 'tuning.audio');
  assertBoolean(audio, 'enabledByDefault', 'tuning.audio');
  const masterVolume = assertNumber(audio, 'masterVolume', 'tuning.audio', 'nonNegative')!;
  if (masterVolume > 1) {
    throw new Error('Config validation failed: "tuning.audio.masterVolume" must be <= 1.');
  }

  // lights
  const lights = assertObject(root.lights, 'tuning.lights');
  assertNoUnknownKeys(
    lights,
    [
      'budgetRealMinutesPerNight',
      'budgetInGameMinutesPerNight',
      'budgetRealSecondsPerNight',
    ],
    'tuning.lights'
  );
  assertNumber(lights, 'budgetRealMinutesPerNight', 'tuning.lights', 'positive');
  assertNumber(lights, 'budgetInGameMinutesPerNight', 'tuning.lights', 'positive');
  assertNumber(lights, 'budgetRealSecondsPerNight', 'tuning.lights', 'positive');

  // ra
  const ra = assertObject(root.ra, 'tuning.ra');
  assertNoUnknownKeys(
    ra,
    [
      'startNight',
      'visitChancePercentPerHour',
      'visitStartHour',
      'knockCount',
      'refusalCap',
      'responseWindowRealSeconds',
      'disguiseChancePercent',
    ],
    'tuning.ra'
  );
  assertNumber(ra, 'startNight', 'tuning.ra', 'positiveInt');
  assertNumber(ra, 'visitChancePercentPerHour', 'tuning.ra', 'percent');
  assertNumber(ra, 'visitStartHour', 'tuning.ra', 'hour');
  assertNumber(ra, 'knockCount', 'tuning.ra', 'positiveInt');
  assertNumber(ra, 'refusalCap', 'tuning.ra', 'positiveInt');
  assertNumber(ra, 'responseWindowRealSeconds', 'tuning.ra', 'positive');
  assertNumber(ra, 'disguiseChancePercent', 'tuning.ra', 'percent');

  // footsteps
  const footsteps = assertObject(root.footsteps, 'tuning.footsteps');
  assertNoUnknownKeys(
    footsteps,
    ['cueDurationRealSeconds', 'adjacentHearingRange', 'crouchSuppressesPlayerFootsteps'],
    'tuning.footsteps'
  );
  assertNumber(footsteps, 'cueDurationRealSeconds', 'tuning.footsteps', 'positive');
  assertNumber(footsteps, 'adjacentHearingRange', 'tuning.footsteps', 'positiveInt');
  assertBoolean(footsteps, 'crouchSuppressesPlayerFootsteps', 'tuning.footsteps');

  // progression
  const progression = assertObject(root.progression, 'tuning.progression');
  assertNoUnknownKeys(
    progression,
    ['resetSanityOnCheckpointResume', 'gradeThresholds'],
    'tuning.progression'
  );
  assertBoolean(progression, 'resetSanityOnCheckpointResume', 'tuning.progression');
  const gradeThresholds = assertObject(
    progression.gradeThresholds,
    'tuning.progression.gradeThresholds'
  );
  assertNoUnknownKeys(
    gradeThresholds,
    ['A', 'B', 'C', 'D'],
    'tuning.progression.gradeThresholds'
  );
  const aThreshold = assertNumber(
    gradeThresholds,
    'A',
    'tuning.progression.gradeThresholds',
    'percent'
  )!;
  const bThreshold = assertNumber(
    gradeThresholds,
    'B',
    'tuning.progression.gradeThresholds',
    'percent'
  )!;
  const cThreshold = assertNumber(
    gradeThresholds,
    'C',
    'tuning.progression.gradeThresholds',
    'percent'
  )!;
  const dThreshold = assertNumber(
    gradeThresholds,
    'D',
    'tuning.progression.gradeThresholds',
    'percent'
  )!;
  if (!(aThreshold > bThreshold && bThreshold > cThreshold && cThreshold > dThreshold)) {
    throw new Error(
      'Config validation failed: "tuning.progression.gradeThresholds" must satisfy A > B > C > D.'
    );
  }

  return root as unknown as TuningConfig;
}

export function validateSections(raw: unknown): SectionsConfig {
  const root = assertObject(raw, 'sections');
  assertNoUnknownKeys(root, ['sections'], 'sections');

  if (!Array.isArray(root.sections) || root.sections.length === 0) {
    throw new Error('Config validation failed: "sections.sections" must be a non-empty array.');
  }

  const byId = new Map<string, SectionNode>();

  root.sections.forEach((entry, idx) => {
    const path = `sections.sections[${idx}]`;
    const nodeObj = assertObject(entry, path);
    assertNoUnknownKeys(nodeObj, ['id', 'label', 'playerAccessible', 'adjacent', 'layout'], path);

    const id = assertString(nodeObj, 'id', path);
    const label = assertString(nodeObj, 'label', path);
    const playerAccessible = assertBoolean(nodeObj, 'playerAccessible', path);
    const adjacent = assertStringArray(nodeObj, 'adjacent', path);

    const layoutObj = assertObject(nodeObj.layout, `${path}.layout`);
    assertNoUnknownKeys(layoutObj, ['x', 'y', 'width', 'height'], `${path}.layout`);
    const x = assertNumber(layoutObj, 'x', `${path}.layout`, 'nonNegative')!;
    const y = assertNumber(layoutObj, 'y', `${path}.layout`, 'nonNegative')!;
    const width = assertNumber(layoutObj, 'width', `${path}.layout`, 'positive')!;
    const height = assertNumber(layoutObj, 'height', `${path}.layout`, 'positive')!;

    if (!id || !/^[a-z0-9-]+$/.test(id)) {
      throw new Error(
        `Config validation failed: "${path}.id" must be lowercase and hyphenated (got "${id}").`
      );
    }
    if (!label || label.trim().length === 0) {
      throw new Error(`Config validation failed: "${path}.label" must be a non-empty string.`);
    }
    if (byId.has(id)) {
      throw new Error(`Config validation failed: duplicate section id "${id}".`);
    }

    byId.set(id, {
      id,
      label,
      playerAccessible,
      adjacent,
      layout: { x, y, width, height },
    });
  });

  for (const node of byId.values()) {
    for (const neighborId of node.adjacent) {
      const neighbor = byId.get(neighborId);
      if (!neighbor) {
        throw new Error(
          `Config validation failed: section "${node.id}" lists unknown adjacent section "${neighborId}".`
        );
      }
      if (!neighbor.adjacent.includes(node.id)) {
        throw new Error(
          `Config validation failed: asymmetric adjacency between "${node.id}" and "${neighborId}".`
        );
      }
    }
  }

  return { sections: [...byId.values()] };
}

export function validateText(raw: unknown): TextConfig {
  const root = assertObject(raw, 'text');
  assertNoUnknownKeys(root, ['lines', 'endings', 'characters', 'essay'], 'text');

  const lines = assertObject(root.lines, 'text.lines');
  assertNoUnknownKeys(lines, ['characterExamples'], 'text.lines');
  assertStringArray(lines, 'characterExamples', 'text.lines');

  const endings = assertObject(root.endings, 'text.endings');
  assertNoUnknownKeys(endings, ['hospital', 'finish'], 'text.endings');
  const finishText = assertString(endings, 'finish', 'text.endings')!;
  if (finishText.trim().length === 0) {
    throw new Error('Config validation failed: "text.endings.finish" must be non-empty.');
  }

  const hospital = assertObject(endings.hospital, 'text.endings.hospital');
  assertNoUnknownKeys(
    hospital,
    ['bed', 'reaper', 'knocker', 'stalker', 'ra', 'question'],
    'text.endings.hospital'
  );
  const bedEnding = assertString(hospital, 'bed', 'text.endings.hospital')!;
  if (bedEnding.trim().length === 0) {
    throw new Error('Config validation failed: "text.endings.hospital.bed" must be non-empty.');
  }
  assertString(hospital, 'reaper', 'text.endings.hospital');
  assertString(hospital, 'knocker', 'text.endings.hospital');
  assertString(hospital, 'stalker', 'text.endings.hospital');
  assertString(hospital, 'ra', 'text.endings.hospital');
  assertString(hospital, 'question', 'text.endings.hospital', true);

  const characters = assertObject(root.characters, 'text.characters');
  assertNoUnknownKeys(characters, ['player'], 'text.characters');

  const player = assertObject(characters.player, 'text.characters.player');
  assertNoUnknownKeys(player, ['quotaLines'], 'text.characters.player');
  assertStringArray(player, 'quotaLines', 'text.characters.player');

  const essay = assertObject(root.essay, 'text.essay');
  assertNoUnknownKeys(essay, ['corpus'], 'text.essay');
  const corpus = assertStringArray(essay, 'corpus', 'text.essay');
  if (corpus.length === 0 || corpus.some((line) => line.trim().length === 0)) {
    throw new Error('Config validation failed: "text.essay.corpus" must be non-empty strings.');
  }

  return root as unknown as TextConfig;
}

export function loadConfig(raw: {
  tuning: unknown;
  sections: unknown;
  text: unknown;
}): GameConfig {
  const tuning = validateTuning(raw.tuning);
  const sections = validateSections(raw.sections);
  const text = validateText(raw.text);

  if (!sections.sections.some((s) => s.id === tuning.player.startSection)) {
    throw new Error(
      `Config validation failed: "tuning.player.startSection" ("${tuning.player.startSection}") does not match any section id.`
    );
  }

  if (!sections.sections.some((s) => s.id === tuning.entities.bed.section)) {
    throw new Error(
      `Config validation failed: "tuning.entities.bed.section" ("${tuning.entities.bed.section}") does not match any section id.`
    );
  }

  for (const sectionId of tuning.entities.knocker.night1AllowedWindowSections) {
    if (!sections.sections.some((s) => s.id === sectionId)) {
      throw new Error(
        `Config validation failed: "tuning.entities.knocker.night1AllowedWindowSections" contains unknown section id "${sectionId}".`
      );
    }
  }

  return { tuning, sections, text };
}

export const config: GameConfig = loadConfig({
  tuning: rawTuning,
  sections: rawSections,
  text: rawText,
});