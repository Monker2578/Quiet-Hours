import { describe, expect, it } from 'vitest';
import { config } from '../../src/core/config';
import { createEventBus } from '../../src/core/events';
import { createRng } from '../../src/core/rng';
import { createGameState } from '../../src/state/gameState';
import { createRaController } from '../../src/entities/ra';

describe('ra visit system', () => {
  it('rolls hourly visits at roughly 20% over seeded runs', () => {
    const state = createGameState('single', config);
    const events = createEventBus();
    const ra = createRaController({ state, cfg: config, events, rng: createRng(42) });

    let visits = 0;
    for (let i = 0; i < 200; i += 1) {
      state.nightState.ra.activeVisit = false;
      if (ra.hourlyCheck(i * 60)) {
        visits += 1;
      }
    }
    expect(visits).toBeGreaterThan(20);
    expect(visits).toBeLessThan(65);
  });

  it('increments raRefusals on real RA refusal and triggers gameOver at refusalCap', () => {
    const state = createGameState('single', config);
    const events = createEventBus();
    const gameOvers: string[] = [];
    events.on('gameOver', (p) => gameOvers.push(p.cause));
    const ra = createRaController({ state, cfg: config, events, rng: createRng(1) });

    for (let i = 0; i < config.tuning.ra.refusalCap; i += 1) {
      state.nightState.ra.activeVisit = true;
      state.nightState.ra.isReal = true;
      ra.refuseVisit(i * 60);
    }

    expect(state.raRefusals).toBe(config.tuning.ra.refusalCap);
    expect(gameOvers).toEqual(['ra']);
  });

  it('triggers gameOver if player accepts a disguised RA', () => {
    const state = createGameState('single', config);
    const events = createEventBus();
    const gameOvers: string[] = [];
    events.on('gameOver', (p) => gameOvers.push(p.cause));
    const ra = createRaController({ state, cfg: config, events, rng: createRng(1) });

    state.nightState.ra.activeVisit = true;
    state.nightState.ra.isReal = false;
    ra.acceptVisit(60);

    expect(gameOvers).toEqual(['ra']);
  });
});
