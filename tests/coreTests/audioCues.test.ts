import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAudioCues } from '../../src/audio/cues';
import { config } from '../../src/core/config';
import { createEventBus } from '../../src/core/events';

describe('audio cues (cues.ts)', () => {
  const originalAudioContext = (globalThis as { AudioContext?: unknown }).AudioContext;

  afterEach(() => {
    if (originalAudioContext === undefined) {
      delete (globalThis as { AudioContext?: unknown }).AudioContext;
    } else {
      (globalThis as { AudioContext?: unknown }).AudioContext = originalAudioContext;
    }
  });

  it('no-ops safely when AudioContext is unavailable', () => {
    delete (globalThis as { AudioContext?: unknown }).AudioContext;
    const events = createEventBus();
    const audio = createAudioCues(events, config);

    expect(() => {
      events.emit('footstepHeard', { source: 'player', section: 'dorm', inGameMinute: 10 });
      events.emit('gameOver', { cause: 'bed', night: 1, inGameMinute: 60 });
    }).not.toThrow();

    audio.destroy();
  });

  it('plays synthesized tones when unmuted and suppresses when muted', () => {
    const startSpy = vi.fn();
    const stopSpy = vi.fn();
    class MockAudioContext {
      state = 'running';
      currentTime = 0;
      destination = {};
      createOscillator() {
        return {
          type: 'sine',
          frequency: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
          connect: vi.fn(),
          start: startSpy,
          stop: stopSpy,
        };
      }
      createGain() {
        return {
          gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
          connect: vi.fn(),
        };
      }
      close = vi.fn().mockResolvedValue(undefined);
    }
    (globalThis as { AudioContext?: unknown }).AudioContext = MockAudioContext;

    const events = createEventBus();
    const audio = createAudioCues(events, config);
    expect(audio.isMuted()).toBe(false);

    events.emit('lightsChanged', { on: true, realSecondsLeft: 500, forcedOff: false });
    expect(startSpy).toHaveBeenCalledTimes(1);

    audio.setMuted(true);
    expect(audio.isMuted()).toBe(true);
    events.emit('doorChanged', { door: 'suite', previous: 'closed', current: 'open' });
    expect(startSpy).toHaveBeenCalledTimes(1);

    audio.destroy();
  });
});
