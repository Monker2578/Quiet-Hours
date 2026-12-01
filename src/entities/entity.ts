import type { GameConfig } from '../core/config';
import type { EntityId, EventBus } from '../core/events';
import type { GameState } from '../state/gameState';
import type { SectionId } from '../world/map';

export interface EntityLifecycle {
  readonly id: EntityId;
  readonly section: SectionId;
  spawnChance(state: GameState, cfg?: GameConfig): number;
  canSpawn(state: GameState, inGameMinute: number, cfg?: GameConfig): boolean;
  onEncounter(state: GameState, events: EventBus, inGameMinute: number, cfg?: GameConfig): void;
  onRoommateContact(state: GameState, events: EventBus, inGameMinute: number, cfg?: GameConfig): void;
}