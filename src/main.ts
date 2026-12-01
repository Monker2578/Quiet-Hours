import { createAudioCues } from './audio/cues';
import { createClockFromConfig, realSecondsToInGameMinutes } from './core/clock';
import { config, type GameMode } from './core/config';
import { gameEvents } from './core/events';
import { createGameLoop } from './core/loop';
import { createRng } from './core/rng';
import { createEncounterManager } from './encounters/encounterManager';
import { createQuickTimeController } from './encounters/quickTime';
import { createBedEntity } from './entities/bed';
import { createKnockerController } from './entities/knocker';
import { createReaperController } from './entities/reaper';
import { createStalkerController } from './entities/stalker';
import { attachInputHandler, resolveAdjacentByDirection } from './input/handler';
import {
  createKeybindStore,
  formatKeyLabel,
  type InputAction,
} from './input/keys';
import { computeBlurPx } from './render/blur';
import { mountWorldCanvas } from './render/canvas';
import {
  computeOverallGrade,
  createGameState,
  recordNightResult,
  resolveLetterGrade,
  startNight,
  type NightNumber,
} from './state/gameState';
import {
  clearCheckpoint,
  loadCheckpoint,
  restoreFromCheckpoint,
  saveCheckpoint,
} from './state/checkpoint';
import { registerEconomyListeners } from './systems/economy';
import {
  canSkipInGame,
  createEssayState,
  finishEssay,
  skipSentenceInGame,
  submitWord,
  type EssayState,
} from './systems/essay';
import { createFootstepsController } from './systems/footsteps';
import { drainLightsBudget, toggleLights } from './systems/lights';
import { createRaController } from './entities/ra';
import {
  handleRoommateSleepHour,
  resolveRoommateEntityContact,
  rollRoommateMovement,
  updateRoommates,
} from './systems/roommates';
import { attemptScream } from './systems/screams';
import { applyDrain } from './systems/sanity';
import { updateVentilation } from './systems/ventilation';
import { createScheduler } from './systems/scheduler';
import { createEssayScreen } from './ui/essayScreen';
import { mountFinishScreen } from './ui/finish';
import { mountHospitalScreen } from './ui/hospital';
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
  quickTimePress: 'Quick-Time Resist',
  acceptRaVisit: 'Accept RA Visit',
  refuseRaVisit: 'Refuse RA Visit',
  scream: 'Scream for Help',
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
  heading.textContent = 'Quiet Hours — Milestone 9 (Full Nights)';
  container.appendChild(heading);

  const hudHost = document.createElement('div');
  const controlsBar = document.createElement('div');
  controlsBar.style.display = 'flex';
  controlsBar.style.flexWrap = 'wrap';
  controlsBar.style.gap = '0.5rem';
  controlsBar.style.marginBottom = '0.75rem';

  const statusLine = document.createElement('p');
  statusLine.id = 'milestone9-status';
  statusLine.style.minHeight = '1.25rem';

  const hospitalHost = document.createElement('div');
  const finishHost = document.createElement('div');
  const intermissionHost = document.createElement('div');
  const canvasHost = document.createElement('div');
  const keybindHost = document.createElement('div');
  const shopHost = document.createElement('div');
  const essayHost = document.createElement('div');

  container.append(
    hudHost,
    controlsBar,
    statusLine,
    hospitalHost,
    finishHost,
    intermissionHost,
    canvasHost,
    keybindHost,
    shopHost,
    essayHost
  );
  root.appendChild(container);

  const state = createGameState('single', config);
  const graph = buildSectionGraph(config);
  const clock = createClockFromConfig(config);
  const loop = createGameLoop(clock);
  let rng = createRng(RUN_SEED);
  const keybinds = createKeybindStore();

  const encounterManager = createEncounterManager(state, config, gameEvents);
  const quickTime = createQuickTimeController(gameEvents);
  const footsteps = createFootstepsController(state, config, gameEvents);
  footsteps.attach(() => clock.getWholeInGameMinutes());
  let bed = createBedEntity(rng, encounterManager, quickTime, config, gameEvents);
  let reaper = createReaperController({
    encounterManager,
    footsteps,
    cfg: config,
    events: gameEvents,
    rng,
  });
  let knocker = createKnockerController({
    encounterManager,
    cfg: config,
    events: gameEvents,
    rng,
  });
  let stalker = createStalkerController({
    encounterManager,
    cfg: config,
    events: gameEvents,
    rng,
  });
  let ra = createRaController({
    state,
    footsteps,
    cfg: config,
    events: gameEvents,
    rng,
  });
  let scheduler = createScheduler({ state, bed, reaper, knocker, stalker, ra, cfg: config });
  let isGameOver = false;

  registerEconomyListeners(state, config, gameEvents);

  const audioCues = createAudioCues(gameEvents, config);
  const hud = mountHud(hudHost, state, clock, config, audioCues);
  const worldCanvas = mountWorldCanvas(canvasHost, config);

  let essayState: EssayState = createEssayState(state.mode, createRng(RUN_SEED), config);
  const essayScreen = createEssayScreen(
    essayHost,
    clock,
    {
      onSubmitWord(typedWord: string) {
        if (quickTime.isActive() || isGameOver) return;
        const result = submitWord(essayState, typedWord, gameEvents, config);
        essayState = result.state;
        essayScreen.render(essayState);
        hud.render();
      },
      onSkipSentence() {
        if (quickTime.isActive() || isGameOver) return;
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

  const renderWorld = (): void => {
    worldCanvas.render(state, {
      quickTime: quickTime.getSnapshot(),
      quickTimeKeyCode: keybinds.getKeyFor('quickTimePress'),
    });
  };

  const finishView = mountFinishScreen(finishHost, {
    cfg: config,
    onNewRun: () => {
      finishView.hide();
      restartForMode(state.mode, 1, true);
      statusLine.textContent = `Started new ${state.mode} run on Night 1.`;
    },
  });

  const intermissionPanel = document.createElement('section');
  intermissionPanel.id = 'intermission-panel';
  intermissionPanel.style.display = 'none';
  intermissionPanel.style.border = '2px solid #3498db';
  intermissionPanel.style.backgroundColor = '#0d1b2a';
  intermissionPanel.style.color = '#d6eaf8';
  intermissionPanel.style.padding = '1rem';
  intermissionPanel.style.marginBottom = '0.75rem';
  const intermissionText = document.createElement('p');
  intermissionText.style.margin = '0 0 0.75rem 0';
  const intermissionNextNightBtn = document.createElement('button');
  intermissionNextNightBtn.type = 'button';
  intermissionNextNightBtn.id = 'start-next-night-btn';
  intermissionPanel.append(intermissionText, intermissionNextNightBtn);
  intermissionHost.appendChild(intermissionPanel);

  const syncWorldAfterStateReset = (): void => {
    clock.reset();
    rng = createRng(RUN_SEED + state.night);
    bed = createBedEntity(rng, encounterManager, quickTime, config, gameEvents);
    reaper = createReaperController({
      encounterManager,
      footsteps,
      cfg: config,
      events: gameEvents,
      rng,
    });
    knocker = createKnockerController({
      encounterManager,
      cfg: config,
      events: gameEvents,
      rng,
    });
    stalker = createStalkerController({
      encounterManager,
      cfg: config,
      events: gameEvents,
      rng,
    });
    ra = createRaController({
      state,
      footsteps,
      cfg: config,
      events: gameEvents,
      rng,
    });
    scheduler = createScheduler({ state, bed, reaper, knocker, stalker, ra, cfg: config });
    essayState = createEssayState(state.mode, createRng(RUN_SEED + state.night), config);
    essayScreen.openInSection(state.player.location);
    essayScreen.render(essayState);
    hud.render();
    renderWorld();
  };

  const restartForMode = (
    mode: GameMode,
    night: NightNumber = state.night,
    resetRunProgress = night === 1
  ): void => {
    quickTime.cancel();
    isGameOver = false;
    hospitalView.hide();
    finishView.hide();
    intermissionPanel.style.display = 'none';
    shop.setOpen(false);
    state.mode = mode;
    if (resetRunProgress) {
      const fresh = createGameState(mode, config);
      state.credits = fresh.credits;
      state.ramenEaten = fresh.ramenEaten;
      state.inventory = fresh.inventory;
      state.screamsLeft = fresh.screamsLeft;
      state.raRefusals = fresh.raRefusals;
      state.nightResults = [];
    }
    startNight(state, night, config);
    saveCheckpoint(state, RUN_SEED);
    gameEvents.emit('nightStarted', { night, mode });
    syncWorldAfterStateReset();
  };

  const hospitalView = mountHospitalScreen(hospitalHost, {
    cfg: config,
    onResumeCheckpoint: () => {
      const checkpoint = loadCheckpoint();
      if (!checkpoint) {
        statusLine.textContent = 'No checkpoint found.';
        return;
      }
      const restored = restoreFromCheckpoint(checkpoint, config, gameEvents);
      Object.assign(state, restored);
      isGameOver = false;
      hospitalView.hide();
      syncWorldAfterStateReset();
      statusLine.textContent = `Resumed Night ${state.night} from checkpoint.`;
    },
    onReturnToTitle: () => {
      hospitalView.hide();
      restartForMode(state.mode, 1, true);
      statusLine.textContent = `Returned to Night 1 (${state.mode}).`;
    },
  });

  gameEvents.on('playerMoved', ({ from, to }) => {
    statusLine.textContent = `Moved from ${graph.getSection(from).label} to ${graph.getSection(to).label}.`;
    essayScreen.syncPlayerSection(to);
    // D9: Trigger an active bed encounter as soon as the player enters the dorm
    bed.tryTriggerEncounter(state, clock.getWholeInGameMinutes());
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

  gameEvents.on('entitySpawned', ({ entityId, section }) => {
    statusLine.textContent = `Something stirred in ${graph.getSection(section).label} (${entityId}).`;
  });

  gameEvents.on('quickTimeStarted', ({ entityId, pressesRequired }) => {
    const keyLabel = formatKeyLabel(keybinds.getKeyFor('quickTimePress'));
    statusLine.textContent = `The ${entityId} is pulling you down! Mash [${keyLabel}] (${pressesRequired}x)!`;
    // Blur essay input so pressing E cannot enter text into #essay-input (D1)
    const activeEl = document.activeElement;
    if (activeEl instanceof HTMLElement && activeEl.id === 'essay-input') {
      activeEl.blur();
    }
  });

  gameEvents.on('encounterEnded', ({ entityId, outcome }) => {
    if (outcome === 'resisted') {
      statusLine.textContent = `You broke free from the ${entityId}! Cooldown started.`;
    }
  });

  gameEvents.on('gameOver', ({ cause }) => {
    isGameOver = true;
    state.phase = 'hospital';
    statusLine.textContent = `Game Over (${cause}).`;
    hospitalView.show(cause, state, loadCheckpoint() !== null);
    hud.render();
    renderWorld();
  });

  gameEvents.on('nightPaid', ({ night, grade, floor, performance, total }) => {
    recordNightResult(state, {
      night: state.night,
      grade,
      mistakes: essayState.mistakes,
      wordsTyped: essayState.wordsDone,
      payout: total,
    });
    gameEvents.emit('nightCompleted', {
      night,
      grade,
      mistakes: essayState.mistakes,
      wordsTyped: essayState.wordsDone,
      payout: total,
    });

    if (state.night < config.tuning.time.totalNights) {
      state.phase = 'intermission';
      const nextNight = (state.night + 1) as NightNumber;
      intermissionText.textContent = `Night ${night} Complete! Grade: ${grade}% | Mistakes: ${essayState.mistakes} | Payout: ${total} credits (${floor} floor + ${performance} bonus).`;
      intermissionNextNightBtn.textContent = `Start Night ${nextNight}`;
      intermissionNextNightBtn.onclick = () => {
        intermissionPanel.style.display = 'none';
        shop.setOpen(false);
        restartForMode(state.mode, nextNight, false);
        statusLine.textContent = `Started Night ${nextNight} / ${config.tuning.time.totalNights}.`;
      };
      intermissionPanel.style.display = 'block';
      essayScreen.setActive(false);
      shop.setOpen(true);
      hud.render();
      return;
    }

    state.phase = 'finished';
    intermissionPanel.style.display = 'none';
    shop.setOpen(false);
    essayScreen.setActive(false);
    const overallGrade = computeOverallGrade(state.nightResults);
    const letterGrade = resolveLetterGrade(overallGrade, config);
    const totalCreditsEarned = state.nightResults.reduce((acc, r) => acc + r.payout, 0);
    gameEvents.emit('runCompleted', {
      mode: state.mode,
      overallGrade,
      letterGrade,
      totalCreditsEarned,
    });
    finishView.show(state);
    hud.render();
  });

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
    if (loc === 'kitchen') {
      if (stalker.wardHit(state, clock.getWholeInGameMinutes())) {
        return;
      }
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
      if (isGameOver) return;
      const target = resolveAdjacentByDirection(state.player.location, direction);
      if (!target) {
        statusLine.textContent = `No path ${direction} from ${graph.getSection(state.player.location).label}.`;
        return;
      }
      const res = moveTo(state, target, graph, config);
      if (!res.ok) {
        statusLine.textContent = `Cannot move: ${res.reason}.`;
      } else {
        if (target !== 'dorm') {
          essayScreen.syncPlayerSection(target);
        }
        statusLine.textContent = `Walking to ${graph.getSection(target).label}...`;
      }
    },
    onSetRunning(running) {
      if (isGameOver || quickTime.isActive()) return;
      setRunning(state, running);
    },
    onToggleCrouch() {
      if (isGameOver) return;
      const crouching = toggleCrouching(state);
      statusLine.textContent = crouching ? 'Crouching (0.5x speed).' : 'Standing (1.0x speed).';
    },
    onInteract() {
      if (isGameOver) return;
      performInteract();
    },
    onToggleWindow() {
      if (isGameOver) return;
      performToggleWindow();
    },
    isEssayTypingFocused() {
      const activeEl = document.activeElement;
      return Boolean(activeEl && activeEl.id === 'essay-input');
    },
    isQuickTimeActive() {
      return quickTime.isActive();
    },
    onQuickTimePress() {
      quickTime.press();
    },
    onAcceptRaVisit() {
      if (isGameOver) return;
      ra.acceptVisit(clock.getWholeInGameMinutes());
    },
    onRefuseRaVisit() {
      if (isGameOver) return;
      ra.refuseVisit(clock.getWholeInGameMinutes());
    },
    onScream() {
      if (isGameOver) return;
      attemptScream({
        state,
        rng,
        inGameMinute: clock.getWholeInGameMinutes(),
        encounterManager,
        entities: {
          bed,
          reaper,
          knocker,
          stalker,
        },
        quickTime,
        cfg: config,
        bus: gameEvents,
      });
      hud.render();
    },
  });

  // Top action toolbar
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
    statusLine.textContent = `Advanced to Night ${nextNight}. Lights budget, bed state, and sanity reset.`;
  });
  controlsBar.appendChild(nextNightBtn);

  const openEssayBtn = document.createElement('button');
  openEssayBtn.type = 'button';
  openEssayBtn.textContent = 'Open / Focus Essay';
  openEssayBtn.addEventListener('click', () => {
    if (quickTime.isActive() || isGameOver) return;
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
    if (quickTime.isActive() || isGameOver) return;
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
    if (quickTime.isActive() || isGameOver) return;
    const nextOpen = !shop.isOpen();
    shop.setOpen(nextOpen);
    if (!nextOpen && state.player.location === 'dorm') {
      essayScreen.openInSection('dorm');
    } else {
      essayScreen.setActive(false);
    }
  });
  controlsBar.appendChild(shopToggleBtn);

  const continueBtn = document.createElement('button');
  continueBtn.type = 'button';
  continueBtn.id = 'continue-checkpoint-btn';
  const refreshCheckpointButtons = (): void => {
    const cp = loadCheckpoint();
    continueBtn.style.display = cp ? 'inline-block' : 'none';
    if (cp) {
      continueBtn.textContent = `Continue Night ${cp.night} (${cp.mode})`;
    }
  };
  continueBtn.addEventListener('click', () => {
    const cp = loadCheckpoint();
    if (!cp) {
      refreshCheckpointButtons();
      return;
    }
    const restored = restoreFromCheckpoint(cp, config, gameEvents);
    Object.assign(state, restored);
    isGameOver = false;
    hospitalView.hide();
    finishView.hide();
    intermissionPanel.style.display = 'none';
    syncWorldAfterStateReset();
    statusLine.textContent = `Continued Night ${state.night} (${state.mode}) from checkpoint.`;
  });
  controlsBar.appendChild(continueBtn);

  let clearConfirmPending = false;
  const clearSaveBtn = document.createElement('button');
  clearSaveBtn.type = 'button';
  clearSaveBtn.id = 'clear-save-btn';
  clearSaveBtn.textContent = 'Clear Save';
  clearSaveBtn.addEventListener('click', () => {
    if (!clearConfirmPending) {
      clearConfirmPending = true;
      clearSaveBtn.textContent = 'Confirm Clear Save?';
      return;
    }
    clearConfirmPending = false;
    clearSaveBtn.textContent = 'Clear Save';
    clearCheckpoint();
    refreshCheckpointButtons();
    statusLine.textContent = 'Saved checkpoint cleared.';
  });
  controlsBar.appendChild(clearSaveBtn);

  gameEvents.on('checkpointSaved', refreshCheckpointButtons);
  gameEvents.on('saveCleared', refreshCheckpointButtons);
  saveCheckpoint(state, RUN_SEED);
  refreshCheckpointButtons();

  let lastRollMinute = 0;

  loop.onHour((event) => {
    if (isGameOver) return;
    scheduler.handleHourBoundary(event);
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

    if (!shop.isOpen() && !clock.isNightComplete() && !isGameOver) {
      quickTime.tick(deltaRealSeconds);
      applyDrain(
        state,
        deltaGameMinutes,
        encounterManager.hasActiveEncounter(),
        config,
        gameEvents
      );
      updateVentilation(state, deltaRealSeconds, config, gameEvents);
      drainLightsBudget(state, deltaRealSeconds, gameEvents);
      updateMovement(state, deltaRealSeconds, gameEvents);
      updateRoommates(state, deltaRealSeconds, gameEvents, config);
      resolveRoommateEntityContact(
        state,
        {
          bed,
          reaper,
          knocker,
          stalker,
        },
        encounterManager,
        clock.getWholeInGameMinutes(),
        gameEvents,
        config
      );

      const wholeMinute = clock.getWholeInGameMinutes();
      footsteps.tick(deltaRealSeconds);
      reaper.tick(state, deltaRealSeconds, wholeMinute);
      knocker.tick(state, deltaRealSeconds, wholeMinute);
      stalker.tick(state, deltaRealSeconds, wholeMinute);
      ra.tick(deltaRealSeconds, wholeMinute);
      const rollInterval = config.tuning.roommates.moveRollIntervalInGameMinutes;
      if (wholeMinute > 0 && wholeMinute - lastRollMinute >= rollInterval) {
        lastRollMinute = wholeMinute;
        rollRoommateMovement(state, rng, graph, config, gameEvents);
      }
    }

    if (clock.isNightComplete() && !isGameOver) {
      essayState = finishEssay(essayState, gameEvents, config);
    }
  });

  loop.onRender(() => {
    hud.render();
    renderWorld();
    essayScreen.setBlurLevel(computeBlurPx(state, config));
    essayScreen.render(essayState);
  });

  hud.render();
  renderWorld();
  loop.start();
}

mount();