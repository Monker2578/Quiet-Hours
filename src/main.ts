import { createClockFromConfig } from './core/clock';
import { config } from './core/config';
import { createGameLoop } from './core/loop';

function formatClockTime(hour24: number, minute: number): string {
  const period = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  const paddedMinute = String(minute).padStart(2, '0');
  return `${hour12}:${paddedMinute} ${period}`;
}

function mount(): void {
  const root = document.getElementById('app');
  if (!root) {
    throw new Error('Missing #app container in index.html.');
  }

  root.innerHTML = '';

  const container = document.createElement('main');
  container.style.fontFamily = 'monospace';
  container.style.padding = '1.5rem';

  const heading = document.createElement('h1');
  heading.textContent = 'Quiet Hours';

  const clockDisplay = document.createElement('p');
  clockDisplay.id = 'clock-display';

  const statusDisplay = document.createElement('p');
  statusDisplay.id = 'clock-status';

  const logHeading = document.createElement('h2');
  logHeading.textContent = 'Boundary Log';

  const logList = document.createElement('ul');
  logList.id = 'boundary-log';

  container.append(heading, clockDisplay, statusDisplay, logHeading, logList);
  root.appendChild(container);

  const appendLog = (message: string): void => {
    const item = document.createElement('li');
    item.textContent = message;
    logList.appendChild(item);
  };

  const clock = createClockFromConfig(config);
  const loop = createGameLoop(clock);

  const updateDisplay = (): void => {
    const hour = clock.getCurrentHour();
    const minute = clock.getCurrentMinuteOfHour();
    const elapsedMinutes = clock.getWholeInGameMinutes();
    const totalMinutes = config.tuning.time.nightDurationInGameMinutes;

    clockDisplay.textContent = `Time: ${formatClockTime(hour, minute)} (${elapsedMinutes} / ${totalMinutes} in-game min)`;
    statusDisplay.textContent = clock.isNightComplete()
      ? 'Status: Night complete (7:00 AM)'
      : loop.isPaused()
        ? 'Status: Paused'
        : 'Status: Running';
  };

  loop.onHour((event) => {
    const label = formatClockTime(event.hour, 0);
    const msg = `[Hour] ${label} (${event.inGameMinutes} min elapsed)`;
    console.info(msg);
    appendLog(msg);
  });

  loop.onMidnight((event) => {
    const msg = `[Midnight] 12:00 AM (${event.inGameMinutes} min elapsed)`;
    console.info(msg);
    appendLog(msg);
  });

  loop.onRender(() => {
    updateDisplay();
  });

  updateDisplay();
  loop.start();
}

mount();