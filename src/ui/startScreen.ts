import {
  formatKeyLabel,
  normalizeKeyCode,
  type InputAction,
  type KeybindStore,
} from '../input/keys';

export interface StartScreenCallbacks {
  onStartGame(): void;
  onContinueGame?(): void;
  keybinds: KeybindStore;
  actionLabels: Record<InputAction, string>;
}

export interface StartScreenView {
  show(paused?: boolean): void;
  hide(): void;
  isVisible(): boolean;
  isRebinding(): boolean;
  destroy(): void;
}

const SUIT_COLORS = [
  '#ef4444', // Red
  '#22d3ee', // Cyan
  '#84cc16', // Lime
  '#a855f7', // Purple
  '#f97316', // Orange
  '#eab308', // Yellow
  '#ec4899', // Pink
];

function createCrewmateSvg(suitColor: string): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 220 260');
  svg.style.width = 'min(460px, 42vw)';
  svg.style.height = 'auto';
  svg.style.position = 'relative';
  svg.style.zIndex = '2';

  // Backpack
  const pack = document.createElementNS(ns, 'rect');
  pack.setAttribute('x', '24');
  pack.setAttribute('y', '82');
  pack.setAttribute('width', '34');
  pack.setAttribute('height', '96');
  pack.setAttribute('rx', '16');
  pack.setAttribute('fill', suitColor);
  pack.setAttribute('stroke', '#090d16');
  pack.setAttribute('stroke-width', '8');
  svg.appendChild(pack);

  // Body + legs silhouette
  const body = document.createElementNS(ns, 'path');
  body.setAttribute(
    'd',
    'M 56 76 C 56 32, 164 32, 164 76 L 164 214 C 164 232, 130 232, 126 214 L 122 194 L 98 194 L 94 214 C 90 232, 56 232, 56 214 Z'
  );
  body.setAttribute('fill', suitColor);
  body.setAttribute('stroke', '#090d16');
  body.setAttribute('stroke-width', '8');
  body.setAttribute('stroke-linejoin', 'round');
  svg.appendChild(body);

  // Cyan glass visor
  const visor = document.createElementNS(ns, 'rect');
  visor.setAttribute('x', '98');
  visor.setAttribute('y', '68');
  visor.setAttribute('width', '82');
  visor.setAttribute('height', '46');
  visor.setAttribute('rx', '22');
  visor.setAttribute('fill', '#67e8f9');
  visor.setAttribute('stroke', '#090d16');
  visor.setAttribute('stroke-width', '7');
  svg.appendChild(visor);

  // Visor highlight
  const highlight = document.createElementNS(ns, 'rect');
  highlight.setAttribute('x', '114');
  highlight.setAttribute('y', '78');
  highlight.setAttribute('width', '42');
  highlight.setAttribute('height', '12');
  highlight.setAttribute('rx', '6');
  highlight.setAttribute('fill', 'rgba(255, 255, 255, 0.72)');
  svg.appendChild(highlight);

  return svg;
}

export function mountStartScreen(
  host: HTMLElement,
  callbacks: StartScreenCallbacks
): StartScreenView {
  let visible = true;
  let pausedMode = false;
  let rebinding = false;

  const root = document.createElement('div');
  root.id = 'start-screen';
  root.style.position = 'fixed';
  root.style.inset = '0';
  root.style.width = '100vw';
  root.style.height = '100vh';
  root.style.zIndex = '100';
  root.style.display = 'flex';
  root.style.alignItems = 'center';
  root.style.justifyContent = 'center';
  root.style.background = '#090d16';
  root.style.color = '#ffffff';
  root.style.fontFamily = 'monospace';
  root.style.overflow = 'hidden';

  const splitContainer = document.createElement('div');
  splitContainer.style.display = 'flex';
  splitContainer.style.alignItems = 'center';
  splitContainer.style.justifyContent = 'center';
  splitContainer.style.width = '100%';
  splitContainer.style.maxWidth = '1180px';
  splitContainer.style.margin = '0 auto';
  splitContainer.style.gap = 'clamp(4rem, 8vw, 8rem)';
  splitContainer.style.padding = '3rem';
  splitContainer.style.boxSizing = 'border-box';

  // Left column
  const leftHalf = document.createElement('div');
  leftHalf.style.display = 'flex';
  leftHalf.style.flexDirection = 'column';
  leftHalf.style.alignItems = 'center';
  leftHalf.style.justifyContent = 'center';

  const title = document.createElement('h1');
  title.textContent = 'QUIET HOURS';
  title.style.margin = '0 0 5.5rem 0';
  title.style.fontSize = 'clamp(3.25rem, 5vw, 4.75rem)';
  title.style.fontWeight = '900';
  title.style.letterSpacing = '0.14em';
  title.style.color = '#ffffff';
  title.style.textAlign = 'center';
  title.style.whiteSpace = 'nowrap';

  const buttonGroup = document.createElement('div');
  buttonGroup.style.display = 'flex';
  buttonGroup.style.flexDirection = 'column';
  buttonGroup.style.alignItems = 'center';
  buttonGroup.style.gap = '2.75rem';

  const makeMenuButton = (label: string, id: string): HTMLButtonElement => {
    const btn = document.createElement('button');
    btn.id = id;
    btn.type = 'button';
    btn.className = 'qh-btn';
    btn.textContent = label;
    btn.style.width = '390px';
    btn.style.maxWidth = '80vw';
    btn.style.height = '76px';
    btn.style.borderRadius = '18px';
    btn.style.border = '2px solid #ffffff';
    btn.style.background = 'linear-gradient(135deg, #1d4ed8 0%, #090d16 100%)';
    btn.style.color = '#ffffff';
    btn.style.fontFamily = 'monospace';
    btn.style.fontSize = '1.45rem';
    btn.style.fontWeight = 'bold';
    btn.style.letterSpacing = '0.06em';
    btn.style.cursor = 'pointer';
    return btn;
  };

  const startBtn = makeMenuButton('Start Game', 'start-game-btn');
  const aboutBtn = makeMenuButton('About', 'about-game-btn');
  const settingsBtn = makeMenuButton('Settings', 'settings-game-btn');

  buttonGroup.append(startBtn, aboutBtn, settingsBtn);
  leftHalf.append(title, buttonGroup);

  // Right column
  const rightHalf = document.createElement('div');
  rightHalf.style.display = 'flex';
  rightHalf.style.alignItems = 'center';
  rightHalf.style.justifyContent = 'center';
  rightHalf.style.position = 'relative';

  const glowEl = document.createElement('div');
  glowEl.style.position = 'absolute';
  glowEl.style.width = 'min(720px, 55vw)';
  glowEl.style.height = 'min(720px, 55vw)';
  glowEl.style.borderRadius = '50%';
  glowEl.style.pointerEvents = 'none';
  glowEl.style.zIndex = '1';

  const renderRandomCharacter = (): void => {
    const color = SUIT_COLORS[Math.floor(Math.random() * SUIT_COLORS.length)];
    glowEl.style.background = `radial-gradient(circle, ${color}66 0%, ${color}18 45%, transparent 72%)`;
    rightHalf.innerHTML = '';
    rightHalf.appendChild(glowEl);
    rightHalf.appendChild(createCrewmateSvg(color));
  };
  renderRandomCharacter();

  // Modal overlay (About / Settings)
  const modalOverlay = document.createElement('div');
  modalOverlay.style.position = 'fixed';
  modalOverlay.style.inset = '0';
  modalOverlay.style.background = 'rgba(6, 9, 15, 0.88)';
  modalOverlay.style.display = 'none';
  modalOverlay.style.alignItems = 'center';
  modalOverlay.style.justifyContent = 'center';
  modalOverlay.style.padding = '3rem';
  modalOverlay.style.boxSizing = 'border-box';
  modalOverlay.style.zIndex = '110';

  const modalCard = document.createElement('div');
  modalCard.style.width = 'min(780px, calc(100vw - 48px))';
  modalCard.style.maxHeight = '85vh';
  modalCard.style.overflowY = 'auto';
  modalCard.style.background = '#0f172a';
  modalCard.style.border = '2px solid #ffffff';
  modalCard.style.borderRadius = '16px';
  modalCard.style.padding = '2rem';
  modalCard.style.color = '#e2e8f0';
  modalOverlay.appendChild(modalCard);

  const openAboutModal = (): void => {
    modalCard.innerHTML = '';
    const h2 = document.createElement('h2');
    h2.textContent = 'ABOUT QUIET HOURS';
    h2.style.marginTop = '0';
    h2.style.color = '#38bdf8';
    h2.style.fontSize = '1.6rem';

    const sections: Array<{ heading: string; body: string }> = [
      {
        heading: 'PREMISE & OBJECTIVE',
        body: 'Survive 5 nights from 11:00 PM to 7:00 AM in your college suite while finishing your nightly essay quota on your Dorm laptop ([T]) before the 7:00 AM turn-in deadline.',
      },
      {
        heading: 'CORE SURVIVAL MECHANICS',
        body: 'Manage your Sanity (base drain over time, 2x drain during active encounters, hallucinations at 0 sanity), conserve your limited Lights budget ([E] in Dorm), keep Fresh Air / Ventilation active in the Bathroom or Balcony to clear screen blur, and manage Credits & Supplies (Candy, Small/Big Water Bottles, Microwave Ramen) between nights.',
      },
      {
        heading: 'THREATS & ENTITIES',
        body: 'Watch out for the Bed (pulls you in if lights are off — mash [E] to resist), Stalker (kitchen shadow), Reaper (sound-sensitive — crouch [C] and avoid running [Shift]), Window Knocker (lock windows [F]), Roommates (roam, exit via the suite door, and wake up if you scream), and RA Visits ([Y]/[N]).',
      },
      {
        heading: 'CONTROLS SUMMARY',
        body: 'WASD to move between rooms, [Shift] to run, [C] to crouch, [E] to interact/resist, [F] to toggle windows, [T] to open your Dorm laptop, [1]-[5] for inventory hotbar, [Tab] for the slide-out HUD, and [M] for the Pause Menu.',
      },
    ];

    modalCard.appendChild(h2);
    for (const sec of sections) {
      const sh = document.createElement('h3');
      sh.textContent = sec.heading;
      sh.style.color = '#f8fafc';
      sh.style.margin = '1.1rem 0 0.35rem 0';
      sh.style.fontSize = '1.05rem';

      const p = document.createElement('p');
      p.textContent = sec.body;
      p.style.margin = '0';
      p.style.lineHeight = '1.55';
      p.style.fontSize = '0.95rem';
      p.style.color = '#cbd5e1';

      modalCard.append(sh, p);
    }

    const backWrap = document.createElement('div');
    backWrap.style.marginTop = '2rem';
    backWrap.style.padding = '0.5rem';
    const backBtn = makeMenuButton('Back', 'about-back-btn');
    backBtn.style.width = '180px';
    backBtn.style.height = '52px';
    backBtn.style.fontSize = '1.1rem';
    backBtn.addEventListener('click', () => {
      modalOverlay.style.display = 'none';
    });
    backWrap.appendChild(backBtn);
    modalCard.appendChild(backWrap);
    modalOverlay.style.display = 'flex';
  };

  const openSettingsModal = (): void => {
    modalCard.innerHTML = '';
    const h2 = document.createElement('h2');
    h2.textContent = 'SETTINGS // CONTROLS & KEYBINDS';
    h2.style.marginTop = '0';
    h2.style.color = '#38bdf8';

    const statusMsg = document.createElement('div');
    statusMsg.style.minHeight = '1.4rem';
    statusMsg.style.marginBottom = '0.75rem';
    statusMsg.style.color = '#7dd3fc';
    statusMsg.style.fontSize = '0.92rem';

    const kbList = document.createElement('div');
    kbList.style.display = 'flex';
    kbList.style.flexDirection = 'column';
    kbList.style.gap = '0.5rem';
    kbList.style.marginBottom = '1.75rem';

    const renderKeybinds = (): void => {
      kbList.innerHTML = '';
      const bindings = callbacks.keybinds.getBindings();
      for (const action of Object.keys(bindings) as InputAction[]) {
        const row = document.createElement('div');
        row.style.display = 'flex';
        row.style.justifyContent = 'space-between';
        row.style.alignItems = 'center';
        row.style.fontSize = '0.95rem';
        row.style.padding = '0.2rem 0';

        const name = document.createElement('span');
        name.textContent = callbacks.actionLabels[action];

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'qh-btn';
        btn.textContent = formatKeyLabel(bindings[action]);
        btn.style.background = '#1e293b';
        btn.style.color = '#e2e8f0';
        btn.style.border = '1.5px solid #64748b';
        btn.style.borderRadius = '6px';
        btn.style.padding = '0.3rem 0.8rem';
        btn.style.fontFamily = 'monospace';
        btn.style.cursor = 'pointer';
        btn.addEventListener('click', () => {
          rebinding = true;
          btn.textContent = 'Press key...';
          statusMsg.textContent = `Listening for new key for ${callbacks.actionLabels[action]}...`;
          const onKey = (ev: KeyboardEvent): void => {
            ev.preventDefault();
            ev.stopPropagation();
            window.removeEventListener('keydown', onKey, true);
            rebinding = false;
            const normalized = normalizeKeyCode(ev.code || ev.key);
            const res = callbacks.keybinds.rebind(action, normalized);
            if (res.ok) {
              statusMsg.textContent = `Rebound ${callbacks.actionLabels[action]} to ${formatKeyLabel(normalized)}.`;
            } else {
              statusMsg.textContent = `Cannot bind ${formatKeyLabel(normalized)} (${res.reason}).`;
            }
            renderKeybinds();
          };
          window.addEventListener('keydown', onKey, true);
        });

        row.append(name, btn);
        kbList.appendChild(row);
      }
    };
    renderKeybinds();

    const btnRow = document.createElement('div');
    btnRow.style.display = 'flex';
    btnRow.style.gap = '2rem';
    btnRow.style.padding = '0.5rem 0';

    const resetBtn = makeMenuButton('Reset Defaults', 'settings-reset-btn');
    resetBtn.style.width = '220px';
    resetBtn.style.height = '52px';
    resetBtn.style.fontSize = '1.05rem';
    resetBtn.addEventListener('click', () => {
      callbacks.keybinds.reset();
      statusMsg.textContent = 'Reset all keybinds to defaults.';
      renderKeybinds();
    });

    const backBtn = makeMenuButton('Back', 'settings-back-btn');
    backBtn.style.width = '150px';
    backBtn.style.height = '52px';
    backBtn.style.fontSize = '1.05rem';
    backBtn.addEventListener('click', () => {
      modalOverlay.style.display = 'none';
    });

    btnRow.append(resetBtn, backBtn);
    modalCard.append(h2, statusMsg, kbList, btnRow);
    modalOverlay.style.display = 'flex';
  };

  startBtn.addEventListener('click', () => {
    visible = false;
    root.style.display = 'none';
    if (pausedMode && callbacks.onContinueGame) {
      callbacks.onContinueGame();
    } else {
      callbacks.onStartGame();
    }
  });
  aboutBtn.addEventListener('click', openAboutModal);
  settingsBtn.addEventListener('click', openSettingsModal);

  splitContainer.append(leftHalf, rightHalf);
  root.append(splitContainer, modalOverlay);
  host.appendChild(root);

  return {
    show(paused = false): void {
      pausedMode = paused;
      startBtn.textContent = paused ? 'Continue Game' : 'Start Game';
      renderRandomCharacter();
      visible = true;
      root.style.display = 'flex';
    },
    hide(): void {
      visible = false;
      root.style.display = 'none';
    },
    isVisible(): boolean {
      return visible;
    },
    isRebinding(): boolean {
      return rebinding;
    },
    destroy(): void {
      root.remove();
    },
  };
}
