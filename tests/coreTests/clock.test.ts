import { describe, expect, it } from 'vitest';
import {
  collectBoundaryEvents,
  createClock,
  inGameMinutesToRealSeconds,
  realSecondsToInGameMinutes,
  type ClockBoundaryEvent,
} from '../../src/core/clock';

describe('clock pure conversions', () => {
  it('converts real seconds to in-game minutes using config rate (5s = 1m)', () => {
    expect(realSecondsToInGameMinutes(0, 5)).toBe(0);
    expect(realSecondsToInGameMinutes(2.5, 5)).toBe(0.5);
    expect(realSecondsToInGameMinutes(5, 5)).toBe(1);
    expect(realSecondsToInGameMinutes(300, 5)).toBe(60);
    expect(realSecondsToInGameMinutes(2400, 5)).toBe(480);
  });

  it('converts in-game minutes to real seconds', () => {
    expect(inGameMinutesToRealSeconds(0, 5)).toBe(0);
    expect(inGameMinutesToRealSeconds(1, 5)).toBe(5);
    expect(inGameMinutesToRealSeconds(60, 5)).toBe(300);
    expect(inGameMinutesToRealSeconds(480, 5)).toBe(2400);
  });

  it('throws on invalid conversion arguments', () => {
    expect(() => realSecondsToInGameMinutes(-1, 5)).toThrowError(/non-negative/);
    expect(() => realSecondsToInGameMinutes(10, 0)).toThrowError(/positive/);
    expect(() => inGameMinutesToRealSeconds(-5, 5)).toThrowError(/non-negative/);
    expect(() => inGameMinutesToRealSeconds(5, -2)).toThrowError(/positive/);
  });
});

describe('clock boundary events', () => {
  it('emits minute, hour, midnight, 1am, 3am, and 7am events exactly once across a full night', () => {
    const emitted: ClockBoundaryEvent[] = [];
    const clock = createClock((event) => emitted.push(event), {
      realSecondsPerInGameMinute: 5,
      nightStartHour: 23,
      nightDurationInGameMinutes: 480,
    });

    // Advance 480 in-game minutes (2400 real seconds) in small sub-minute increments (1.25s = 0.25m)
    for (let i = 0; i < 1920; i += 1) {
      clock.tick(1.25);
    }

    const minuteEvents = emitted.filter((e) => e.type === 'minute');
    const hourEvents = emitted.filter((e) => e.type === 'hour');
    const midnightEvents = emitted.filter((e) => e.type === 'midnight');
    const oneAmEvents = emitted.filter((e) => e.type === '1am');
    const threeAmEvents = emitted.filter((e) => e.type === '3am');
    const sevenAmEvents = emitted.filter((e) => e.type === '7am');

    expect(minuteEvents).toHaveLength(480);
    expect(hourEvents).toHaveLength(8);
    expect(hourEvents.map((e) => (e.type === 'hour' ? e.hour : -1))).toEqual([
      0, 1, 2, 3, 4, 5, 6, 7,
    ]);

    expect(midnightEvents).toEqual([{ type: 'midnight', inGameMinutes: 60 }]);
    expect(oneAmEvents).toEqual([{ type: '1am', inGameMinutes: 120 }]);
    expect(threeAmEvents).toEqual([{ type: '3am', inGameMinutes: 240 }]);
    expect(sevenAmEvents).toEqual([{ type: '7am', inGameMinutes: 480 }]);
    expect(clock.isNightComplete()).toBe(true);
  });

  it('never fires boundary events twice when stepping right up to and across a boundary', () => {
    const emitted: ClockBoundaryEvent[] = [];
    const clock = createClock((event) => emitted.push(event), {
      realSecondsPerInGameMinute: 5,
      nightStartHour: 23,
      nightDurationInGameMinutes: 480,
    });

    // 59.8 in-game minutes = 299 real seconds (just before midnight)
    clock.tick(299);
    expect(emitted.some((e) => e.type === 'midnight')).toBe(false);

    // +0.2 in-game minutes = +1 real second (lands exactly on 60m / midnight)
    clock.tick(1);
    expect(emitted.filter((e) => e.type === 'midnight')).toHaveLength(1);
    expect(emitted.filter((e) => e.type === 'hour' && e.hour === 0)).toHaveLength(1);
    expect(emitted.filter((e) => e.type === 'minute' && e.inGameMinutes === 60)).toHaveLength(1);

    // Subsequent small ticks in minute 60 do not re-fire minute 60, hour, or midnight
    clock.tick(2);
    clock.tick(2.9);
    expect(emitted.filter((e) => e.type === 'midnight')).toHaveLength(1);
    expect(emitted.filter((e) => e.type === 'hour' && e.hour === 0)).toHaveLength(1);
    expect(emitted.filter((e) => e.type === 'minute' && e.inGameMinutes === 60)).toHaveLength(1);
  });

  it('clamps at 7 a.m. (480 minutes) and does not emit extra events past end of night', () => {
    const emitted: ClockBoundaryEvent[] = [];
    const clock = createClock((event) => emitted.push(event), {
      realSecondsPerInGameMinute: 5,
      nightStartHour: 23,
      nightDurationInGameMinutes: 480,
    });

    // Overshoot well past 2400 real seconds
    clock.tick(3000);
    clock.tick(500);

    expect(clock.getElapsedInGameMinutes()).toBe(480);
    expect(emitted.filter((e) => e.type === '7am')).toHaveLength(1);
    expect(emitted.filter((e) => e.type === 'minute')).toHaveLength(480);
  });

  it('resets cleanly for a new night and fires boundaries again', () => {
    const emitted: ClockBoundaryEvent[] = [];
    const clock = createClock((event) => emitted.push(event), {
      realSecondsPerInGameMinute: 5,
      nightStartHour: 23,
      nightDurationInGameMinutes: 480,
    });

    clock.tick(300); // midnight
    expect(emitted.filter((e) => e.type === 'midnight')).toHaveLength(1);

    clock.reset();
    expect(clock.getElapsedInGameMinutes()).toBe(0);
    expect(clock.getCurrentHour()).toBe(23);

    clock.tick(300); // midnight on new night
    expect(emitted.filter((e) => e.type === 'midnight')).toHaveLength(2);
  });

  it('pure collectBoundaryEvents handles multi-hour jumps in a single step', () => {
    const events = collectBoundaryEvents(0, 240, 23);
    const specialTypes = events
      .filter((e) => e.type !== 'minute' && e.type !== 'hour')
      .map((e) => e.type);

    expect(specialTypes).toEqual(['midnight', '1am', '3am']);
  });
});