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
import { attachInputHandler } from './input/handler';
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
import { mountEssayNotifications } from './ui/essayNotifications';
import { createEssayScreen } from './ui/essayScreen';
import { mountFinishScreen } from './ui/finish';
import { mountHospitalScreen } from './ui/hospital';
import { mountHud } from './ui/hud';
import { mountHotbar } from './ui/hotbar';
import { mountMinimap } from './ui/minimap';
import { mountNightSummary } from './ui/nightSummary';
import { mountQuickTimeOverlay } from './ui/quickTimeOverlay';
import { mountStartScreen } from './ui/startScreen';
import { mountDifficultyScreen } from './ui/difficultyScreen';
import {
  eatCandy,
  drink,
  startRefill,
  eatRamen,
  startMicrowave,
  pourWater,
} from './systems/supplies';
import { mountShopScreen } from './ui/shop';
import { toggleSuiteDoor } from './world/doors';
import { buildSectionGraph } from './world/map';
import {
  createInitialLocalPos,
  getDormInteractivePoints,
  getKitchenInteractivePoints,
  updateLocalMovement,
} from './world/roomView';
import {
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
  interact: 'Interact (Dorm Door / Kitchen)',
  toggleLights: 'Toggle Dorm Lights',
  toggleWindow: 'Toggle Window',
  quickTimePress: 'Quick-Time Resist',
  acceptRaVisit: 'Accept RA Visit',
  refuseRaVisit: 'Refuse RA Visit',
  scream: 'Scream for Help',
  toggleLaptop: 'Toggle Laptop',
  toggleHud: 'Toggle HUD',
  hotbar1: 'Hotbar 1 (Candy)',
  hotbar2: 'Hotbar 2 (Small Bottle)',
  hotbar3: 'Hotbar 3 (Big Bottle)',
  hotbar4: 'Hotbar 4 (Ramen)',
  hotbar5: 'Hotbar 5 (Scream)',
  openMenu: 'Pause / Main Menu',
  openShop: 'Open Supply Shop',
};

function mount(): void {
  const root = document.getElementById('app');
  if (!root) {
    throw new Error('Missing #app container in index.html.');
  }

  root.innerHTML = '';

  const container = document.createElement('main');
  container.style.fontFamily = 'monospace';
  container.style.width = '100vw';
  container.style.height = '100vh';
  container.style.margin = '0';
  container.style.padding = '0';
  container.style.overflow = 'hidden';

  const hudHost = document.createElement('div');
  const controlsBar = document.createElement('div');
  controlsBar.style.display = 'flex';
  controlsBar.style.flexWrap = 'wrap';
  controlsBar.style.gap = '0.5rem';
  controlsBar.style.marginBottom = '0.75rem';

  const topSanityWrapper = document.createElement('div');
  topSanityWrapper.id = 'top-sanity-wrapper';
  topSanityWrapper.style.position = 'fixed';
  topSanityWrapper.style.top = '16px';
  topSanityWrapper.style.left = '50%';
  topSanityWrapper.style.transform = 'translateX(-50%)';
  topSanityWrapper.style.zIndex = '45';
  topSanityWrapper.style.pointerEvents = 'none';

  const topSanityLabel = document.createElement('span');
  topSanityLabel.textContent = 'Sanity';
  topSanityLabel.style.position = 'absolute';
  topSanityLabel.style.right = 'calc(100% + 12px)';
  topSanityLabel.style.top = '50%';
  topSanityLabel.style.transform = 'translateY(-50%)';
  topSanityLabel.style.color = '#ffffff';
  topSanityLabel.style.fontFamily = 'monospace';
  topSanityLabel.style.fontSize = '1.05rem';
  topSanityLabel.style.fontWeight = 'bold';
  topSanityLabel.style.whiteSpace = 'nowrap';
  topSanityLabel.style.textShadow = '0 1px 4px rgba(0, 0, 0, 0.85)';

  const topSanityBarContainer = document.createElement('div');
  topSanityBarContainer.id = 'top-sanity-bar-container';
  topSanityBarContainer.style.width = '280px';
  topSanityBarContainer.style.height = '22px';
  topSanityBarContainer.style.border = '2px solid #ffffff';
  topSanityBarContainer.style.borderRadius = '6px';
  topSanityBarContainer.style.background = 'rgba(11, 14, 20, 0.92)';
  topSanityBarContainer.style.overflow = 'hidden';

  const topSanityFill = document.createElement('div');
  topSanityFill.id = 'top-sanity-fill';
  topSanityFill.style.height = '100%';
  topSanityFill.style.width = '100%';
  topSanityFill.style.backgroundColor = '#38bdf8';
  topSanityFill.style.transition = 'width 0.2s ease, background-color 0.2s ease';

  topSanityBarContainer.appendChild(topSanityFill);
  topSanityWrapper.append(topSanityLabel, topSanityBarContainer);

  const statusLine = document.createElement('p');
  statusLine.id = 'milestone9-status';
  statusLine.style.position = 'fixed';
  statusLine.style.top = '52px';
  statusLine.style.left = '50%';
  statusLine.style.transform = 'translateX(-50%)';
  statusLine.style.textAlign = 'center';
  statusLine.style.margin = '0';
  statusLine.style.minHeight = '1.25rem';
  statusLine.style.color = '#ffffff';
  statusLine.style.fontFamily = 'monospace';
  statusLine.style.fontSize = '1rem';
  statusLine.style.textShadow = '0 1px 4px rgba(0, 0, 0, 0.85)';
  statusLine.style.zIndex = '45';
  statusLine.style.pointerEvents = 'none';
  statusLine.style.whiteSpace = 'nowrap';

  const hospitalHost = document.createElement('div');
  const finishHost = document.createElement('div');
  const intermissionHost = document.createElement('div');
  const canvasHost = document.createElement('div');
  const keybindHost = document.createElement('div');
  const shopHost = document.createElement('div');
  const essayHost = document.createElement('div');

  container.append(
    hudHost,
    topSanityWrapper,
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

  if ((import.meta as ImportMeta & { env?: { DEV?: boolean } }).env?.DEV) {
    const eventNames = [
      'playerMoved',
      'lightsChanged',
      'doorChanged',
      'windowChanged',
      'entitySpawned',
      'encounterStarted',
      'encounterEnded',
      'quickTimeStarted',
      'quickTimeEnded',
      'reaperAlarmTriggered',
      'raVisitStarted',
      'raVisitResolved',
      'knockerStarted',
      'windowUnraveling',
      'stalkerRevealed',
      'stalkerHit',
      'stalkerRepelled',
      'screamAttempted',
      'screamSucceeded',
      'screamFailed',
      'roommatesWoken',
      'entityDestroyedByRoommate',
      'sanityBelow20',
      'sanityZero',
      'essayFinished',
      'nightPaid',
      'gameOver',
    ] as const;

    interface DevEventQueueEntry {
      id: number;
      eventName: string;
      payload: unknown;
      timestampMs: number;
      snapshot: {
        night: number;
        mode: string;
        section: string;
        sanity: number;
        lights: unknown;
        suiteDoor: unknown;
        credits: number;
      };
    }

    const devWindow = window as unknown as {
      __QUIET_HOURS_EVENT_QUEUE__?: DevEventQueueEntry[];
      __QUIET_HOURS_STATE__?: () => typeof state;
    };

    const queue: DevEventQueueEntry[] = [];
    devWindow.__QUIET_HOURS_EVENT_QUEUE__ = queue;
    devWindow.__QUIET_HOURS_STATE__ = () => structuredClone(state);

    let nextEventId = 1;
    for (const eventName of eventNames) {
      gameEvents.on(eventName, (payload) => {
        queue.push({
          id: nextEventId++,
          eventName,
          payload,
          timestampMs: Date.now(),
          snapshot: {
            night: state.night,
            mode: state.mode,
            section: state.player.location,
            sanity: state.nightState.sanity,
            lights: structuredClone(state.lights),
            suiteDoor: structuredClone(state.suiteDoor),
            credits: state.credits,
          },
        });
      });
    }
  }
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
  const localPos = createInitialLocalPos(state.player.location);
  const minimap = mountMinimap(root, graph, config);
  const nightSummary = mountNightSummary(root);

  const heldKeys = new Set<string>();
  window.addEventListener('keydown', (e) => heldKeys.add(e.code));
  window.addEventListener('keyup', (e) => heldKeys.delete(e.code));
  window.addEventListener('blur', () => heldKeys.clear());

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
  const quickTimeOverlay = mountQuickTimeOverlay(document.body);
  const essayNotifications = mountEssayNotifications(document.body);

  const renderWorld = (): void => {
    const sanity = Math.max(0, Math.min(100, state.nightState.sanity));
    topSanityFill.style.width = `${sanity}%`;
    topSanityFill.style.backgroundColor =
      sanity > 65 ? '#38bdf8' : sanity > 20 ? '#facc15' : '#ef4444';

    const qtSnap = quickTime.getSnapshot();
    quickTimeOverlay.update(qtSnap);
    essayScreen.setDangerTint(qtSnap.active && qtSnap.entityId === 'bed' && essayScreen.isActive());

    worldCanvas.render(state, {
      quickTime: qtSnap,
      quickTimeKeyCode: keybinds.getKeyFor('quickTimePress'),
      laptopOpen: essayScreen.isActive(),
      localPos,
      selectedSlot: hotbar.getSelectedSlot(),
    });
    minimap.update(state);
  };

  const handleHotbarSlot = (slot: 1 | 2 | 3 | 4 | 5): void => {
    if (isGameOver || quickTime.isActive()) return;
    if (slot === 1) {
      const ok = eatCandy(state, config, gameEvents);
      if (!ok) statusLine.textContent = 'No candy left.';
    } else if (slot === 2) {
      if (state.nightState.waterLevel.small > 0) {
        drink(state, config, gameEvents);
      } else if (state.player.location === 'kitchen') {
        const minute = clock.getWholeInGameMinutes();
        startRefill(state, 'small', minute, Math.floor(minute / 60) % 24);
      } else {
        statusLine.textContent = 'Small bottle empty. Go to Kitchen to refill.';
      }
    } else if (slot === 3) {
      if (state.nightState.waterLevel.big > 0) {
        drink(state, config, gameEvents);
      } else if (state.player.location === 'kitchen') {
        const minute = clock.getWholeInGameMinutes();
        startRefill(state, 'big', minute, Math.floor(minute / 60) % 24);
      } else {
        statusLine.textContent = 'Big bottle empty. Go to Kitchen to refill.';
      }
    } else if (slot === 4) {
      const stage = state.nightState.microwave.stage;
      const minute = clock.getWholeInGameMinutes();
      if (stage === 'ready') {
        eatRamen(state, minute);
      } else if (stage === 'poured') {
        if (!startMicrowave(state, minute)) {
          statusLine.textContent = 'Go to Kitchen to microwave ramen.';
        }
      } else if (stage === 'empty') {
        if (!pourWater(state, config, gameEvents)) {
          statusLine.textContent = 'Need Dorm + ramen + water to prepare ramen.';
        }
      }
    } else if (slot === 5) {
      attemptScream({
        state,
        rng,
        inGameMinute: clock.getWholeInGameMinutes(),
        encounterManager,
        entities: { bed, reaper, knocker, stalker },
        quickTime,
        cfg: config,
        bus: gameEvents,
      });
    }
    hud.render();
    hotbar.render();
    gameEvents.on('knockerStarted', () => {
    if (essayScreen.isActive()) {
      const msg = Math.random() < 0.5
        ? 'Something is knocking on my window...'
        : 'Why is someone knocking on my window?';
      essayNotifications.show(msg);
    }
  });

  gameEvents.on('entitySpawned', (e) => {
    if (e.entityId === 'reaper' && essayScreen.isActive()) {
      essayNotifications.show('I feel a sense of dread...');
    } else if (e.entityId === 'stalker' && state.player.location === 'kitchen') {
      essayNotifications.show('I feel weird...');
    }
  });

  renderWorld();
  };

  const hotbar = mountHotbar(
    hudHost,
    state,
    {
      onUseSlot: handleHotbarSlot,
    },
    config
  );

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
    gameEvents.on('knockerStarted', () => {
    if (essayScreen.isActive()) {
      const msg = Math.random() < 0.5
        ? 'Something is knocking on my window...'
        : 'Why is someone knocking on my window?';
      essayNotifications.show(msg);
    }
  });

  gameEvents.on('entitySpawned', (e) => {
    if (e.entityId === 'reaper' && essayScreen.isActive()) {
      essayNotifications.show('I feel a sense of dread...');
    } else if (e.entityId === 'stalker' && state.player.location === 'kitchen') {
      essayNotifications.show('I feel weird...');
    }
  });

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
    gameEvents.on('knockerStarted', () => {
    if (essayScreen.isActive()) {
      const msg = Math.random() < 0.5
        ? 'Something is knocking on my window...'
        : 'Why is someone knocking on my window?';
      essayNotifications.show(msg);
    }
  });

  gameEvents.on('entitySpawned', (e) => {
    if (e.entityId === 'reaper' && essayScreen.isActive()) {
      essayNotifications.show('I feel a sense of dread...');
    } else if (e.entityId === 'stalker' && state.player.location === 'kitchen') {
      essayNotifications.show('I feel weird...');
    }
  });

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
      const door = getDormInteractivePoints().door;
      if (Math.hypot(localPos.x - door.x, localPos.y - door.y) > 48) {
        statusLine.textContent = 'Move closer to the Dorm door to open or close it.';
        return;
      }
      toggleSuiteDoor(state, gameEvents);
      statusLine.textContent =
        state.suiteDoor === 'open' ? 'Dorm door opened.' : 'Dorm door closed.';
      return;
    }
    if (loc === 'north-hallway') {
      if (Math.hypot(localPos.x - 0, localPos.y - 110) > 48) {
        statusLine.textContent = 'Move closer to the Dorm door to open or close it.';
        return;
      }
      toggleSuiteDoor(state, gameEvents);
      statusLine.textContent =
        state.suiteDoor === 'open' ? 'Dorm door opened.' : 'Dorm door closed.';
      return;
    }
    if (loc === 'kitchen') {
      const kPts = getKitchenInteractivePoints();
      const slot = hotbar.getSelectedSlot();
      const sinkDist = Math.hypot(localPos.x - kPts.sink.x, localPos.y - kPts.sink.y);
      if (sinkDist <= 48 && (slot === 2 || slot === 3)) {
        const size = slot === 2 ? 'small' : 'big';
        const res = startRefill(
          state,
          size,
          clock.getCurrentHour(),
          clock.getWholeInGameMinutes()
        );
        statusLine.textContent = res.ok
          ? `Refilling ${size} bottle...`
          : `Cannot refill: ${res.reason}.`;
        return;
      }
      const microDist = Math.hypot(localPos.x - kPts.microwave.x, localPos.y - kPts.microwave.y);
      if (microDist <= 48 && slot === 4) {
        const res = startMicrowave(state, clock.getWholeInGameMinutes());
        statusLine.textContent = res.ok
          ? 'Microwaving ramen...'
          : `Cannot microwave: ${res.reason}.`;
        return;
      }
      if (stalker.wardHit(state, clock.getWholeInGameMinutes())) {
        return;
      }
    }
    statusLine.textContent = `Nothing to interact with in ${graph.getSection(loc).label}.`;
  };

  const performToggleLights = (): void => {
    const loc = state.player.location;
    if (loc !== 'dorm') {
      statusLine.textContent = 'You can only toggle lights inside the Dorm Room.';
      return;
    }
    const sw = getDormInteractivePoints().lightSwitch;
    if (Math.hypot(localPos.x - sw.x, localPos.y - sw.y) > 50) {
      statusLine.textContent = 'Move closer to the light switch near the Dorm door.';
      return;
    }
    const changed = toggleLights(state, gameEvents);
    if (!changed && state.nightState.lightsOnRealSecondsLeft <= 0) {
      statusLine.textContent = 'No lights budget left tonight.';
    }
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
    onMoveDirection() {
      // Local 2D movement is handled smoothly via updateLocalMovement in the frame loop;
      // room transitions only occur when physically touching a doorway threshold.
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
    onToggleLights() {
      if (isGameOver) return;
      performToggleLights();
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
      hotbar.render();
    },
    onToggleLaptop() {
      if (isGameOver || quickTime.isActive()) return;
      if (essayScreen.isActive()) {
        essayScreen.setActive(false);
      } else if (essayScreen.openInSection(state.player.location)) {
        essayScreen.focusInput();
      } else {
        statusLine.textContent = 'Return to Dorm to use your laptop.';
      }
      gameEvents.on('knockerStarted', () => {
    if (essayScreen.isActive()) {
      const msg = Math.random() < 0.5
        ? 'Something is knocking on my window...'
        : 'Why is someone knocking on my window?';
      essayNotifications.show(msg);
    }
  });

  gameEvents.on('entitySpawned', (e) => {
    if (e.entityId === 'reaper' && essayScreen.isActive()) {
      essayNotifications.show('I feel a sense of dread...');
    } else if (e.entityId === 'stalker' && state.player.location === 'kitchen') {
      essayNotifications.show('I feel weird...');
    }
  });

  renderWorld();
    },
    onToggleHud() {
      hud.toggle();
    },
    onHotbarSlot(slot) {
      handleHotbarSlot(slot);
    },
    onOpenMenu() {
      if (startScreen.isRebinding() || difficultyScreen.isVisible()) return;
      if (startScreen.isVisible()) {
        startScreen.hide();
        loop.resume();
      } else {
        loop.pause();
        startScreen.show(true);
      }
    },
    onOpenShop() {
      if (isGameOver || startScreen.isVisible() || difficultyScreen.isVisible() || essayScreen.isActive()) return;
      shop.setOpen(!shop.isOpen());
    },
  });

  // Top-left corner kept clear for #minimap-widget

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

  const shop = mountShopScreen(
    shopHost,
    state,
    config,
    gameEvents,
    () => {
      hud.render();
    },
    () => {
      if (state.phase === 'intermission') {
        if (state.night < config.tuning.time.totalNights) {
          const nextNight = (state.night + 1) as NightNumber;
          nightSummary.showNextNightTransition(nextNight, () => {
            restartForMode(state.mode, nextNight, true);
            loop.resume();
          });
        } else {
          finishView.show(state);
        }
      }
    }
  );

  const refreshCheckpointButtons = (): void => {
    // Checkpoint continue is handled from the Start Screen
  };

  let clearConfirmPending = false;
  const clearSaveBtn = document.createElement('button');
  clearSaveBtn.type = 'button';
  clearSaveBtn.id = 'clear-save-btn';
  clearSaveBtn.className = 'qh-btn';
  clearSaveBtn.textContent = 'Clear Save';
  clearSaveBtn.style.position = 'fixed';
  clearSaveBtn.style.bottom = '16px';
  clearSaveBtn.style.left = '16px';
  clearSaveBtn.style.zIndex = '45';
  clearSaveBtn.style.transformOrigin = 'bottom left';
  clearSaveBtn.style.background = 'rgba(11, 14, 20, 0.92)';
  clearSaveBtn.style.color = '#ffffff';
  clearSaveBtn.style.border = '2px solid #ffffff';
  clearSaveBtn.style.borderRadius = '12px';
  clearSaveBtn.style.padding = '0.85rem 1.35rem';
  clearSaveBtn.style.fontFamily = 'monospace';
  clearSaveBtn.style.fontSize = '1.2rem';
  clearSaveBtn.style.fontWeight = 'bold';
  clearSaveBtn.style.letterSpacing = '0.06em';
  clearSaveBtn.style.cursor = 'pointer';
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
  container.appendChild(clearSaveBtn);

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

    if (!isGameOver && !essayScreen.isActive() && !minimap.isFullscreenOpen() && !nightSummary.isVisible()) {
      const b = keybinds.getBindings();
      let dx = 0;
      let dy = 0;
      if (heldKeys.has(b.moveLeft) || heldKeys.has('ArrowLeft')) dx -= 1;
      if (heldKeys.has(b.moveRight) || heldKeys.has('ArrowRight')) dx += 1;
      if (heldKeys.has(b.moveUp) || heldKeys.has('ArrowUp')) dy -= 1;
      if (heldKeys.has(b.moveDown) || heldKeys.has('ArrowDown')) dy += 1;
      if (!essayScreen.isActive()) {
      updateLocalMovement(localPos, state, deltaRealSeconds, dx, dy, config);
    }
    }

    if (clock.isNightComplete() && !isGameOver && !nightSummary.isVisible()) {
      essayState = finishEssay(essayState, gameEvents, config);
      loop.pause();
      essayScreen.setActive(false);
      minimap.closeFullscreen();
      const lastResult = state.nightResults[state.nightResults.length - 1];
      nightSummary.showSummary(
        {
          night: state.night,
          grade: lastResult?.grade ?? 100,
          payout: lastResult?.payout ?? 0,
          totalCredits: state.credits,
        },
        () => {
          shop.setOpen(true);
        }
      );
    }
  });

  loop.onRender(() => {
    hud.render();
    hotbar.render();
    gameEvents.on('knockerStarted', () => {
    if (essayScreen.isActive()) {
      const msg = Math.random() < 0.5
        ? 'Something is knocking on my window...'
        : 'Why is someone knocking on my window?';
      essayNotifications.show(msg);
    }
  });

  gameEvents.on('entitySpawned', (e) => {
    if (e.entityId === 'reaper' && essayScreen.isActive()) {
      essayNotifications.show('I feel a sense of dread...');
    } else if (e.entityId === 'stalker' && state.player.location === 'kitchen') {
      essayNotifications.show('I feel weird...');
    }
  });

  renderWorld();
    essayScreen.setBlurLevel(computeBlurPx(state, config));
    essayScreen.render(essayState);
  });

  const difficultyScreen = mountDifficultyScreen(
    root,
    {
      onSelectDifficulty: (mode) => {
        restartForMode(mode, 1, true);
        minimap.show();
        loop.start();
      },
      onBack: () => {
        startScreen.show(false);
      },
    },
    config
  );

  const startScreen = mountStartScreen(root, {
    onStartGame: () => {
      difficultyScreen.show();
    },
    onContinueGame: () => {
      loop.resume();
    },
    keybinds,
    actionLabels: ACTION_LABELS,
  });

  hud.render();
  hotbar.render();
  gameEvents.on('knockerStarted', () => {
    if (essayScreen.isActive()) {
      const msg = Math.random() < 0.5
        ? 'Something is knocking on my window...'
        : 'Why is someone knocking on my window?';
      essayNotifications.show(msg);
    }
  });

  gameEvents.on('entitySpawned', (e) => {
    if (e.entityId === 'reaper' && essayScreen.isActive()) {
      essayNotifications.show('I feel a sense of dread...');
    } else if (e.entityId === 'stalker' && state.player.location === 'kitchen') {
      essayNotifications.show('I feel weird...');
    }
  });

  renderWorld();
}

mount();