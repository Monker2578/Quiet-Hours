import { describe, expect, it } from 'vitest';
import { config } from '../../src/core/config';
import { createEventBus } from '../../src/core/events';
import { createGameState } from '../../src/state/gameState';
import { toggleSuiteDoor } from '../../src/world/doors';
import { isClosed, setWindowState, toggleWindow } from '../../src/world/windows';

describe('suite door and windows', () => {
  it('toggles suite door between closed and open and emits doorChanged', () => {
    const state = createGameState('single', config);
    const bus = createEventBus();
    const events: string[] = [];
    bus.on('doorChanged', ({ previous, current }) => events.push(`${previous}->${current}`));

    expect(state.suiteDoor).toBe('closed');
    toggleSuiteDoor(state, bus);
    expect(state.suiteDoor).toBe('open');
    toggleSuiteDoor(state, bus);
    expect(state.suiteDoor).toBe('closed');
    expect(events).toEqual(['closed->open', 'open->closed']);
  });

  it('toggles dorm and commonRoom windows and treats only locked as closed', () => {
    const state = createGameState('single', config);
    const bus = createEventBus();
    const events: string[] = [];
    bus.on('windowChanged', ({ window, current }) => events.push(`${window}:${current}`));

    expect(isClosed(state.windows.dorm)).toBe(true);
    toggleWindow(state, 'dorm', bus);
    expect(state.windows.dorm).toBe('open');
    expect(isClosed(state.windows.dorm)).toBe(false);

    setWindowState(state, 'commonRoom', 'unraveling', bus);
    expect(isClosed(state.windows.commonRoom)).toBe(false);

    toggleWindow(state, 'commonRoom', bus);
    expect(state.windows.commonRoom).toBe('locked');
    expect(isClosed(state.windows.commonRoom)).toBe(true);
    expect(events).toEqual(['dorm:open', 'commonRoom:unraveling', 'commonRoom:locked']);
  });
});