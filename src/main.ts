import { createClockFromConfig, realSecondsToInGameMinutes } from './core/clock';
import { config, type GameMode } from './core/config';
import { gameEvents } from './core/events';
import { createGameLoop } from './core/loop';
import { createRng } from './core/rng';
import { attachInputHandler, resolveAdjacentByDirection } from './input/handler';
import {
  createKeybindStore,
  formatKeyLabel,
  type InputAction,
} from './input/keys';
import { mountWorldCanvas } from './render/canvas';
import { createGameState, startNight, type NightNumber } from './state/gameState';
import { registerEconomyListeners } from './systems/economy';
import {
  canSkipInGame,
  createEssayState,
  finishEssay,
  skipSentenceInGame,
  submitWord,
  type EssayState,
} from './systems/essay';
import { drainLightsBudget, toggleLights } from './systems/lights';
import {
  handleRoommateSleepHour,
  rollRoommateMovement,
  updateRoommates,
} from './systems/roommates';
import { applyDrain } from './systems/sanity';
import { createEssayScreen } from './ui/essayScreen';
import { mountHud } from './ui/hud';
import { mountShopScreen } from './ui/shop';
import { toggleSuiteDoor } from './world/doors';
import { buildSectionGraph } from './world/map';
import {
  moveTo,
  setRunning,
  toggleCrouching,
  updateMovement,
} from './world/movement';
import { toggleWindow } from './world/windows';

const RUN_SEED = 2026;

const ACTION_LABELS: Record<InputAction, string> = {
  moveUp: 'Move Up / North',
  moveDown: 'Move Down / South',
  moveLeft: 'Move Left / West',
  moveRight: 'Move Right / East',
  run: 'Run (Hold)',
  crouch: 'Crouch (Toggle)',
  interact: 'Interact (Lights / Door)',
  toggleWindow: 'Toggle Window',
};

function mount(): void {
  const root = document.getElementById('app');
  if (!root) {
    throw new Error('Missing #app container in index.html.');
  }

  root.innerHTML = '';

  const container = document.createElement('main');
  container.style.fontFamily = 'monospace';
  container.style.padding = '1.25rem';
  container.style.maxWidth = '980px';

  const heading = document.createElement('h1');
  heading.textContent = 'Quiet Hours — Milestone 4 (Map & Movement)';
  container.appendChild(heading);

  const hudHost = document.createElement('div');
  const controlsBar = document.createElement('div');
  controlsBar.style.display = 'flex';
  controlsBar.style.flexWrap = 'wrap';
  controlsBar.style.gap = '0.5rem';
  controlsBar.style.marginBottom = '0.75rem';

  const statusLine = document.createElement('p');
  statusLine.id = 'milestone4-status';
  statusLine.style.minHeight = '1.25rem';

  const canvasHost = document.createElement('div');
  const keybindHost = document.createElement('div');
  const shopHost = document.createElement('div');
  const essayHost = document.createElement('div');

  container.append(hudHost, controlsBar, statusLine, canvasHost, keybindHost, shopHost, essayHost);
  root.appendChild(container);

  const state = createGameState('single', config);
  const graph = buildSectionGraph(config);
  const clock = createClockFromConfig(config);
  const loop = createGameLoop(clock);
  let rng = createRng(RUN_SEED);
  const keybinds = createKeybindStore();

  registerEconomyListeners(state, config, gameEvents);

  gameEvents.on('playerMoved', ({ from, to }) => {
    statusLine.textContent = `Moved from ${graph.getSection(from).label} to ${graph.getSection(to).label}.`;
    essayScreen.syncPlayerSection(to);
  });

  gameEvents.on('lightsChanged', ({ on, realSecondsLeft, forcedOff }) => {
    statusLine.textContent = forcedOff
      ? 'Lights budget depleted! Power forced OFF for the rest of the night.'
      : `Lights turned ${on ? 'ON' : 'OFF'} (${Math.ceil(realSecondsLeft)}s remaining).`;
  });

  gameEvents.on('doorChanged', ({ current }) => {
    statusLine.textContent = `Suite door is now ${current.toUpperCase()}.`;
  });

  gameEvents.on('windowChanged', ({ window: winId, current }) => {
    statusLine.textContent = `${winId === 'dorm' ? 'Dorm' : 'Common Room'} window is now ${current.toUpperCase()}.`;
  });

  gameEvents.on('roommateDoorCue', ({ roommateId, secondsUntilExit }) => {
    statusLine.textContent = `Audio cue: ${roommateId} at suite door (${secondsUntilExit}s until exit).`;
  });

  gameEvents.on('roommateMoved', ({ roommateId, from, to }) => {
    console.info(`[Roommate] ${roommateId}: ${from} -> ${to}`);
  });

  gameEvents.on('roommateSlept', ({ roommateId, location }) => {
    statusLine.textContent = `${roommateId} fell asleep in ${graph.getSection(location).label}.`;
  });

  const hud = mountHud(hudHost, state, clock, config);
  const worldCanvas = mountWorldCanvas(canvasHost, config);

  let essayState: EssayState = createEssayState(state.mode, createRng(RUN_SEED), config);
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
        const minute = clock.getWholeInGameMinutes();
        if (!canSkipInGame(essayState, state, minute, config)) {
          statusLine.textContent = state.lights
            ? 'Cannot skip sentence while lights are ON.'
            : 'Sentence skip is on cooldown.';
          return;
        }
        essayState = skipSentenceInGame(essayState, state, minute, gameEvents, config);
        essayScreen.render(essayState);
      },
    },
    config
  );
  essayScreen.render(essayState);

  const performInteract = (): void => {
    const loc = state.player.location;
    if (loc === 'dorm') {
      const changed = toggleLights(state, gameEvents);
      if (!changed && state.nightState.lightsOnRealSecondsLeft <= 0) {
        statusLine.textContent = 'No lights budget left tonight.';
      }
      return;
    }
    if (loc === 'north-hallway') {
      toggleSuiteDoor(state, gameEvents);
      return;
    }
    statusLine.textContent = `Nothing to interact with in ${graph.getSection(loc).label}.`;
  };

  const performToggleWindow = (): void => {
    const loc = state.player.location;
    if (loc === 'dorm') {
      toggleWindow(state, 'dorm', gameEvents);
      return;
    }
    if (loc === 'common-room') {
      toggleWindow(state, 'commonRoom', gameEvents);
      return;
    }
    statusLine.textContent = 'There is no window in this section.';
  };

  attachInputHandler(keybinds, {
    onMoveDirection(direction) {
      const target = resolveAdjacentByDirection(state.player.location, direction);
      if (!target) {
        statusLine.textContent = `No path ${direction} from ${graph.getSection(state.player.location).label}.`;
        return;
      }
      const res = moveTo(state, target, graph, config);
      if (!res.ok) {
        statusLine.textContent = `Cannot move: ${res.reason}.`;
      } else {
        // D9: Leaving dorm closes essay screen immediately while preserving progress
        if (target !== 'dorm') {
          essayScreen.syncPlayerSection(target);
        }
        statusLine.textContent = `Walking to ${graph.getSection(target).label}...`;
      }
    },
    onSetRunning(running) {
      setRunning(state, running);
    },
    onToggleCrouch() {
      const crouching = toggleCrouching(state);
      statusLine.textContent = crouching ? 'Crouching (0.5x speed).' : 'Standing (1.0x speed).';
    },
    onInteract() {
      performInteract();
    },
    onToggleWindow() {
      performToggleWindow();
    },
    isEssayTypingFocused() {
      const activeEl = document.activeElement;
      return Boolean(activeEl && activeEl.id === 'essay-input');
    },
  });

  // Top action toolbar
  const restartForMode = (mode: GameMode, night: NightNumber = state.night): void => {
    state.mode = mode;
    startNight(state, night, config);
    clock.reset();
    rng = createRng(RUN_SEED);
    essayState = createEssayState(mode, createRng(RUN_SEED), config);
    essayScreen.openInSection(state.player.location);
    essayScreen.render(essayState);
    hud.render();
    worldCanvas.render(state);
  };

  for (const mode of ['single', 'double', 'triple'] as const) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = `Mode: ${mode.toUpperCase()}`;
    btn.addEventListener('click', () => {
      restartForMode(mode, 1);
      statusLine.textContent = `Started Night 1 in ${mode} mode.`;
    });
    controlsBar.appendChild(btn);
  }

  const nextNightBtn = document.createElement('button');
  nextNightBtn.type = 'button';
  nextNightBtn.textContent = 'Next Night';
  nextNightBtn.addEventListener('click', () => {
    const nextNight = ((state.night % config.tuning.time.totalNights) + 1) as NightNumber;
    restartForMode(state.mode, nextNight);
    statusLine.textContent = `Advanced to Night ${nextNight}. Lights budget and sanity reset.`;
  });
  controlsBar.appendChild(nextNightBtn);

  const openEssayBtn = document.createElement('button');
  openEssayBtn.type = 'button';
  openEssayBtn.textContent = 'Open / Focus Essay';
  openEssayBtn.addEventListener('click', () => {
    const opened = essayScreen.openInSection(state.player.location);
    if (!opened) {
      statusLine.textContent = 'You can only work on your essay inside the Dorm Room.';
    } else {
      essayScreen.render(essayState);
    }
  });
  controlsBar.appendChild(openEssayBtn);

  const toggleDoorBtn = document.createElement('button');
  toggleDoorBtn.type = 'button';
  toggleDoorBtn.textContent = 'Toggle Suite Door';
  toggleDoorBtn.addEventListener('click', () => {
    toggleSuiteDoor(state, gameEvents);
  });
  controlsBar.appendChild(toggleDoorBtn);

  // Rebindable Controls UI Panel
  let listeningAction: InputAction | null = null;
  const renderKeybindPanel = (): void => {
    keybindHost.innerHTML = '';
    const details = document.createElement('details');
    details.style.border = '1px solid #444';
    details.style.padding = '0.5rem 0.75rem';
    details.style.marginBottom = '0.75rem';

    const summary = document.createElement('summary');
    summary.textContent = 'Controls & Keybinds (Click to Customize)';
    summary.style.cursor = 'pointer';
    details.appendChild(summary);

    const grid = document.createElement('div');
    grid.style.display = 'grid';
    grid.style.gridTemplateColumns = 'repeat(auto-fit, minmax(230px, 1fr))';
    grid.style.gap = '0.4rem';
    grid.style.marginTop = '0.5rem';

    for (const action of Object.keys(ACTION_LABELS) as InputAction[]) {
      const row = document.createElement('div');
      row.style.display = 'flex';
      row.style.justifyContent = 'space-between';
      row.style.alignItems = 'center';
      row.style.gap = '0.5rem';

      const label = document.createElement('span');
      label.textContent = ACTION_LABELS[action];

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent =
        listeningAction === action
          ? '[Press any key...]'
          : formatKeyLabel(keybinds.getKeyFor(action));

      btn.addEventListener('click', () => {
        listeningAction = action;
        renderKeybindPanel();
        const onCapture = (ev: KeyboardEvent): void => {
          ev.preventDefault();
          ev.stopPropagation();
          window.removeEventListener('keydown', onCapture, true);
          const result = keybinds.rebind(action, ev.code || ev.key);
          listeningAction = null;
          if (!result.ok) {
            statusLine.textContent =
              result.reason === 'duplicate'
                ? 'That key is already bound to another action.'
                : 'That key is reserved.';
          } else {
            statusLine.textContent = `Rebound ${ACTION_LABELS[action]} to ${formatKeyLabel(
              keybinds.getKeyFor(action)
            )}.`;
          }
          renderKeybindPanel();
        };
        window.addEventListener('keydown', onCapture, true);
      });

      row.append(label, btn);
      grid.appendChild(row);
    }

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.textContent = 'Reset Default Keybinds';
    resetBtn.style.marginTop = '0.5rem';
    resetBtn.addEventListener('click', () => {
      keybinds.reset();
      listeningAction = null;
      statusLine.textContent = 'Keybinds reset to defaults (WASD, Shift, C, E, F).';
      renderKeybindPanel();
    });

    details.append(grid, resetBtn);
    keybindHost.appendChild(details);
  };
  renderKeybindPanel();

  const shop = mountShopScreen(shopHost, state, config, gameEvents, () => {
    hud.render();
  });

  const shopToggleBtn = document.createElement('button');
  shopToggleBtn.type = 'button';
  shopToggleBtn.textContent = 'Toggle Shop';
  shopToggleBtn.addEventListener('click', () => {
    const nextOpen = !shop.isOpen();
    shop.setOpen(nextOpen);
    if (!nextOpen && state.player.location === 'dorm') {
      essayScreen.openInSection('dorm');
    } else {
      essayScreen.setActive(false);
    }
  });
  controlsBar.appendChild(shopToggleBtn);

  let lastRollMinute = 0;

  loop.onHour((event) => {
    if (event.hour === 3) {
      handleRoommateSleepHour(state, gameEvents);
    }
    if (event.hour === config.tuning.essay.turnInHour) {
      essayState = finishEssay(essayState, gameEvents, config);
    }
  });

  loop.onTick((deltaRealSeconds) => {
    const deltaGameMinutes = realSecondsToInGameMinutes(
      deltaRealSeconds,
      config.tuning.time.realSecondsPerInGameMinute
    );

    if (!shop.isOpen() && !clock.isNightComplete()) {
      applyDrain(state, deltaGameMinutes, false, config, gameEvents);
      drainLightsBudget(state, deltaRealSeconds, gameEvents);
      updateMovement(state, deltaRealSeconds, gameEvents);
      updateRoommates(state, deltaRealSeconds, gameEvents);

      const wholeMinute = clock.getWholeInGameMinutes();
      const rollInterval = config.tuning.roommates.moveRollIntervalInGameMinutes;
      if (wholeMinute > 0 && wholeMinute - lastRollMinute >= rollInterval) {
        lastRollMinute = wholeMinute;
        rollRoommateMovement(state, rng, graph, config, gameEvents);
      }
    }

    if (clock.isNightComplete()) {
      essayState = finishEssay(essayState, gameEvents, config);
    }
  });

  loop.onRender(() => {
    hud.render();
    worldCanvas.render(state);
    essayScreen.render(essayState);
  });

  hud.render();
  worldCanvas.render(state);
  loop.start();
}

mount();