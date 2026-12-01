import type { QuickTimeSnapshot } from '../encounters/quickTime';

export interface QuickTimeOverlayView {
  update(snapshot: QuickTimeSnapshot): void;
  destroy(): void;
}

function getActionPrompt(entityId: QuickTimeSnapshot['entityId']): string {
  switch (entityId) {
    case 'bed':
      return 'PRESS E TO ESCAPE';
    case 'stalker':
      return 'PRESS E TO STRUGGLE';
    case 'knocker':
      return 'PRESS E TO CLOSE WINDOW';
    default:
      return 'PRESS E';
  }
}

export function mountQuickTimeOverlay(host: HTMLElement): QuickTimeOverlayView {
  const root = document.createElement('div');
  root.id = 'qte-overlay';
  root.style.position = 'fixed';
  root.style.inset = '0';
  root.style.display = 'none';
  root.style.alignItems = 'center';
  root.style.justifyContent = 'center';
  root.style.zIndex = '90';
  root.style.pointerEvents = 'none';

  const card = document.createElement('div');
  card.style.background = 'rgba(11, 14, 20, 0.94)';
  card.style.border = '2px solid #ffffff';
  card.style.borderRadius = '18px';
  card.style.padding = '1.5rem 2rem';
  card.style.width = 'min(460px, 90vw)';
  card.style.boxShadow = '0 20px 50px rgba(0, 0, 0, 0.8)';
  card.style.display = 'flex';
  card.style.flexDirection = 'column';
  card.style.alignItems = 'center';
  card.style.gap = '0.9rem';
  card.style.fontFamily = 'monospace';
  card.style.color = '#ffffff';

  const keyboardWrap = document.createElement('div');
  keyboardWrap.style.position = 'relative';
  keyboardWrap.style.width = '340px';
  keyboardWrap.style.height = '130px';

  keyboardWrap.innerHTML = `
    <svg viewBox="0 0 340 130" width="340" height="130" style="display:block;">
      <rect x="4" y="4" width="332" height="122" rx="12" fill="#111827" stroke="#475569" stroke-width="2"/>
      <!-- Top row -->
      <rect x="16" y="16" width="26" height="24" rx="4" fill="#1e293b" stroke="#334155"/>
      <rect x="46" y="16" width="26" height="24" rx="4" fill="#1e293b" stroke="#334155"/>
      <rect x="76" y="16" width="26" height="24" rx="4" fill="#1e293b" stroke="#334155"/>
      <rect x="106" y="16" width="26" height="24" rx="4" fill="#1e293b" stroke="#334155"/>
      <rect x="136" y="16" width="26" height="24" rx="4" fill="#1e293b" stroke="#334155"/>
      <rect x="166" y="16" width="26" height="24" rx="4" fill="#1e293b" stroke="#334155"/>
      <rect x="196" y="16" width="26" height="24" rx="4" fill="#1e293b" stroke="#334155"/>
      <rect x="226" y="16" width="26" height="24" rx="4" fill="#1e293b" stroke="#334155"/>
      <rect x="256" y="16" width="26" height="24" rx="4" fill="#1e293b" stroke="#334155"/>
      <rect x="286" y="16" width="38" height="24" rx="4" fill="#1e293b" stroke="#334155"/>
      <!-- QWERTY row with highlighted E key -->
      <rect x="16" y="46" width="36" height="26" rx="4" fill="#1e293b" stroke="#334155"/>
      <rect x="56" y="46" width="26" height="26" rx="4" fill="#1e293b" stroke="#334155"/>
      <rect x="86" y="46" width="26" height="26" rx="4" fill="#1e293b" stroke="#334155"/>
      <rect id="qte-e-key" x="116" y="46" width="28" height="26" rx="5" fill="#dc2626" stroke="#ffffff" stroke-width="2"/>
      <text x="130" y="63" text-anchor="middle" fill="#ffffff" font-family="monospace" font-size="14" font-weight="bold">E</text>
      <rect x="148" y="46" width="26" height="26" rx="4" fill="#1e293b" stroke="#334155"/>
      <rect x="178" y="46" width="26" height="26" rx="4" fill="#1e293b" stroke="#334155"/>
      <rect x="208" y="46" width="26" height="26" rx="4" fill="#1e293b" stroke="#334155"/>
      <rect x="238" y="46" width="26" height="26" rx="4" fill="#1e293b" stroke="#334155"/>
      <rect x="268" y="46" width="26" height="26" rx="4" fill="#1e293b" stroke="#334155"/>
      <rect x="298" y="46" width="26" height="26" rx="4" fill="#1e293b" stroke="#334155"/>
      <!-- Spacebar row -->
      <rect x="16" y="80" width="44" height="28" rx="4" fill="#1e293b" stroke="#334155"/>
      <rect x="66" y="80" width="180" height="28" rx="4" fill="#1e293b" stroke="#334155"/>
      <rect x="252" y="80" width="72" height="28" rx="4" fill="#1e293b" stroke="#334155"/>
    </svg>
  `;

  const promptEl = document.createElement('div');
  promptEl.style.position = 'absolute';
  promptEl.style.inset = '0';
  promptEl.style.display = 'flex';
  promptEl.style.alignItems = 'center';
  promptEl.style.justifyContent = 'center';
  promptEl.style.fontSize = '1.25rem';
  promptEl.style.fontWeight = '900';
  promptEl.style.letterSpacing = '0.08em';
  promptEl.style.textShadow = '0 2px 8px rgba(0, 0, 0, 0.95)';
  promptEl.style.color = '#ffffff';
  promptEl.style.pointerEvents = 'none';
  keyboardWrap.appendChild(promptEl);

  const counterEl = document.createElement('div');
  counterEl.style.fontSize = '0.95rem';
  counterEl.style.color = '#cbd5e1';

  const progressTrack = document.createElement('div');
  progressTrack.style.width = '100%';
  progressTrack.style.height = '10px';
  progressTrack.style.background = '#1e293b';
  progressTrack.style.borderRadius = '999px';
  progressTrack.style.overflow = 'hidden';

  const progressFill = document.createElement('div');
  progressFill.style.height = '100%';
  progressFill.style.width = '0%';
  progressFill.style.background = '#38bdf8';
  progressFill.style.transition = 'width 80ms linear';
  progressTrack.appendChild(progressFill);

  const timerTrack = document.createElement('div');
  timerTrack.style.width = '100%';
  timerTrack.style.height = '6px';
  timerTrack.style.background = '#1e293b';
  timerTrack.style.borderRadius = '999px';
  timerTrack.style.overflow = 'hidden';

  const timerFill = document.createElement('div');
  timerFill.style.height = '100%';
  timerFill.style.width = '100%';
  timerFill.style.background = '#ef4444';
  timerTrack.appendChild(timerFill);

  card.append(keyboardWrap, counterEl, progressTrack, timerTrack);
  root.appendChild(card);
  host.appendChild(root);

  let lastPresses = 0;

  return {
    update(snapshot: QuickTimeSnapshot): void {
      if (!snapshot.active) {
        root.style.display = 'none';
        lastPresses = 0;
        return;
      }

      root.style.display = 'flex';
      promptEl.textContent = getActionPrompt(snapshot.entityId);
      counterEl.textContent = `PRESSES: ${snapshot.presses} / ${snapshot.pressesRequired}`;

      const pct = Math.min(100, (snapshot.presses / Math.max(1, snapshot.pressesRequired)) * 100);
      progressFill.style.width = `${pct}%`;

      const timePct = Math.max(0, Math.min(100, (snapshot.remainingRealSeconds / 6) * 100));
      timerFill.style.width = `${timePct}%`;

      const eKey = keyboardWrap.querySelector('#qte-e-key') as SVGRectElement | null;
      if (eKey) {
        if (snapshot.presses > lastPresses) {
          eKey.setAttribute('fill', '#f87171');
          eKey.setAttribute('y', '48');
        } else {
          eKey.setAttribute('fill', '#dc2626');
          eKey.setAttribute('y', '46');
        }
      }
      lastPresses = snapshot.presses;
    },
    destroy(): void {
      root.remove();
    },
  };
}
