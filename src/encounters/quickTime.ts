import {
  gameEvents as defaultEvents,
  type EntityId,
  type EventBus,
  type QuickTimeOutcome,
} from '../core/events';

const EXPIRY_EPSILON = 1e-9;

export interface QuickTimeConfig {
  entityId: EntityId;
  pressesRequired: number;
  windowRealSeconds: number;
  onSuccess: () => void;
  onFailure: () => void;
}

export interface QuickTimeSnapshot {
  active: boolean;
  entityId: EntityId | null;
  presses: number;
  pressesRequired: number;
  remainingRealSeconds: number;
  windowRealSeconds: number;
}

export interface QuickTimeController {
  isActive(): boolean;
  getSnapshot(): QuickTimeSnapshot;
  start(options: QuickTimeConfig): boolean;
  press(): boolean;
  tick(deltaRealSeconds: number): void;
  cancel(): void;
}

export function createQuickTimeController(
  events: EventBus = defaultEvents
): QuickTimeController {
  let activeConfig: QuickTimeConfig | null = null;
  let presses = 0;
  let remainingRealSeconds = 0;

  const finish = (result: QuickTimeOutcome): void => {
    if (!activeConfig) {
      return;
    }
    const finished = activeConfig;
    const finalPresses = presses;

    activeConfig = null;
    presses = 0;
    remainingRealSeconds = 0;

    events.emit('quickTimeEnded', {
      entityId: finished.entityId,
      result,
      presses: finalPresses,
      pressesRequired: finished.pressesRequired,
    });

    if (result === 'succeeded') {
      finished.onSuccess();
    } else {
      finished.onFailure();
    }
  };

  return {
    isActive(): boolean {
      return activeConfig !== null;
    },

    getSnapshot(): QuickTimeSnapshot {
      if (!activeConfig) {
        return {
          active: false,
          entityId: null,
          presses: 0,
          pressesRequired: 0,
          remainingRealSeconds: 0,
          windowRealSeconds: 0,
        };
      }

      return {
        active: true,
        entityId: activeConfig.entityId,
        presses,
        pressesRequired: activeConfig.pressesRequired,
        remainingRealSeconds: Math.max(0, remainingRealSeconds),
        windowRealSeconds: activeConfig.windowRealSeconds,
      };
    },

    start(options: QuickTimeConfig): boolean {
      if (activeConfig !== null) {
        return false;
      }
      if (!Number.isInteger(options.pressesRequired) || options.pressesRequired <= 0) {
        throw new Error(
          `quickTime pressesRequired must be a positive integer (got ${options.pressesRequired}).`
        );
      }
      if (!Number.isFinite(options.windowRealSeconds) || options.windowRealSeconds <= 0) {
        throw new Error(
          `quickTime windowRealSeconds must be positive (got ${options.windowRealSeconds}).`
        );
      }

      activeConfig = options;
      presses = 0;
      remainingRealSeconds = options.windowRealSeconds;

      events.emit('quickTimeStarted', {
        entityId: options.entityId,
        pressesRequired: options.pressesRequired,
        windowRealSeconds: options.windowRealSeconds,
      });

      return true;
    },

    press(): boolean {
      if (!activeConfig) {
        return false;
      }

      presses += 1;
      events.emit('quickTimePressed', {
        entityId: activeConfig.entityId,
        presses,
        pressesRequired: activeConfig.pressesRequired,
      });

      if (presses >= activeConfig.pressesRequired) {
        finish('succeeded');
      }

      return true;
    },

    tick(deltaRealSeconds: number): void {
      if (!activeConfig) {
        return;
      }
      if (!Number.isFinite(deltaRealSeconds) || deltaRealSeconds < 0) {
        throw new Error(
          `deltaRealSeconds must be a non-negative finite number (got ${deltaRealSeconds}).`
        );
      }
      if (deltaRealSeconds === 0) {
        return;
      }

      remainingRealSeconds -= deltaRealSeconds;
      if (remainingRealSeconds <= EXPIRY_EPSILON) {
        finish('failed');
      }
    },

    cancel(): void {
      activeConfig = null;
      presses = 0;
      remainingRealSeconds = 0;
    },
  };
}