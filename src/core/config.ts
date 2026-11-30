import rawTuning from '../../config/tuning.json';
import rawSections from '../../config/sections.json';
import rawText from '../../config/text.json';

export type GameMode = 'single' | 'double' | 'triple';

export interface ModeConfig {
  essayWords: number;
  roommateCount: number;
  screamsAllowed: boolean;
  // Assumed in design spec: single 23 (unrestricted), double 1, triple 3
  waterRefillStartHour: number;
  roommateSleepHour?: number;
  mistakePenalty: number;
  payoffBonus: number | null;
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
    // TODO(refine): Spec states -20 sanity, no price or mechanical effect wired yet.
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
      // TODO(refine): Spec says "(10 seconds)" without specifying real vs. in-game; treated as in-game seconds.
      dormWaterPourInGameSeconds: number;
      // TODO(refine): Spec does not specify how many bottle drinks one ramen consumes; defaulted to 1.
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
    // TODO(refine): Starting balance is unspecified in design spec; defaulted to 100 so shop is testable on load.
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
  screams: {
    totalBudget: number;
    gameOverOnAttempt: number;
    successCurvePercent: number[];
    roommateWakeDurationInGameMinutes: number;
  };
  entities: {
    quickTimeWindowRealSeconds: number;
    bed: {
      startNight: number;
      spawnCheckIntervalInGameHours: number;
      spawnCheckStartHour: number;
      spawnChancePercent: number;
      cooldownInGameHours: number;
      quickTimePresses: number;
    };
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
  };
  lights: {
    budgetRealMinutesPerNight: number;
    budgetInGameMinutesPerNight: number;
    budgetRealSecondsPerNight: number;
  };
  ra: {
    visitChancePercentPerHour: number;
    visitStartHour: number;
    knockCount: number;
    refusalCap: number;
  };
}

export interface SectionNode {
  id: string;
  label: string;
  adjacent: string[];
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
      question: string | null;
    };
    finish: string | null;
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
  | 'nonNegativeInt'
  | 'positiveInt'
  | 'probability'
  | 'percent'
  | 'hour';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function assertObject(value: unknown, path: string): Record<string, unknown> {
  if (!isRecord(value)) {
    throw new Error(`Config validation failed: expected object at "${path}".`);
  }
  return value;
}

function assertNoUnknownKeys(
  obj: Record<string, unknown>,
  allowedKeys: readonly string[],
  path: string
): void {
  const allowed = new Set(allowedKeys);
  for (const key of Object.keys(obj)) {
    if (!allowed.has(key)) {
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
    if (nullable) return null;
    throw new Error(`Config validation failed: "${fullPath}" cannot be null.`);
  }
  if (typeof value !== 'number' || Number.isNaN(value) || !Number.isFinite(value)) {
    throw new Error(`Config validation failed: "${fullPath}" must be a finite number.`);
  }

  switch (rule) {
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
    case 'nonNegativeInt':
      if (!Number.isInteger(value) || value < 0) {
        throw new Error(
          `Config validation failed: "${fullPath}" must be a non-negative integer (got ${value}).`
        );
      }
      break;
    case 'positiveInt':
      if (!Number.isInteger(value) || value <= 0) {
        throw new Error(
          `Config validation failed: "${fullPath}" must be a positive integer (got ${value}).`
        );
      }
      break;
    case 'probability':
      if (value < 0 || value > 1) {
        throw new Error(
          `Config validation failed: "${fullPath}" must be in [0, 1] (got ${value}).`
        );
      }
      break;
    case 'percent':
      if (value < 0 || value > 100) {
        throw new Error(
          `Config validation failed: "${fullPath}" must be in [0, 100] (got ${value}).`
        );
      }
      break;
    case 'hour':
      if (!Number.isInteger(value) || value < 0 || value > 23) {
        throw new Error(
          `Config validation failed: "${fullPath}" must be an integer hour in [0, 23] (got ${value}).`
        );
      }
      break;
    case 'number':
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
    throw new Error(`Config validation failed: "${fullPath}" must be a boolean.`);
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
    if (nullable) return null;
    throw new Error(`Config validation failed: "${fullPath}" cannot be null.`);
  }
  if (typeof value !== 'string') {
    throw new Error(`Config validation failed: "${fullPath}" must be a string.`);
  }
  return value;
}

function assertStringArray(
  obj: Record<string, unknown>,
  key: string,
  path: string,
  nonEmpty = false
): string[] {
  const fullPath = `${path}.${key}`;
  if (!(key in obj)) {
    throw new Error(`Config validation failed: missing required key "${fullPath}".`);
  }
  const value = obj[key];
  if (!Array.isArray(value) || value.some((item) => typeof item !== 'string')) {
    throw new Error(`Config validation failed: "${fullPath}" must be an array of strings.`);
  }
  if (nonEmpty && value.length === 0) {
    throw new Error(`Config validation failed: "${fullPath}" must be a non-empty array.`);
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
      'screams',
      'entities',
      'ventilation',
      'lights',
      'ra',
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
  assertNumber(time, 'nightDurationInGameMinutes', 'tuning.time', 'positiveInt');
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
  assertNumber(sanity, 'max', 'tuning.sanity', 'positiveInt');
  assertNumber(sanity, 'min', 'tuning.sanity', 'nonNegativeInt');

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
  assertNoUnknownKeys(
    essay,
    ['turnInHour', 'skipCooldownGameMinutes', 'gradeMax'],
    'tuning.essay'
  );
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
            'mistakePenalty',
            'roommateCount',
            'screamsAllowed',
            'waterRefillStartHour',
            'payoffBonus',
          ]
        : [
            'essayWords',
            'mistakePenalty',
            'roommateCount',
            'screamsAllowed',
            'waterRefillStartHour',
            'roommateSleepHour',
            'payoffBonus',
          ];
    assertNoUnknownKeys(modeObj, allowedKeys, modePath);
    assertNumber(modeObj, 'essayWords', modePath, 'positiveInt');
    assertNumber(modeObj, 'mistakePenalty', modePath, 'nonNegativeInt');
    assertNumber(modeObj, 'roommateCount', modePath, 'nonNegativeInt');
    assertBoolean(modeObj, 'screamsAllowed', modePath);
    assertNumber(modeObj, 'waterRefillStartHour', modePath, 'hour');
    if (modeName !== 'single' || 'roommateSleepHour' in modeObj) {
      assertNumber(modeObj, 'roommateSleepHour', modePath, 'hour');
    }
    assertNumber(modeObj, 'payoffBonus', modePath, 'number', true);
  }

  // screams
  const screams = assertObject(root.screams, 'tuning.screams');
  assertNoUnknownKeys(
    screams,
    [
      'totalBudget',
      'gameOverOnAttempt',
      'successCurvePercent',
      'roommateWakeDurationInGameMinutes',
    ],
    'tuning.screams'
  );
  assertNumber(screams, 'totalBudget', 'tuning.screams', 'nonNegativeInt');
  assertNumber(screams, 'gameOverOnAttempt', 'tuning.screams', 'positiveInt');
  assertNumber(screams, 'roommateWakeDurationInGameMinutes', 'tuning.screams', 'positive');

  if (!Array.isArray(screams.successCurvePercent) || screams.successCurvePercent.length === 0) {
    throw new Error(
      'Config validation failed: "tuning.screams.successCurvePercent" must be a non-empty array.'
    );
  }
  screams.successCurvePercent.forEach((val, idx) => {
    if (typeof val !== 'number' || Number.isNaN(val) || val < 0 || val > 100) {
      throw new Error(
        `Config validation failed: "tuning.screams.successCurvePercent[${idx}]" must be in [0, 100] (got ${val}).`
      );
    }
  });

  // entities
  const entities = assertObject(root.entities, 'tuning.entities');
  assertNoUnknownKeys(
    entities,
    ['quickTimeWindowRealSeconds', 'bed', 'stalker', 'reaper', 'knocker'],
    'tuning.entities'
  );
  assertNumber(entities, 'quickTimeWindowRealSeconds', 'tuning.entities', 'positive');

  const bed = assertObject(entities.bed, 'tuning.entities.bed');
  assertNoUnknownKeys(
    bed,
    [
      'startNight',
      'spawnCheckIntervalInGameHours',
      'spawnCheckStartHour',
      'spawnChancePercent',
      'cooldownInGameHours',
      'quickTimePresses',
    ],
    'tuning.entities.bed'
  );
  assertNumber(bed, 'startNight', 'tuning.entities.bed', 'positiveInt');
  assertNumber(bed, 'spawnCheckIntervalInGameHours', 'tuning.entities.bed', 'positive');
  assertNumber(bed, 'spawnCheckStartHour', 'tuning.entities.bed', 'hour');
  assertNumber(bed, 'spawnChancePercent', 'tuning.entities.bed', 'percent');
  assertNumber(bed, 'cooldownInGameHours', 'tuning.entities.bed', 'nonNegative');
  assertNumber(bed, 'quickTimePresses', 'tuning.entities.bed', 'positiveInt');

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
  assertNumber(reaper, 'crouchSpeedMultiplier', 'tuning.entities.reaper', 'probability');
  assertNumber(reaper, 'walkingAlarmFadeRealSeconds', 'tuning.entities.reaper', 'positive');
  assertNumber(reaper, 'suiteDoorUnlockChancePercent', 'tuning.entities.reaper', 'percent');
  assertNumber(reaper, 'disguiseSpeed', 'tuning.entities.reaper', 'positive', true);

  const knocker = assertObject(entities.knocker, 'tuning.entities.knocker');
  assertNoUnknownKeys(
    knocker,
    [
      'startNight',
      'enterStartNight',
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
    ],
    'tuning.ventilation'
  );
  assertNumber(ventilation, 'freshAirIntervalInGameHours', 'tuning.ventilation', 'positive');
  assertNumber(ventilation, 'openDurationInGameMinutes', 'tuning.ventilation', 'positive');
  assertNumber(ventilation, 'openDurationRealSeconds', 'tuning.ventilation', 'positive');
  assertNumber(ventilation, 'blurRecoveryRate', 'tuning.ventilation', 'positive', true);

  // lights
  const lights = assertObject(root.lights, 'tuning.lights');
  assertNoUnknownKeys(
    lights,
    ['budgetRealMinutesPerNight', 'budgetInGameMinutesPerNight', 'budgetRealSecondsPerNight'],
    'tuning.lights'
  );
  assertNumber(lights, 'budgetRealMinutesPerNight', 'tuning.lights', 'positive');
  assertNumber(lights, 'budgetInGameMinutesPerNight', 'tuning.lights', 'positive');
  assertNumber(lights, 'budgetRealSecondsPerNight', 'tuning.lights', 'positive');

  // ra
  const ra = assertObject(root.ra, 'tuning.ra');
  assertNoUnknownKeys(
    ra,
    ['visitChancePercentPerHour', 'visitStartHour', 'knockCount', 'refusalCap'],
    'tuning.ra'
  );
  assertNumber(ra, 'visitChancePercentPerHour', 'tuning.ra', 'percent');
  assertNumber(ra, 'visitStartHour', 'tuning.ra', 'hour');
  assertNumber(ra, 'knockCount', 'tuning.ra', 'positiveInt');
  assertNumber(ra, 'refusalCap', 'tuning.ra', 'nonNegativeInt');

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
    assertNoUnknownKeys(nodeObj, ['id', 'label', 'adjacent'], path);

    const id = assertString(nodeObj, 'id', path);
    const label = assertString(nodeObj, 'label', path);
    const adjacent = assertStringArray(nodeObj, 'adjacent', path);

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

    byId.set(id, { id, label, adjacent });
  });

  for (const node of byId.values()) {
    for (const neighborId of node.adjacent) {
      const neighbor = byId.get(neighborId);
      if (!neighbor) {
        throw new Error(
          `Config validation failed: section "${node.id}" references unknown adjacent section "${neighborId}".`
        );
      }
      if (!neighbor.adjacent.includes(node.id)) {
        throw new Error(
          `Config validation failed: asymmetric adjacency between "${node.id}" and "${neighborId}".`
        );
      }
    }
  }

  return root as unknown as SectionsConfig;
}

export function validateText(raw: unknown): TextConfig {
  const root = assertObject(raw, 'text');
  assertNoUnknownKeys(root, ['lines', 'endings', 'characters', 'essay'], 'text');

  const lines = assertObject(root.lines, 'text.lines');
  assertNoUnknownKeys(lines, ['characterExamples'], 'text.lines');
  assertStringArray(lines, 'characterExamples', 'text.lines');

  const endings = assertObject(root.endings, 'text.endings');
  assertNoUnknownKeys(endings, ['hospital', 'finish'], 'text.endings');
  assertString(endings, 'finish', 'text.endings', true);

  const hospital = assertObject(endings.hospital, 'text.endings.hospital');
  assertNoUnknownKeys(
    hospital,
    ['bed', 'reaper', 'knocker', 'stalker', 'question'],
    'text.endings.hospital'
  );
  assertString(hospital, 'bed', 'text.endings.hospital');
  assertString(hospital, 'reaper', 'text.endings.hospital');
  assertString(hospital, 'knocker', 'text.endings.hospital');
  assertString(hospital, 'stalker', 'text.endings.hospital');
  assertString(hospital, 'question', 'text.endings.hospital', true);

  const characters = assertObject(root.characters, 'text.characters');
  assertNoUnknownKeys(characters, ['player'], 'text.characters');

  const player = assertObject(characters.player, 'text.characters.player');
  assertNoUnknownKeys(player, ['quotaLines'], 'text.characters.player');
  assertStringArray(player, 'quotaLines', 'text.characters.player');

  const essay = assertObject(root.essay, 'text.essay');
  assertNoUnknownKeys(essay, ['corpus'], 'text.essay');
  const corpus = assertStringArray(essay, 'corpus', 'text.essay', true);
  corpus.forEach((sentence, idx) => {
    if (sentence.trim().length === 0) {
      throw new Error(`Config validation failed: "text.essay.corpus[${idx}]" cannot be empty.`);
    }
    if (!/^[\x20-\x7E]+$/.test(sentence)) {
      throw new Error(
        `Config validation failed: "text.essay.corpus[${idx}]" must contain printable ASCII characters only.`
      );
    }
  });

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

  if (tuning.screams.successCurvePercent.length !== tuning.time.totalNights) {
    throw new Error(
      `Config validation failed: "tuning.screams.successCurvePercent" length (${tuning.screams.successCurvePercent.length}) must match "tuning.time.totalNights" (${tuning.time.totalNights}).`
    );
  }

  return { tuning, sections, text };
}

export const config: GameConfig = loadConfig({
  tuning: rawTuning,
  sections: rawSections,
  text: rawText,
});