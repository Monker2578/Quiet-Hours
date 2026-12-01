import { config as defaultConfig, type GameConfig } from '../core/config';
import type { GameOverCause } from '../core/events';
import type { GameState } from '../state/gameState';

export interface HospitalViewOptions {
  onResumeCheckpoint: () => void;
  onReturnToTitle: () => void;
  cfg?: GameConfig;
}

export interface HospitalView {
  show(cause: GameOverCause, state: Readonly<GameState>, hasCheckpoint: boolean): void;
  hide(): void;
  isVisible(): boolean;
  destroy(): void;
}

const CAUSE_LABELS: Record<GameOverCause, string> = {
  bed: 'Consumed by the Bed',
  reaper: 'Caught by the Reaper',
  knocker: 'Claimed by the Knocker',
  stalker: 'Ambushed by the Stalker',
  ra: 'Evicted by the RA',
  scream: 'Overwhelmed (No Screams Left)',
  essay: 'Failed Essay Turn-In',
};

function resolveNarrative(cause: GameOverCause, cfg: GameConfig): string {
  const hospital = cfg.text.endings.hospital;
  if (
    cause === 'bed' ||
    cause === 'reaper' ||
    cause === 'knocker' ||
    cause === 'stalker' ||
    cause === 'ra'
  ) {
    return hospital[cause];
  }
  return 'You wake up under fluorescent hospital lights with no memory of how you got here.';
}

export function mountHospitalScreen(
  host: HTMLElement,
  options: HospitalViewOptions
): HospitalView {
  const cfg = options.cfg ?? defaultConfig;

  const panel = document.createElement('section');
  panel.id = 'hospital-ending-screen';
  panel.style.display = 'none';
  panel.style.border = '2px solid #c0392b';
  panel.style.backgroundColor = '#1b0d10';
  panel.style.color = '#f8d7da';
  panel.style.padding = '1.25rem';
  panel.style.marginBottom = '0.75rem';
  panel.style.fontFamily = 'monospace';

  const titleEl = document.createElement('h2');
  titleEl.style.margin = '0 0 0.5rem 0';

  const causeEl = document.createElement('p');
  causeEl.style.margin = '0 0 0.5rem 0';
  causeEl.style.fontWeight = 'bold';

  const memoryEl = document.createElement('blockquote');
  memoryEl.style.margin = '0 0 0.9rem 0';
  memoryEl.style.paddingLeft = '0.75rem';
  memoryEl.style.borderLeft = '3px solid #e74c3c';
  memoryEl.style.fontStyle = 'italic';

  const statsEl = document.createElement('div');
  statsEl.style.marginBottom = '0.9rem';
  statsEl.style.fontSize = '0.95rem';

  const gradesEl = document.createElement('p');
  gradesEl.style.margin = '0 0 0.9rem 0';

  const actionsRow = document.createElement('div');
  actionsRow.style.display = 'flex';
  actionsRow.style.gap = '0.75rem';
  actionsRow.style.flexWrap = 'wrap';

  const resumeBtn = document.createElement('button');
  resumeBtn.type = 'button';
  resumeBtn.id = 'hospital-resume-btn';
  resumeBtn.addEventListener('click', () => {
    options.onResumeCheckpoint();
  });

  const titleBtn = document.createElement('button');
  titleBtn.type = 'button';
  titleBtn.id = 'hospital-title-btn';
  titleBtn.textContent = 'New Run / Return to Title';
  titleBtn.addEventListener('click', () => {
    options.onReturnToTitle();
  });

  actionsRow.append(resumeBtn, titleBtn);
  panel.append(titleEl, causeEl, memoryEl, statsEl, gradesEl, actionsRow);
  host.appendChild(panel);

  let visible = false;

  return {
    show(cause: GameOverCause, state: Readonly<GameState>, hasCheckpoint: boolean): void {
      visible = true;
      titleEl.textContent = `HOSPITAL ENDING — Night ${state.night} / ${cfg.tuning.time.totalNights}`;
      causeEl.textContent = `Cause: ${CAUSE_LABELS[cause]}`;
      memoryEl.textContent = resolveNarrative(cause, cfg);
      statsEl.textContent = `Mode: ${state.mode} | Credits: ${state.credits} | Screams Left: ${state.screamsLeft} | Ramen Eaten: ${state.ramenEaten}`;

      if (state.nightResults.length > 0) {
        const gradeSummary = state.nightResults
          .map((r) => `N${r.night}: ${r.grade}%`)
          .join(' | ');
        gradesEl.textContent = `Completed Nights: ${gradeSummary}`;
      } else {
        gradesEl.textContent = 'Completed Nights: None yet';
      }

      resumeBtn.style.display = hasCheckpoint ? 'inline-block' : 'none';
      resumeBtn.textContent = `Resume Night ${state.night} (From Checkpoint)`;
      panel.style.display = 'block';
    },

    hide(): void {
      visible = false;
      panel.style.display = 'none';
    },

    isVisible(): boolean {
      return visible;
    },

    destroy(): void {
      panel.remove();
    },
  };
}
