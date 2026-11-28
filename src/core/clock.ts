import { config as defaultConfig, type GameConfig } from './config';

export type ClockBoundaryEvent =
  | { type: 'minute'; inGameMinutes: number; hour: number; minuteOfHour: number }
  | { type: 'hour'; inGameMinutes: number; hour: number }
  | { type: 'midnight'; inGameMinutes: number }
  | { type: '1am'; inGameMinutes: number }
  | { type: '3am'; inGameMinutes: number }
  | { type: '7am'; inGameMinutes: number };

export type ClockEventHandler = (event: ClockBoundaryEvent) => void;

export interface ClockTimeConfig {
  realSecondsPerInGameMinute: number;
  nightStartHour: number;
  nightDurationInGameMinutes: number;
}

/**
 * Pure conversion: real seconds -> elapsed in-game minutes.
 */
export function realSecondsToInGameMinutes(
  realSeconds: number,
  realSecondsPerInGameMinute: number = defaultConfig.tuning.time.realSecondsPerInGameMinute
): number {
  if (!Number.isFinite(realSeconds) || realSeconds < 0) {
    throw new Error(`realSeconds must be a non-negative finite number (got ${realSeconds}).`);
  }
  if (!Number.isFinite(realSecondsPerInGameMinute) || realSecondsPerInGameMinute <= 0) {
    throw new Error(
      `realSecondsPerInGameMinute must be a positive finite number (got ${realSecondsPerInGameMinute}).`
    );
  }
  return realSeconds / realSecondsPerInGameMinute;
}

/**
 * Pure conversion: elapsed in-game minutes -> real seconds.
 */
export function inGameMinutesToRealSeconds(
  inGameMinutes: number,
  realSecondsPerInGameMinute: number = defaultConfig.tuning.time.realSecondsPerInGameMinute
): number {
  if (!Number.isFinite(inGameMinutes) || inGameMinutes < 0) {
    throw new Error(`inGameMinutes must be a non-negative finite number (got ${inGameMinutes}).`);
  }
  if (!Number.isFinite(realSecondsPerInGameMinute) || realSecondsPerInGameMinute <= 0) {
    throw new Error(
      `realSecondsPerInGameMinute must be a positive finite number (got ${realSecondsPerInGameMinute}).`
    );
  }
  return inGameMinutes * realSecondsPerInGameMinute;
}

/**
 * Returns the 24-hour clock hour (0-23) for a whole number of elapsed in-game minutes since nightStartHour.
 */
export function hourAtElapsedMinutes(
  elapsedWholeMinutes: number,
  nightStartHour: number = defaultConfig.tuning.time.nightStartHour
): number {
  const hoursElapsed = Math.floor(elapsedWholeMinutes / 60);
  return (((nightStartHour + hoursElapsed) % 24) + 24) % 24;
}

/**
 * Pure boundary event computation for advancing from prevInGameMinutes to nextInGameMinutes.
 */
export function collectBoundaryEvents(
  prevInGameMinutes: number,
  nextInGameMinutes: number,
  nightStartHour: number = defaultConfig.tuning.time.nightStartHour
): ClockBoundaryEvent[] {
  const prevWhole = Math.floor(prevInGameMinutes);
  const nextWhole = Math.floor(nextInGameMinutes);

  if (nextWhole <= prevWhole) {
    return [];
  }

  const events: ClockBoundaryEvent[] = [];

  for (let m = prevWhole + 1; m <= nextWhole; m += 1) {
    const hour = hourAtElapsedMinutes(m, nightStartHour);
    const minuteOfHour = m % 60;

    events.push({
      type: 'minute',
      inGameMinutes: m,
      hour,
      minuteOfHour,
    });

    if (minuteOfHour === 0) {
      events.push({
        type: 'hour',
        inGameMinutes: m,
        hour,
      });

      if (hour === 0) {
        events.push({ type: 'midnight', inGameMinutes: m });
      } else if (hour === 1) {
        events.push({ type: '1am', inGameMinutes: m });
      } else if (hour === 3) {
        events.push({ type: '3am', inGameMinutes: m });
      } else if (hour === 7) {
        events.push({ type: '7am', inGameMinutes: m });
      }
    }
  }

  return events;
}

export interface GameClock {
  /** Advance the clock by deltaRealSeconds and emit any crossed boundary events. */
  tick(deltaRealSeconds: number): ClockBoundaryEvent[];
  /** Reset elapsed night time back to 0 (11 p.m.). */
  reset(): void;
  /** Exact elapsed in-game minutes since 11 p.m. */
  getElapsedInGameMinutes(): number;
  /** Whole elapsed in-game minutes since 11 p.m. */
  getWholeInGameMinutes(): number;
  /** Current 24-hour clock hour (0-23). */
  getCurrentHour(): number;
  /** Current minute within the hour (0-59). */
  getCurrentMinuteOfHour(): number;
  /** Whether the clock has reached or passed the end of the night (7 a.m.). */
  isNightComplete(): boolean;
}

export function createClock(
  onEvent?: ClockEventHandler,
  timeConfig: ClockTimeConfig = defaultConfig.tuning.time
): GameClock {
  const { realSecondsPerInGameMinute, nightStartHour, nightDurationInGameMinutes } = timeConfig;

  if (!Number.isFinite(realSecondsPerInGameMinute) || realSecondsPerInGameMinute <= 0) {
    throw new Error(
      `realSecondsPerInGameMinute must be positive (got ${realSecondsPerInGameMinute}).`
    );
  }
  if (!Number.isFinite(nightDurationInGameMinutes) || nightDurationInGameMinutes <= 0) {
    throw new Error(
      `nightDurationInGameMinutes must be positive (got ${nightDurationInGameMinutes}).`
    );
  }

  let elapsedInGameMinutes = 0;

  return {
    tick(deltaRealSeconds: number): ClockBoundaryEvent[] {
      if (!Number.isFinite(deltaRealSeconds) || deltaRealSeconds < 0) {
        throw new Error(
          `deltaRealSeconds must be a non-negative finite number (got ${deltaRealSeconds}).`
        );
      }

      if (deltaRealSeconds === 0 || elapsedInGameMinutes >= nightDurationInGameMinutes) {
        return [];
      }

      const deltaMinutes = realSecondsToInGameMinutes(
        deltaRealSeconds,
        realSecondsPerInGameMinute
      );
      const nextMinutes = Math.min(
        nightDurationInGameMinutes,
        elapsedInGameMinutes + deltaMinutes
      );

      const events = collectBoundaryEvents(elapsedInGameMinutes, nextMinutes, nightStartHour);
      elapsedInGameMinutes = nextMinutes;

      if (onEvent) {
        for (const event of events) {
          onEvent(event);
        }
      }

      return events;
    },

    reset(): void {
      elapsedInGameMinutes = 0;
    },

    getElapsedInGameMinutes(): number {
      return elapsedInGameMinutes;
    },

    getWholeInGameMinutes(): number {
      return Math.floor(elapsedInGameMinutes);
    },

    getCurrentHour(): number {
      return hourAtElapsedMinutes(Math.floor(elapsedInGameMinutes), nightStartHour);
    },

    getCurrentMinuteOfHour(): number {
      return Math.floor(elapsedInGameMinutes) % 60;
    },

    isNightComplete(): boolean {
      return Math.floor(elapsedInGameMinutes) >= nightDurationInGameMinutes;
    },
  };
}

/**
 * Convenience helper when passing the full validated GameConfig.
 */
export function createClockFromConfig(
  cfg: GameConfig = defaultConfig,
  onEvent?: ClockEventHandler
): GameClock {
  return createClock(onEvent, cfg.tuning.time);
}