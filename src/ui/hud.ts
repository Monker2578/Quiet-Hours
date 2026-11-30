import type { GameClock } from '../core/clock';
import { config as defaultConfig, type GameConfig } from '../core/config';
import { gameEvents, type EventBus } from '../core/events';
import type { GameState } from '../state/gameState';

export interface HudView {
  render(): void;
  destroy(): void;
}

function formatClockTime(hour24: number, minute: number): string {
  const period = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  const paddedMinute = String(minute).padStart(2, '0');
  return `${hour12}:${paddedMinute} ${period}`;
}

export function mountHud(
  container: HTMLElement,
  state: GameState,
  clock: GameClock,
  cfg: GameConfig = defaultConfig,
  bus: EventBus = gameEvents
): HudView {
  const bar = document.createElement('header');
  bar.id = 'game-hud';
  bar.style.border = '1px solid #555';
  bar.style.padding = '0.75rem 1rem';
  bar.style.marginBottom = '1rem';
  bar.style.display = 'flex';
  bar.style.flexWrap = 'wrap';
  bar.style.alignItems = 'center';
  bar.style.gap = '1.25rem';

  const sanityWrap = document.createElement('div');
  const sanityLabel = document.createElement('span');
  sanityLabel.id = 'hud-sanity-text';

  const sanityMeter = document.createElement('progress');
  sanityMeter.id = 'hud-sanity-bar';
  sanityMeter.max = cfg.tuning.sanity.max;
  sanityMeter.style.marginLeft = '0.5rem';
  sanityWrap.append(sanityLabel, sanityMeter);

  const timeLabel = document.createElement('span');
  timeLabel.id = 'hud-time';

  const creditsLabel = document.createElement('span');
  creditsLabel.id = 'hud-credits';

  const nightLabel = document.createElement('span');
  nightLabel.id = 'hud-night';

  const screamsLabel = document.createElement('span');
  screamsLabel.id = 'hud-screams';

  bar.append(sanityWrap, timeLabel, creditsLabel, nightLabel, screamsLabel);
  container.appendChild(bar);

  const render = (): void => {
    const sanity = state.nightState.sanity;
    sanityLabel.textContent = `Sanity: ${sanity}/${cfg.tuning.sanity.max}`;
    sanityMeter.value = sanity;

    const hour = clock.getCurrentHour();
    const minute = clock.getCurrentMinuteOfHour();
    timeLabel.textContent = `Time: ${formatClockTime(hour, minute)} (Night ${state.night})`;
    creditsLabel.textContent = `Credits: ${state.credits}`;
    nightLabel.textContent = `Mode: ${state.mode}`;
    screamsLabel.textContent = `Screams: ${state.screamsLeft}`;
  };

  const unsubSanity = bus.on('sanityChanged', () => render());
  const unsubCredits = bus.on('creditsChanged', () => render());

  render();

  return {
    render,
    destroy(): void {
      unsubSanity();
      unsubCredits();
      bar.remove();
    },
  };
}