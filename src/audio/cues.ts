import { config as defaultConfig, type GameConfig } from '../core/config';
import { type EventBus, gameEvents } from '../core/events';

export interface AudioCueController {
  isMuted(): boolean;
  setMuted(muted: boolean): void;
  toggleMuted(): boolean;
  destroy(): void;
}

type AudioContextCtor = new () => AudioContext;

function getAudioContextConstructor(): AudioContextCtor | null {
  const g = globalThis as unknown as {
    AudioContext?: AudioContextCtor;
    webkitAudioContext?: AudioContextCtor;
  };
  return g.AudioContext ?? g.webkitAudioContext ?? null;
}

export function createAudioCues(
  events: EventBus = gameEvents,
  cfg: GameConfig = defaultConfig
): AudioCueController {
  let muted = !cfg.tuning.audio.enabledByDefault;
  const masterVolume = cfg.tuning.audio.masterVolume;
  let ctx: AudioContext | null = null;

  const ensureContext = (): AudioContext | null => {
    if (muted) return null;
    if (!ctx) {
      const Ctor = getAudioContextConstructor();
      if (!Ctor) return null;
      try {
        ctx = new Ctor();
      } catch {
        return null;
      }
    }
    if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
      void ctx.resume().catch(() => {});
    }
    return ctx;
  };

  const playTone = (
    frequency: number,
    durationSec: number,
    type: OscillatorType = 'sine',
    volumeScale = 1,
    endFrequency?: number
  ): void => {
    const audioCtx = ensureContext();
    if (!audioCtx) return;

    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(frequency, now);
    if (endFrequency !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFrequency), now + durationSec);
    }

    const peak = Math.max(0.0001, masterVolume * volumeScale);
    gain.gain.setValueAtTime(peak, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + durationSec);
  };

  const unsubscribers: Array<() => void> = [
    events.on('footstepHeard', () => {
      playTone(110, 0.08, 'triangle', 0.5, 70);
    }),
    events.on('knockerStarted', () => {
      playTone(180, 0.12, 'square', 0.6, 120);
    }),
    events.on('windowUnraveling', () => {
      playTone(320, 0.25, 'sawtooth', 0.7, 160);
    }),
    events.on('doorChanged', () => {
      playTone(220, 0.09, 'triangle', 0.5, 140);
    }),
    events.on('lightsChanged', (payload) => {
      playTone(payload.on ? 520 : 260, 0.08, 'sine', 0.45);
    }),
    events.on('screamAttempted', () => {
      playTone(680, 0.3, 'sawtooth', 0.85, 380);
    }),
    events.on('quickTimeStarted', () => {
      playTone(440, 0.18, 'square', 0.75, 660);
    }),
    events.on('quickTimePressed', () => {
      playTone(580, 0.05, 'sine', 0.4);
    }),
    events.on('reaperAlarmTriggered', () => {
      playTone(240, 0.35, 'sawtooth', 0.8, 120);
    }),
    events.on('raVisitStarted', () => {
      playTone(300, 0.14, 'triangle', 0.65, 360);
    }),
    events.on('sanityZero', () => {
      playTone(150, 0.4, 'sawtooth', 0.6, 80);
    }),
    events.on('ventilationRecovered', () => {
      playTone(392, 0.22, 'sine', 0.55, 587);
    }),
    events.on('gameOver', () => {
      playTone(190, 0.5, 'sawtooth', 0.85, 55);
    }),
  ];

  return {
    isMuted(): boolean {
      return muted;
    },
    setMuted(nextMuted: boolean): void {
      muted = nextMuted;
    },
    toggleMuted(): boolean {
      muted = !muted;
      return muted;
    },
    destroy(): void {
      for (const unsub of unsubscribers) {
        unsub();
      }
      if (ctx && typeof ctx.close === 'function') {
        void ctx.close().catch(() => {});
      }
      ctx = null;
    },
  };
}
