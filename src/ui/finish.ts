import { config as defaultConfig, type GameConfig } from '../core/config';
import {
  computeOverallGrade,
  resolveLetterGrade,
  type GameState,
} from '../state/gameState';

export interface FinishViewOptions {
  onNewRun: () => void;
  cfg?: GameConfig;
}

export interface FinishView {
  show(state: Readonly<GameState>): void;
  hide(): void;
  isVisible(): boolean;
  destroy(): void;
}

export function mountFinishScreen(
  host: HTMLElement,
  options: FinishViewOptions
): FinishView {
  const cfg = options.cfg ?? defaultConfig;

  const panel = document.createElement('section');
  panel.id = 'finish-closing-screen';
  panel.style.display = 'none';
  panel.style.border = '2px solid #2ecc71';
  panel.style.backgroundColor = '#0c1c14';
  panel.style.color = '#d4efdf';
  panel.style.padding = '1.25rem';
  panel.style.marginBottom = '0.75rem';
  panel.style.fontFamily = 'monospace';

  const titleEl = document.createElement('h2');
  titleEl.style.margin = '0 0 0.5rem 0';
  titleEl.textContent = 'FINALS COMPLETE — YOU SURVIVED ALL 5 NIGHTS';

  const narrativeEl = document.createElement('p');
  narrativeEl.style.margin = '0 0 1rem 0';
  narrativeEl.style.lineHeight = '1.45';
  narrativeEl.textContent = cfg.text.endings.finish;

  const gradeBannerEl = document.createElement('p');
  gradeBannerEl.id = 'finish-overall-grade';
  gradeBannerEl.style.margin = '0 0 0.75rem 0';
  gradeBannerEl.style.fontWeight = 'bold';
  gradeBannerEl.style.fontSize = '1.05rem';

  const tableEl = document.createElement('table');
  tableEl.id = 'finish-nights-table';
  tableEl.style.borderCollapse = 'collapse';
  tableEl.style.width = '100%';
  tableEl.style.marginBottom = '0.9rem';

  const statsEl = document.createElement('p');
  statsEl.style.margin = '0 0 1rem 0';

  const playAgainBtn = document.createElement('button');
  playAgainBtn.type = 'button';
  playAgainBtn.id = 'finish-new-run-btn';
  playAgainBtn.textContent = 'Play Again (New Run)';
  playAgainBtn.addEventListener('click', () => {
    options.onNewRun();
  });

  panel.append(titleEl, narrativeEl, gradeBannerEl, tableEl, statsEl, playAgainBtn);
  host.appendChild(panel);

  let visible = false;

  return {
    show(state: Readonly<GameState>): void {
      visible = true;
      const overall = computeOverallGrade(state.nightResults);
      const letter = resolveLetterGrade(overall, cfg);
      const totalEarned = state.nightResults.reduce((acc, r) => acc + r.payout, 0);

      gradeBannerEl.textContent = `Overall Course Grade: ${overall}% (${letter})`;

      tableEl.innerHTML = '';
      const thead = document.createElement('thead');
      const headRow = document.createElement('tr');
      for (const label of ['Night', 'Essay Grade', 'Mistakes', 'Words Typed', 'Credits Earned']) {
        const th = document.createElement('th');
        th.textContent = label;
        th.style.textAlign = 'left';
        th.style.borderBottom = '1px solid #2ecc71';
        th.style.padding = '0.25rem 0.5rem';
        headRow.appendChild(th);
      }
      thead.appendChild(headRow);
      tableEl.appendChild(thead);

      const tbody = document.createElement('tbody');
      for (const result of state.nightResults) {
        const tr = document.createElement('tr');
        const cells = [
          `Night ${result.night}`,
          `${result.grade}%`,
          String(result.mistakes),
          String(result.wordsTyped),
          String(result.payout),
        ];
        for (const text of cells) {
          const td = document.createElement('td');
          td.textContent = text;
          td.style.padding = '0.25rem 0.5rem';
          td.style.borderBottom = '1px solid #1e4631';
          tr.appendChild(td);
        }
        tbody.appendChild(tr);
      }
      tableEl.appendChild(tbody);

      statsEl.textContent = `Mode: ${state.mode} | Final Credits: ${state.credits} (Earned: ${totalEarned}) | Screams Left: ${state.screamsLeft} | Ramen Eaten: ${state.ramenEaten}`;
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
