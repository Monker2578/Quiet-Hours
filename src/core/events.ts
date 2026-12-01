import type { GameMode } from './config';
import type { SectionId } from '../world/map';

export type ShopItemId = 'candy' | 'ramen' | 'smallBottle' | 'bigBottle';
export type ConsumableItemId = 'candy' | 'ramen' | 'smallBottle' | 'bigBottle';
export type BottleSize = 'small' | 'big';

export type SuiteDoorState = 'closed' | 'open' | 'unlocked';
export type WindowId = 'dorm' | 'commonRoom';
export type WindowState = 'open' | 'locked' | 'unraveling';

export type EntityId = 'bed' | 'stalker' | 'reaper' | 'knocker';
export type EncounterOutcome = 'resisted' | 'failed' | 'dismissed';
export type QuickTimeOutcome = 'succeeded' | 'failed';
export type GameOverCause = 'bed' | 'stalker' | 'reaper' | 'knocker' | 'ra' | 'scream' | 'essay';
export type FootstepSource = 'player' | 'roommate' | 'reaper' | 'ra';
export type RaVisitAction = 'accepted' | 'refused' | 'ignored';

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

  // Milestone 5: Bed, Entities, Encounters, Quick-Time Events
  entitySpawned: {
    entityId: EntityId;
    section: SectionId;
    inGameMinute: number;
  };
  encounterStarted: {
    entityId: EntityId;
    inGameMinute: number;
  };
  encounterEnded: {
    entityId: EntityId;
    outcome: EncounterOutcome;
    inGameMinute: number;
  };
  quickTimeStarted: {
    entityId: EntityId;
    pressesRequired: number;
    windowRealSeconds: number;
  };
  quickTimePressed: {
    entityId: EntityId;
    presses: number;
    pressesRequired: number;
  };
  quickTimeEnded: {
    entityId: EntityId;
    result: QuickTimeOutcome;
    presses: number;
    pressesRequired: number;
  };
  gameOver: {
    cause: GameOverCause;
    night: number;
    inGameMinute: number;
  };

  // Milestone 6: Reaper, RA, and Footsteps
  reaperAlarmTriggered: {
    section: SectionId;
    inGameMinute: number;
    reason: string;
  };
  raVisitStarted: {
    isReal: boolean;
    inGameMinute: number;
    responseWindowRealSeconds: number;
  };
  raVisitResolved: {
    isReal: boolean;
    action: RaVisitAction;
    refusals: number;
    inGameMinute: number;
  };
  footstepHeard: {
    source: FootstepSource;
    section: SectionId;
    inGameMinute: number;
  };

  // Milestone 7: Window Knocker and Kitchen Stalker
  knockerStarted: {
    window: WindowId;
    section: 'dorm' | 'common-room';
    inGameMinute: number;
  };
  windowUnraveling: {
    window: WindowId;
    section: 'dorm' | 'common-room';
    inGameMinute: number;
  };
  knockerBreached: {
    window: WindowId;
    section: 'dorm' | 'common-room';
    inGameMinute: number;
  };
  stalkerSpawned: {
    section: SectionId;
    inGameMinute: number;
  };
  stalkerRevealed: {
    section: SectionId;
    hitsLanded: number;
    inGameMinute: number;
  };
  stalkerHit: {
    section: SectionId;
    hitsLanded: number;
    hitsRequired: number;
    inGameMinute: number;
  };
  stalkerRepelled: {
    section: SectionId;
    inGameMinute: number;
  };

  // Milestone 8: Screams and Roommates
  screamAttempted: {
    night: number;
    screamsLeft: number;
    chancePercent: number;
    inGameMinute: number;
  };
  screamSucceeded: {
    night: number;
    screamsLeft: number;
    wakeDurationGameMinutes: number;
    voidedEntity: EntityId | null;
    inGameMinute: number;
  };
  screamFailed: {
    night: number;
    screamsLeft: number;
    inGameMinute: number;
  };
  roommatesWoken: {
    roommateIds: string[];
    wakeDurationGameMinutes: number;
    inGameMinute: number;
  };
  entityDestroyedByRoommate: {
    entityId: EntityId;
    roommateId: string;
    section: SectionId;
    inGameMinute: number;
  };

  // Milestone 9: Full Nights, Checkpoints, Endings
  nightStarted: {
    night: number;
    mode: GameMode;
  };
  nightCompleted: {
    night: number;
    grade: number;
    mistakes: number;
    wordsTyped: number;
    payout: number;
  };
  checkpointSaved: {
    night: number;
    mode: GameMode;
  };
  checkpointRestored: {
    night: number;
    mode: GameMode;
  };
  saveCleared: Record<string, never>;
  runCompleted: {
    mode: GameMode;
    overallGrade: number;
    letterGrade: string;
    totalCreditsEarned: number;
  };

  // Milestone 10: Polish (Ventilation)
  ventilationRecovered: {
    section: SectionId;
    sanityRestored: number;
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