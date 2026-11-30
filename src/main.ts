import { createClockFromConfig, realSecondsToInGameMinutes } from './core/clock';
import { config, type GameMode } from './core/config';
import { gameEvents } from './core/events';
import { createGameLoop } from './core/loop';
import { createRng } from './core/rng';
import { createGameState, startNight, type NightNumber } from './state/gameState';
import { registerEconomyListeners } from './systems/economy';
import {
  createEssayState,
  finishEssay,
  skipSentence,
  submitWord,
  type EssayState,
} from './systems/essay';
import { applyDrain } from './systems/sanity';
import {
  drink,
  eatCandy,
  eatRamen,
  isReady,
  isRefillComplete,
  pourWater,
  startMicrowave,
  startRefill,
} from './systems/supplies';
import { createEssayScreen } from './ui/essayScreen';
import { mountHud } from './ui/hud';
import { mountShopScreen } from './ui/shop';

const ESSAY_SEED = 2026;

function mount(): void {
  const root = document.getElementById('app');
  if (!root) {
    throw new Error('Missing #app container in index.html.');
  }

  root.innerHTML = '';

  const container = document.createElement('main');
  container.style.fontFamily = 'monospace';
  container.style.padding = '1.5rem';
  container.style.maxWidth = '960px';

  const heading = document.createElement('h1');
  heading.textContent = 'Quiet Hours — Milestone 3';
  container.appendChild(heading);

  const hudHost = document.createElement('div');
  const controlsBar = document.createElement('div');
  controlsBar.style.display = 'flex';
  controlsBar.style.flexWrap = 'wrap';
  controlsBar.style.gap = '0.5rem';
  controlsBar.style.marginBottom = '1rem';

  const suppliesBar = document.createElement('div');
  suppliesBar.style.display = 'flex';
  suppliesBar.style.flexWrap = 'wrap';
  suppliesBar.style.alignItems = 'center';
  suppliesBar.style.gap = '0.5rem';
  suppliesBar.style.marginBottom = '1rem';

  const shopHost = document.createElement('div');
  const essayHost = document.createElement('div');
  const statusLine = document.createElement('p');
  statusLine.id = 'milestone3-status';

  container.append(hudHost, controlsBar, suppliesBar, statusLine, shopHost, essayHost);
  root.appendChild(container);

  const state = createGameState('single', config);
  const clock = createClockFromConfig(config);
  const loop = createGameLoop(clock);

  registerEconomyListeners(state, config, gameEvents);

  gameEvents.on('sanityBelow20', ({ sanity }) => {
    console.warn(`[Sanity] Dropped below 20 (${sanity})`);
  });
  gameEvents.on('sanityZero', () => {
    console.warn('[Sanity] Reached 0 — hallucinations would begin');
  });
  gameEvents.on('itemConsumed', ({ item, sanityRestored }) => {
    console.info(`[Supplies] Used ${item} (+${sanityRestored} sanity)`);
  });
  gameEvents.on('ramenCapReached', ({ ramenEaten, cap }) => {
    console.warn(`[Supplies] Ramen cap reached (${ramenEaten}/${cap})`);
  });
  gameEvents.on('purchaseMade', ({ item, qty, cost, creditsLeft }) => {
    console.info(`[Shop] Bought ${qty}x ${item} (-${cost} cr, ${creditsLeft} left)`);
  });
  gameEvents.on('nightPaid', ({ night, floor, performance, total }) => {
    console.info(
      `[Economy] Night ${night} payout: ${floor} floor + ${performance} grade = ${total} credits`
    );
  });

  const hud = mountHud(hudHost, state, clock, config, gameEvents);

  let essayState: EssayState = createEssayState(state.mode, createRng(ESSAY_SEED), config);
  const essayScreen = createEssayScreen(
    essayHost,
    clock,
    {
      onSubmitWord(typedWord: string) {
        const result = submitWord(essayState, typedWord, gameEvents, config);
        essayState = result.state;
        essayScreen.render(essayState);
        hud.render();
      },
      onSkipSentence() {
        essayState = skipSentence(
          essayState,
          false,
          clock.getWholeInGameMinutes(),
          gameEvents,
          config
        );
        essayScreen.render(essayState);
      },
    },
    config
  );
  essayScreen.render(essayState);

  const resetEssayForMode = (mode: GameMode): void => {
    state.mode = mode;
    clock.reset();
    essayState = createEssayState(mode, createRng(ESSAY_SEED), config);
    essayScreen.setActive(true);
    essayScreen.render(essayState);
    essayScreen.focusInput();
    hud.render();
  };

  for (const mode of ['single', 'double', 'triple'] as const) {
    const modeBtn = document.createElement('button');
    modeBtn.type = 'button';
    modeBtn.textContent = `Start Night (${mode})`;
    modeBtn.addEventListener('click', () => {
      startNight(state, state.night, config);
      resetEssayForMode(mode);
      statusLine.textContent = `Started Night ${state.night} in ${mode} mode.`;
    });
    controlsBar.appendChild(modeBtn);
  }

  const nextNightBtn = document.createElement('button');
  nextNightBtn.type = 'button';
  nextNightBtn.textContent = 'Advance Night (Reset Sanity)';
  nextNightBtn.addEventListener('click', () => {
    const nextNight = ((state.night % config.tuning.time.totalNights) + 1) as NightNumber;
    startNight(state, nextNight, config);
    resetEssayForMode(state.mode);
    statusLine.textContent = `Advanced to Night ${state.night}. Sanity reset to ${state.nightState.sanity}.`;
  });
  controlsBar.appendChild(nextNightBtn);

  const finishNowBtn = document.createElement('button');
  finishNowBtn.type = 'button';
  finishNowBtn.textContent = 'Turn In Essay Now';
  finishNowBtn.addEventListener('click', () => {
    essayState = finishEssay(essayState, gameEvents, config);
    essayScreen.render(essayState);
    hud.render();
  });
  controlsBar.appendChild(finishNowBtn);

  const renderSuppliesControls = (): void => {
    suppliesBar.innerHTML = '';
    const currentMinute = clock.getWholeInGameMinutes();
    const currentHour = clock.getCurrentHour();
    const mwReady = isReady(state, currentMinute, config, gameEvents);
    isRefillComplete(state, currentMinute, config, gameEvents);

    const summary = document.createElement('span');
    summary.textContent =
      `Supplies — Candy: ${state.inventory.candy} | Ramen: ${state.inventory.ramen} (${state.nightState.microwave.stage}${mwReady ? ' - READY' : ''}) | ` +
      `Water: S=${state.nightState.waterLevel.small}/${state.inventory.smallBottle * config.tuning.supplies.smallBottle.capacityDrinks}, ` +
      `B=${state.nightState.waterLevel.big}/${state.inventory.bigBottle * config.tuning.supplies.bigBottle.capacityDrinks} ` +
      `${state.nightState.filter.activeBottle ? `(refilling ${state.nightState.filter.activeBottle})` : ''}`;
    suppliesBar.appendChild(summary);

    const addBtn = (label: string, onClick: () => void): void => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = label;
      btn.addEventListener('click', () => {
        onClick();
        hud.render();
        renderSuppliesControls();
      });
      suppliesBar.appendChild(btn);
    };

    addBtn('Eat Candy', () => {
      const res = eatCandy(state, config, gameEvents);
      statusLine.textContent = res.ok
        ? `Ate candy (+${res.sanityRestored} sanity).`
        : `Cannot eat candy: ${res.reason}.`;
    });

    addBtn('Drink Water', () => {
      const res = drink(state, config, gameEvents);
      statusLine.textContent = res.ok
        ? `Drank from ${res.bottle} bottle (+${res.sanityRestored} sanity).`
        : `Cannot drink water: ${res.reason}.`;
    });

    addBtn('Refill Small', () => {
      const res = startRefill(state, 'small', currentMinute, currentHour, true, config, gameEvents);
      statusLine.textContent = res.ok
        ? `Refilling small bottle (done at min ${res.completeAtGameMinute}).`
        : `Cannot refill small bottle: ${res.reason}.`;
    });

    addBtn('Refill Big', () => {
      const res = startRefill(state, 'big', currentMinute, currentHour, true, config, gameEvents);
      statusLine.textContent = res.ok
        ? `Refilling big bottle (done at min ${res.completeAtGameMinute}).`
        : `Cannot refill big bottle: ${res.reason}.`;
    });

    addBtn('1. Pour Ramen Water', () => {
      const res = pourWater(state, config, gameEvents);
      statusLine.textContent = res.ok
        ? 'Poured water into ramen bowl.'
        : `Cannot pour water: ${res.reason}.`;
    });

    addBtn('2. Microwave Ramen', () => {
      const res = startMicrowave(state, currentMinute, true, config, gameEvents);
      statusLine.textContent = res.ok
        ? `Microwaving ramen (ready at min ${res.readyAtGameMinute}).`
        : `Cannot microwave: ${res.reason}.`;
    });

    addBtn('3. Eat Ramen', () => {
      const res = eatRamen(state, currentMinute, true, config, gameEvents);
      statusLine.textContent = res.ok
        ? `Ate ramen (+${res.sanityRestored} sanity, ${res.ramenEaten}/${config.tuning.supplies.ramen.gameCap} eaten).`
        : `Cannot eat ramen: ${res.reason}.`;
    });
  };

  const shop = mountShopScreen(shopHost, state, config, gameEvents, () => {
    hud.render();
    renderSuppliesControls();
  });

  const shopToggleBtn = document.createElement('button');
  shopToggleBtn.type = 'button';
  shopToggleBtn.textContent = 'Toggle Shop';
  shopToggleBtn.addEventListener('click', () => {
    const nextOpen = !shop.isOpen();
    shop.setOpen(nextOpen);
    essayScreen.setActive(!nextOpen);
    if (!nextOpen) {
      essayScreen.focusInput();
    }
    renderSuppliesControls();
  });
  controlsBar.appendChild(shopToggleBtn);

  loop.onHour((event) => {
    if (event.hour === config.tuning.essay.turnInHour) {
      essayState = finishEssay(essayState, gameEvents, config);
    }
  });

  loop.onTick((deltaRealSeconds) => {
    const deltaGameMinutes = realSecondsToInGameMinutes(
      deltaRealSeconds,
      config.tuning.time.realSecondsPerInGameMinute
    );

    // TODO(refine): Pause sanity drain while the between-nights shop screen is open.
    if (!shop.isOpen() && !clock.isNightComplete()) {
      applyDrain(state, deltaGameMinutes, false, config, gameEvents);
    }

    const wholeMinute = clock.getWholeInGameMinutes();
    isReady(state, wholeMinute, config, gameEvents);
    isRefillComplete(state, wholeMinute, config, gameEvents);

    if (clock.isNightComplete()) {
      essayState = finishEssay(essayState, gameEvents, config);
    }
  });

  loop.onRender(() => {
    hud.render();
    essayScreen.render(essayState);
    renderSuppliesControls();
  });

  renderSuppliesControls();
  loop.start();
}

mount();