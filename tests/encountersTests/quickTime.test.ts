import { describe, expect, it } from 'vitest';
import { createEventBus } from '../../src/core/events';
import { createQuickTimeController } from '../../src/encounters/quickTime';

describe('G5-8 & G5-11: Quick-time event controller', () => {
  it('succeeds when 8 presses occur inside the 3-second real-time window', () => {
    const events = createEventBus();
    const qt = createQuickTimeController(events);

    const log: string[] = [];
    events.on('quickTimeStarted', (p) =>
      log.push(`start:${p.entityId}:${p.pressesRequired}:${p.windowRealSeconds}`)
    );
    events.on('quickTimePressed', (p) => log.push(`press:${p.presses}/${p.pressesRequired}`));
    events.on('quickTimeEnded', (p) => log.push(`end:${p.result}:${p.presses}`));

    let outcome: 'succeeded' | 'failed' | null = null;
    qt.start({
      entityId: 'bed',
      pressesRequired: 8,
      windowRealSeconds: 3,
      onSuccess: () => {
        outcome = 'succeeded';
      },
      onFailure: () => {
        outcome = 'failed';
      },
    });

    for (let i = 0; i < 7; i += 1) {
      qt.tick(0.35);
      expect(qt.press()).toBe(true);
    }
    expect(qt.isActive()).toBe(true);

    expect(qt.press()).toBe(true);
    expect(qt.isActive()).toBe(false);
    expect(outcome).toBe('succeeded');
    expect(log[0]).toBe('start:bed:8:3');
    expect(log[log.length - 1]).toBe('end:succeeded:8');
  });

  it('fails when only 7 presses occur before the 3-second window expires', () => {
    const events = createEventBus();
    const qt = createQuickTimeController(events);

    let outcome: 'succeeded' | 'failed' | null = null;
    qt.start({
      entityId: 'bed',
      pressesRequired: 8,
      windowRealSeconds: 3,
      onSuccess: () => {
        outcome = 'succeeded';
      },
      onFailure: () => {
        outcome = 'failed';
      },
    });

    for (let i = 0; i < 7; i += 1) {
      qt.press();
    }
    qt.tick(2.9);
    expect(qt.isActive()).toBe(true);

    qt.tick(0.1);
    expect(qt.isActive()).toBe(false);
    expect(outcome).toBe('failed');
  });

  it('fails immediately on timer expiry with zero presses', () => {
    const events = createEventBus();
    const qt = createQuickTimeController(events);

    let failedCount = 0;
    qt.start({
      entityId: 'bed',
      pressesRequired: 8,
      windowRealSeconds: 3,
      onSuccess: () => {},
      onFailure: () => {
        failedCount += 1;
      },
    });

    qt.tick(3.0);
    expect(failedCount).toBe(1);
    expect(qt.isActive()).toBe(false);
    expect(qt.press()).toBe(false);
  });

  it('uses the configured real-second window length rather than hardcoded durations', () => {
    const events = createEventBus();
    const qt = createQuickTimeController(events);

    let outcome: 'succeeded' | 'failed' | null = null;
    qt.start({
      entityId: 'bed',
      pressesRequired: 4,
      windowRealSeconds: 5,
      onSuccess: () => {
        outcome = 'succeeded';
      },
      onFailure: () => {
        outcome = 'failed';
      },
    });

    // At 3.0s elapsed, a 5-second window is still active
    qt.tick(3.0);
    expect(qt.isActive()).toBe(true);
    expect(outcome).toBeNull();

    // At 5.0s elapsed, it expires and fails
    qt.tick(2.0);
    expect(qt.isActive()).toBe(false);
    expect(outcome).toBe('failed');
  });
});