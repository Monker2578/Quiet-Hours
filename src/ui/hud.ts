import type { AudioCueController } from '../audio/cues';
import type { GameClock } from '../core/clock';
import { config as defaultConfig, type GameConfig } from '../core/config';
import type { GameState } from '../state/gameState';
import { buildSectionGraph } from '../world/map';

export interface HudView {
  render(): void;
  destroy(): void;
}

function formatClock(hour24: number, minute: number): string {
  const period = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${String(minute).padStart(2, '0')} ${period}`;
}

export function mountHud(
  host: HTMLElement,
  state: Readonly<GameState>,
  clock: GameClock,
  cfg: GameConfig = defaultConfig,
  audio?: AudioCueController
): HudView {
  const graph = buildSectionGraph(cfg);

  const bar = document.createElement('div');
  bar.id = 'game-hud';
  bar.style.display = 'flex';
  bar.style.flexWrap = 'wrap';
  bar.style.gap = '1rem';
  bar.style.padding = '0.75rem';
  bar.style.border = '1px solid #444';
  bar.style.marginBottom = '0.75rem';
  bar.style.fontFamily = 'monospace';

  const sectionEl = document.createElement('span');
  sectionEl.id = 'hud-section';

  const lightsEl = document.createElement('span');
  lightsEl.id = 'hud-lights';

  const timeEl = document.createElement('span');
  timeEl.id = 'hud-time';

  const nightEl = document.createElement('span');
  nightEl.id = 'hud-night';

  const sanityEl = document.createElement('span');
  sanityEl.id = 'hud-sanity';

  const creditsEl = document.createElement('span');
  creditsEl.id = 'hud-credits';

  const bedEl = document.createElement('span');
  bedEl.id = 'hud-bed';

  const encounterEl = document.createElement('span');
  encounterEl.id = 'hud-encounter';

  const reaperEl = document.createElement('span');
  reaperEl.id = 'hud-reaper';

  const knockerEl = document.createElement('span');
  knockerEl.id = 'hud-knocker';

  const stalkerEl = document.createElement('span');
  stalkerEl.id = 'hud-stalker';

  const raEl = document.createElement('span');
  raEl.id = 'hud-ra';

  const footstepsEl = document.createElement('span');
  footstepsEl.id = 'hud-footsteps';

  const screamsEl = document.createElement('span');
  screamsEl.id = 'hud-screams';

  const roommatesEl = document.createElement('span');
  roommatesEl.id = 'hud-roommates';

  const audioBtn = document.createElement('button');
  audioBtn.id = 'hud-audio-toggle';
  audioBtn.type = 'button';
  audioBtn.style.fontFamily = 'monospace';
  audioBtn.style.padding = '0.15rem 0.5rem';
  audioBtn.style.cursor = 'pointer';
  const syncAudioBtn = (): void => {
    if (!audio) {
      audioBtn.style.display = 'none';
      return;
    }
    audioBtn.style.display = 'inline-block';
    audioBtn.textContent = audio.isMuted() ? 'Audio: MUTED' : 'Audio: ON';
  };
  audioBtn.addEventListener('click', () => {
    if (!audio) return;
    audio.toggleMuted();
    syncAudioBtn();
  });
  syncAudioBtn();

  bar.append(
    sectionEl,
    lightsEl,
    timeEl,
    nightEl,
    sanityEl,
    creditsEl,
    bedEl,
    encounterEl,
    reaperEl,
    knockerEl,
    stalkerEl,
    raEl,
    footstepsEl,
    screamsEl,
    roommatesEl,
    audioBtn
  );
  host.appendChild(bar);

  const render = (): void => {
    const sectionLabel = graph.hasSection(state.player.location)
      ? graph.getSection(state.player.location).label
      : state.player.location;
    const lightsSeconds = Math.ceil(state.nightState.lightsOnRealSecondsLeft);
    const transitNote = state.player.transition
      ? ` -> ${graph.getSection(state.player.transition.to).label}`
      : '';

    const currentMinute = clock.getWholeInGameMinutes();
    const bed = state.nightState.bed;
    let bedLabel = `Bed: ${bed.state}`;
    if (bed.state === 'resolved' && bed.cooldownUntilInGameMinute !== null) {
      const minsLeft = Math.max(0, bed.cooldownUntilInGameMinute - currentMinute);
      bedLabel = `Bed: cooldown (${minsLeft}m left)`;
    }

    const activeEntity = state.nightState.encounter.activeEntity;
    const encounterLabel = activeEntity ? `Encounter: ${activeEntity} (2x drain)` : 'Encounter: none';

    sectionEl.textContent = `Room: ${sectionLabel}${transitNote}`;
    lightsEl.textContent = `Lights: ${state.lights ? 'ON' : 'OFF'} (${lightsSeconds}s left)`;
    timeEl.textContent = `Time: ${formatClock(clock.getCurrentHour(), clock.getCurrentMinuteOfHour())}`;
    nightEl.textContent = `Night: ${state.night}/${cfg.tuning.time.totalNights} (${state.mode})`;
    sanityEl.textContent = `Sanity: ${state.nightState.sanity}/${cfg.tuning.sanity.max}`;
    creditsEl.textContent = `Credits: ${state.credits}`;
    bedEl.textContent = bedLabel;
    encounterEl.textContent = encounterLabel;

    const reaper = state.nightState.reaper;
    reaperEl.textContent =
      reaper.state === 'idle'
        ? 'Reaper: idle'
        : `Reaper: ${reaper.state}${reaper.section ? ` (${reaper.section})` : ''}`;

    const knocker = state.nightState.knocker;
    knockerEl.textContent =
      knocker.state === 'idle'
        ? 'Knocker: idle'
        : `Knocker: ${knocker.state}${knocker.windowSection ? ` (${knocker.windowSection})` : ''}`;

    const stalker = state.nightState.stalker;
    const hitsReq = cfg.tuning.entities.stalker.maxHitsBeforeGameOver;
    stalkerEl.textContent =
      stalker.state === 'idle'
        ? 'Stalker: idle'
        : `Stalker: ${stalker.state} (${stalker.hitsLanded}/${hitsReq})`;

    const ra = state.nightState.ra;
    raEl.textContent = ra.activeVisit
      ? `RA: ${ra.isReal ? 'Real' : 'Disguise'} (${Math.ceil(ra.remainingResponseRealSeconds)}s) [Y/N]`
      : `RA refusals: ${state.raRefusals}/${cfg.tuning.ra.refusalCap}`;

    const latestStep = state.nightState.footsteps[state.nightState.footsteps.length - 1];
    footstepsEl.textContent = latestStep
      ? `Steps: ${latestStep.source} @ ${latestStep.section}`
      : 'Steps: quiet';

    const screamsAllowed = cfg.tuning.modes[state.mode].screamsAllowed;
    if (!screamsAllowed) {
      screamsEl.textContent = 'Screams: N/A (Single)';
    } else {
      const curveChance = cfg.tuning.screams.successCurvePercent[state.night - 1] ?? 0;
      screamsEl.textContent = `Screams: ${state.screamsLeft}/${cfg.tuning.screams.totalBudget} (${curveChance}%)`;
    }

    if (state.roommates.length === 0) {
      roommatesEl.textContent = 'Roommates: None';
    } else {
      const anyAwake = state.roommates.some((r) => r.state === 'awake');
      const wakeLeft = Math.ceil(state.nightState.roommateWakeRemainingGameMinutes);
      roommatesEl.textContent = anyAwake
        ? wakeLeft > 0
          ? `Roommates: Awake (${wakeLeft}m)`
          : 'Roommates: Awake'
        : 'Roommates: Asleep';
    }
  };

  render();

  return {
    render,
    destroy(): void {
      bar.remove();
    },
  };
}