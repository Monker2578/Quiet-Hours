import type { GameMode } from './config';

export interface GameEventMap {
  essayMistype: {
    wordIndex: number;
    expected: string;
    actual: string;
    mistakes: number;
  };
  essayFinished: {
    mode: GameMode;
    wordsDone: number;
    totalWords: number;
    mistakes: number;
    grade: number;
  };
}

export type GameEventName = keyof GameEventMap;
export type GameEventHandler<K extends GameEventName> = (payload: GameEventMap[K]) => void;

export interface EventBus {
  on<K extends GameEventName>(event: K, handler: GameEventHandler<K>): () => void;
  off<K extends GameEventName>(event: K, handler: GameEventHandler<K>): void;
  emit<K extends GameEventName>(event: K, payload: GameEventMap[K]): void;
  clear(): void;
}

export function createEventBus(): EventBus {
  const listeners = new Map<GameEventName, Set<(payload: unknown) => void>>();

  return {
    on<K extends GameEventName>(event: K, handler: GameEventHandler<K>): () => void {
      let bucket = listeners.get(event);
      if (!bucket) {
        bucket = new Set();
        listeners.set(event, bucket);
      }
      const wrapped = handler as (payload: unknown) => void;
      bucket.add(wrapped);
      return () => {
        bucket?.delete(wrapped);
      };
    },

    off<K extends GameEventName>(event: K, handler: GameEventHandler<K>): void {
      const bucket = listeners.get(event);
      if (!bucket) {
        return;
      }
      bucket.delete(handler as (payload: unknown) => void);
    },

    emit<K extends GameEventName>(event: K, payload: GameEventMap[K]): void {
      const bucket = listeners.get(event);
      if (!bucket) {
        return;
      }
      for (const handler of [...bucket]) {
        handler(payload);
      }
    },

    clear(): void {
      listeners.clear();
    },
  };
}

export const gameEvents: EventBus = createEventBus();