import type { ClockBoundaryEvent, GameClock } from './clock';

export type TickHandler = (deltaRealSeconds: number) => void;
export type RenderHandler = (alpha: number) => void;
export type HourBoundaryHandler = (
  event: Extract<ClockBoundaryEvent, { type: 'hour' }>
) => void;
export type MidnightBoundaryHandler = (
  event: Extract<ClockBoundaryEvent, { type: 'midnight' }>
) => void;

export interface GameLoopOptions {
  /** Fixed simulation step in real seconds (default: 1 / 60). */
  fixedStepSeconds?: number;
  /** Maximum frame delta in real seconds to prevent spiral-of-death catch-up (default: 0.25). */
  maxFrameDeltaSeconds?: number;
}

export interface GameLoop {
  start(): void;
  stop(): void;
  pause(): void;
  resume(): void;
  isRunning(): boolean;
  isPaused(): boolean;
  onTick(handler: TickHandler): () => void;
  onHour(handler: HourBoundaryHandler): () => void;
  onMidnight(handler: MidnightBoundaryHandler): () => void;
  onRender(handler: RenderHandler): () => void;
}

const DEFAULT_FIXED_STEP_SECONDS = 1 / 60;
const DEFAULT_MAX_FRAME_DELTA_SECONDS = 0.25;

/**
 * Event order within one simulation step:
 *   1. clock.tick() advances in-game time.
 *   2. Hour and midnight listeners run for boundaries crossed in that step.
 *   3. Tick listeners run with the step's delta.
 *
 * So a boundary listener sees state from before this step's tick handlers.
 * Systems that read on the hour (e.g. the reaper in Milestone 6) rely on this.
 * Changing the order is a semantic change: update this comment and their tests.
 *
 * A throwing handler is logged and skipped. It never stops the loop, so one
 * broken system cannot freeze the game.
 */
export function createGameLoop(clock: GameClock, options: GameLoopOptions = {}): GameLoop {
  const fixedStepSeconds = options.fixedStepSeconds ?? DEFAULT_FIXED_STEP_SECONDS;
  const maxFrameDeltaSeconds = options.maxFrameDeltaSeconds ?? DEFAULT_MAX_FRAME_DELTA_SECONDS;

  if (!Number.isFinite(fixedStepSeconds) || fixedStepSeconds <= 0) {
    throw new Error(`fixedStepSeconds must be positive (got ${fixedStepSeconds}).`);
  }
  if (!Number.isFinite(maxFrameDeltaSeconds) || maxFrameDeltaSeconds < fixedStepSeconds) {
    throw new Error(
      `maxFrameDeltaSeconds must be >= fixedStepSeconds (got ${maxFrameDeltaSeconds}).`
    );
  }

  const tickHandlers = new Set<TickHandler>();
  const hourHandlers = new Set<HourBoundaryHandler>();
  const midnightHandlers = new Set<MidnightBoundaryHandler>();
  const renderHandlers = new Set<RenderHandler>();

  let running = false;
  let paused = false;
  let rafId: number | null = null;
  let lastTimestampMs: number | null = null;
  let accumulatorSeconds = 0;

  /** Runs one callback; a throw is logged and swallowed so the loop keeps going. */
  function guard(label: string, fn: () => void): void {
    try {
      fn();
    } catch (err) {
      console.error(`[loop] ${label} threw; continuing.`, err);
    }
  }

  function stepSimulation(dt: number): void {
    let events: ReturnType<GameClock['tick']> = [];
    guard('clock.tick', () => {
      events = clock.tick(dt);
    });

    for (const event of events) {
      if (event.type === 'hour') {
        for (const handler of hourHandlers) {
          guard('hour handler', () => handler(event));
        }
      } else if (event.type === 'midnight') {
        for (const handler of midnightHandlers) {
          guard('midnight handler', () => handler(event));
        }
      }
    }

    for (const handler of tickHandlers) {
      guard('tick handler', () => handler(dt));
    }
  }

  function frame(timestampMs: number): void {
    if (!running) {
      return;
    }

    if (lastTimestampMs === null) {
      lastTimestampMs = timestampMs;
    }

    const rawDeltaSeconds = Math.max(0, (timestampMs - lastTimestampMs) / 1000);
    lastTimestampMs = timestampMs;

    if (!paused) {
      const clampedDelta = Math.min(rawDeltaSeconds, maxFrameDeltaSeconds);
      accumulatorSeconds += clampedDelta;

      while (accumulatorSeconds >= fixedStepSeconds) {
        stepSimulation(fixedStepSeconds);
        accumulatorSeconds -= fixedStepSeconds;
      }
    }

    const alpha = paused ? 0 : accumulatorSeconds / fixedStepSeconds;
    for (const handler of renderHandlers) {
      guard('render handler', () => handler(alpha));
    }

    rafId = requestAnimationFrame(frame);
  }

  return {
    start(): void {
      if (running) {
        return;
      }
      running = true;
      paused = false;
      lastTimestampMs = null;
      accumulatorSeconds = 0;
      rafId = requestAnimationFrame(frame);
    },

    stop(): void {
      running = false;
      paused = false;
      lastTimestampMs = null;
      accumulatorSeconds = 0;
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    },

    pause(): void {
      if (!running || paused) {
        return;
      }
      paused = true;
    },

    resume(): void {
      if (!running || !paused) {
        return;
      }
      paused = false;
      lastTimestampMs = null;
    },

    isRunning(): boolean {
      return running;
    },

    isPaused(): boolean {
      return paused;
    },

    onTick(handler: TickHandler): () => void {
      tickHandlers.add(handler);
      return () => {
        tickHandlers.delete(handler);
      };
    },

    onHour(handler: HourBoundaryHandler): () => void {
      hourHandlers.add(handler);
      return () => {
        hourHandlers.delete(handler);
      };
    },

    onMidnight(handler: MidnightBoundaryHandler): () => void {
      midnightHandlers.add(handler);
      return () => {
        midnightHandlers.delete(handler);
      };
    },

    onRender(handler: RenderHandler): () => void {
      renderHandlers.add(handler);
      return () => {
        renderHandlers.delete(handler);
      };
    },
  };
}