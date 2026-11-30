import type { GameMode } from './config';
import type { SectionId } from '../world/map';

export type ShopItemId = 'candy' | 'ramen' | 'smallBottle' | 'bigBottle';
export type ConsumableItemId = 'candy' | 'ramen' | 'smallBottle' | 'bigBottle';
export type BottleSize = 'small' | 'big';

export type SuiteDoorState = 'closed' | 'open' | 'unlocked';
export type WindowId = 'dorm' | 'commonRoom';
export type WindowState = 'open' | 'locked' | 'unraveling';

export interface GameEventMap {
  // Milestone 2: Essay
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

  // Milestone 3: Sanity, Supplies, Economy
  sanityChanged: {
    previous: number;
    current: number;
    reason: string;
  };
  sanityBelow20: {
    sanity: number;
  };
  sanityZero: {
    sanity: number;
  };
  itemConsumed: {
    item: ConsumableItemId;
    sanityRestored: number;
  };
  ramenCapReached: {
    ramenEaten: number;
    cap: number;
  };
  microwaveStarted: {
    startedAtGameMinute: number;
    readyAtGameMinute: number;
  };
  microwaveReady: {
    inGameMinute: number;
  };
  refillStarted: {
    bottle: BottleSize;
    startedAtGameMinute: number;
    completeAtGameMinute: number;
  };
  refillComplete: {
    bottle: BottleSize;
    drinks: number;
  };
  creditsChanged: {
    previous: number;
    current: number;
    reason: string;
  };
  nightPaid: {
    night: number;
    grade: number;
    floor: number;
    performance: number;
    total: number;
  };
  purchaseMade: {
    item: ShopItemId;
    qty: number;
    cost: number;
    creditsLeft: number;
  };
  purchaseRejected: {
    item: ShopItemId;
    reason: string;
  };

  // Milestone 4: Map, Movement, Roommates, Lights, Doors, Windows
  playerMoved: {
    from: SectionId;
    to: SectionId;
  };
  roommateMoved: {
    roommateId: string;
    from: SectionId;
    to: SectionId;
  };
  roommateDoorCue: {
    roommateId: string;
    from: SectionId;
    to: SectionId;
    secondsUntilExit: number;
  };
  roommateSlept: {
    roommateId: string;
    location: SectionId;
  };
  lightsChanged: {
    on: boolean;
    realSecondsLeft: number;
    forcedOff: boolean;
  };
  doorChanged: {
    door: 'suite';
    previous: SuiteDoorState;
    current: SuiteDoorState;
  };
  windowChanged: {
    window: WindowId;
    previous: WindowState;
    current: WindowState;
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