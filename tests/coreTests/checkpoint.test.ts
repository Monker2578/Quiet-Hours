import { describe, expect, it } from 'vitest';
import { config } from '../../src/core/config';
import { createEventBus } from '../../src/core/events';
import {
  CHECKPOINT_STORAGE_KEY,
  clearCheckpoint,
  loadCheckpoint,
  restoreFromCheckpoint,
  saveCheckpoint,
  type CheckpointStorage,
} from '../../src/state/checkpoint';
import { createGameState, recordNightResult, startNight } from '../../src/state/gameState';

function createMemoryStorage(): CheckpointStorage {
  const store = new Map<string, string>();
  return {
    getItem(key: string): string | null {
      return store.get(key) ?? null;
    },
    setItem(key: string, value: string): void {
      store.set(key, value);
    },
    removeItem(key: string): void {
      store.delete(key);
    },
  };
}

describe('checkpoint persistence', () => {
  it('saves and restores Night 3 start state with persistent counters and prior grades', () => {
    const storage = createMemoryStorage();
    const bus = createEventBus();
    const state = createGameState('double', config);

    state.credits = 285;
    state.inventory.ramen = 2;
    state.inventory.candy = 4;
    state.ramenEaten = 3;
    state.screamsLeft = 7;
    state.raRefusals = 1;
    recordNightResult(state, { night: 1, grade: 92, mistakes: 2, wordsTyped: 1750, payout: 192 });
    recordNightResult(state, { night: 2, grade: 84, mistakes: 4, wordsTyped: 1750, payout: 184 });

    startNight(state, 3, config);
    const saved = saveCheckpoint(state, 2026, storage, bus);
    expect(saved).not.toBeNull();
    expect(saved?.night).toBe(3);

    // Simulate dying mid-Night 3
    state.nightState.sanity = 0;
    state.credits = 0;

    const loaded = loadCheckpoint(storage);
    expect(loaded).not.toBeNull();
    const restored = restoreFromCheckpoint(loaded!, config, bus);

    expect(restored.night).toBe(3);
    expect(restored.mode).toBe('double');
    expect(restored.nightState.sanity).toBe(100);
    expect(restored.credits).toBe(285);
    expect(restored.inventory.ramen).toBe(2);
    expect(restored.inventory.candy).toBe(4);
    expect(restored.ramenEaten).toBe(3);
    expect(restored.screamsLeft).toBe(7);
    expect(restored.raRefusals).toBe(1);
    expect(restored.nightResults).toHaveLength(2);
    expect(restored.nightResults[0].grade).toBe(92);
    expect(restored.nightResults[1].grade).toBe(84);
  });

  it('fails safely on corrupt or missing storage data', () => {
    const storage = createMemoryStorage();
    expect(loadCheckpoint(storage)).toBeNull();

    storage.setItem(CHECKPOINT_STORAGE_KEY, '{not-valid-json');
    expect(loadCheckpoint(storage)).toBeNull();

    storage.setItem(CHECKPOINT_STORAGE_KEY, JSON.stringify({ version: 99, night: 1 }));
    expect(loadCheckpoint(storage)).toBeNull();
  });

  it('removes checkpoint only when clearCheckpoint is explicitly called', () => {
    const storage = createMemoryStorage();
    const bus = createEventBus();
    const state = createGameState('single', config);

    saveCheckpoint(state, 2026, storage, bus);
    expect(loadCheckpoint(storage)).not.toBeNull();

    clearCheckpoint(storage, bus);
    expect(loadCheckpoint(storage)).toBeNull();
  });
});
