import type { AudioCueController } from '../audio/cues';
import type { GameClock } from '../core/clock';
import { config as defaultConfig, type GameConfig } from '../core/config';
import type { GameState } from '../state/gameState';
import { buildSectionGraph } from '../world/map';

export interface HudView {
  render(): void;
  toggle(): void;
  isOpen(): boolean;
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

  let open = false;

  const pill = document.createElement('button');
  pill.id = 'hud-tab-pill';
  pill.type = 'button';
  pill.className = 'qh-btn qh-btn-no-scale';
  pill.textContent = '[TAB] HUD';
  pill.style.position = 'fixed';
  pill.style.top = '1.5rem';
  pill.style.right = '2.5rem';
  pill.style.zIndex = '45';
  pill.style.background = 'rgba(11, 14, 20, 0.92)';
  pill.style.color = '#ffffff';
  pill.style.border = '2px solid #ffffff';
  pill.style.borderRadius = '12px';
  pill.style.padding = '0.85rem 1.35rem';
  pill.style.fontFamily = 'monospace';
  pill.style.fontSize = '1.2rem';
  pill.style.fontWeight = 'bold';
  pill.style.letterSpacing = '0.06em';
  pill.style.cursor = 'pointer';

  const bar = document.createElement('div');
  bar.id = 'game-hud';
  bar.style.display = 'flex';
  bar.style.position = 'fixed';
  bar.style.top = '5.5rem';
  bar.style.right = '14px';
  bar.style.minWidth = '380px';
  bar.style.width = 'min(440px, calc(100vw - 28px))';
  bar.style.zIndex = '40';
  bar.style.flexDirection = 'column';
  bar.style.gap = '0.75rem';
  bar.style.padding = '1.5rem';
  bar.style.background = 'rgba(11, 14, 20, 0.95)';
  bar.style.color = '#e2e8f0';
  bar.style.border = '2px solid #ffffff';
  bar.style.borderRadius = '16px';
  bar.style.boxShadow = '-12px 12px 32px rgba(0, 0, 0, 0.65)';
  bar.style.fontFamily = 'monospace';
  bar.style.fontSize = '1.15rem';
  bar.style.textTransform = 'uppercase';
  bar.style.transform = 'translateX(calc(100% + 24px))';
  bar.style.transition = 'transform 0.28s cubic-bezier(0.22, 1, 0.36, 1)';

  const headerEl = document.createElement('div');
  headerEl.textContent = 'TACTICAL STATUS // [TAB] CLOSE';
  headerEl.style.color = '#38bdf8';
  headerEl.style.fontWeight = 'bold';
  headerEl.style.borderBottom = '1px solid #334155';
  headerEl.style.paddingBottom = '0.35rem';

  const sectionEl = document.createElement('span');
  sectionEl.id = 'hud-section';

  const lightsEl = document.createElement('span');
  lightsEl.id = 'hud-lights';

  const timeEl = document.createElement('span');
  timeEl.id = 'hud-time';

  const nightEl = document.createElement('span');
  nightEl.id = 'hud-night';

  const creditsEl = document.createElement('span');
  creditsEl.id = 'hud-credits';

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
    headerEl,
    sectionEl,
    lightsEl,
    timeEl,
    nightEl,
    creditsEl,
    raEl,
    footstepsEl,
    screamsEl,
    roommatesEl,
    audioBtn
  );

  const syncVisibility = (): void => {
    bar.style.transform = open ? 'translateX(0)' : 'translateX(calc(100% + 24px))';
    pill.style.borderColor = open ? '#38bdf8' : '#ffffff';
    pill.style.color = open ? '#38bdf8' : '#ffffff';
  };

  pill.addEventListener('click', () => {
    open = !open;
    syncVisibility();
  });

  host.append(pill, bar);
  host.appendChild(bar);

  const render = (): void => {
    const sectionLabel = graph.hasSection(state.player.location)
      ? graph.getSection(state.player.location).label
      : state.player.location;
    const lightsSeconds = Math.ceil(state.nightState.lightsOnRealSecondsLeft);
    const transitNote = state.player.transition
      ? ` -> ${graph.getSection(state.player.transition.to).label}`
      : '';

    sectionEl.textContent = `Room: ${sectionLabel}${transitNote}`;
    lightsEl.textContent = `Lights: ${state.lights ? 'ON' : 'OFF'} (${lightsSeconds}s left)`;
    timeEl.textContent = `Time: ${formatClock(clock.getCurrentHour(), clock.getCurrentMinuteOfHour())}`;
    nightEl.textContent = `Night: ${state.night}/${cfg.tuning.time.totalNights} (${state.mode})`;
    creditsEl.textContent = `Credits: ${state.credits}`;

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
    const sanityPct = Math.max(0, Math.min(100, state.nightState.sanity));

    const hasAlert =
      sanityPct < 20 ||
      state.nightState.bed.state === 'active' ||
      state.nightState.reaper.state !== 'idle';
    if (!open) {
      pill.style.borderColor = hasAlert ? '#ef4444' : '#475569';
      pill.style.color = hasAlert ? '#fca5a5' : '#e2e8f0';
    }
  };

  render();

  return {
    render,
    toggle(): void {
      open = !open;
      syncVisibility();
    },
    isOpen(): boolean {
      return open;
    },
    destroy(): void {
      pill.remove();
      bar.remove();
    },
  };
}