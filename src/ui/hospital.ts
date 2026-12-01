import { config as defaultConfig, type GameConfig } from '../core/config';
import type { GameOverCause } from '../core/events';

export interface HospitalPlaceholderView {
  show(cause: GameOverCause): void;
  hide(): void;
  isVisible(): boolean;
  destroy(): void;
}

export function mountHospitalPlaceholder(
  host: HTMLElement,
  onRestartNight: () => void,
  cfg: GameConfig = defaultConfig
): HospitalPlaceholderView {
  const panel = document.createElement('section');
  panel.id = 'hospital-gameover-placeholder';
  panel.style.display = 'none';
  panel.style.border = '2px solid #c0392b';
  panel.style.backgroundColor = '#1b0d10';
  panel.style.color = '#f8d7da';
  panel.style.padding = '1rem';
  panel.style.marginBottom = '0.75rem';
  panel.style.fontFamily = 'monospace';

  const titleEl = document.createElement('h2');
  titleEl.style.margin = '0 0 0.5rem 0';

  const causeEl = document.createElement('p');
  causeEl.style.margin = '0 0 0.5rem 0';

  const memoryEl = document.createElement('blockquote');
  memoryEl.style.margin = '0 0 0.75rem 0';
  memoryEl.style.paddingLeft = '0.75rem';
  memoryEl.style.borderLeft = '3px solid #e74c3c';
  memoryEl.style.fontStyle = 'italic';

  const restartBtn = document.createElement('button');
  restartBtn.type = 'button';
  restartBtn.textContent = 'Reset Night (Placeholder Resume)';
  restartBtn.addEventListener('click', () => {
    onRestartNight();
  });

  panel.append(titleEl, causeEl, memoryEl, restartBtn);
  host.appendChild(panel);

  let visible = false;

  const resolveMemoryLine = (cause: GameOverCause): string => {
    const hospital = cfg.text.endings.hospital;
    if (cause === 'bed' || cause === 'stalker' || cause === 'reaper' || cause === 'knocker') {
      return hospital[cause];
    }
    return 'You wake up under fluorescent hospital lights.';
  };

  return {
    show(cause: GameOverCause): void {
      visible = true;
      titleEl.textContent = 'GAME OVER — Hospital (Placeholder)';
      causeEl.textContent = `Cause: ${cause}`;
      memoryEl.textContent = resolveMemoryLine(cause);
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