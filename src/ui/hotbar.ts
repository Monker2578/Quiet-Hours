import { config as defaultConfig, type GameConfig } from '../core/config';
import type { GameState } from '../state/gameState';

export interface HotbarCallbacks {
  onUseSlot(slot: 1 | 2 | 3 | 4 | 5): void;
}

export interface HotbarView {
  render(): void;
  setSelectedSlot(slot: 1 | 2 | 3 | 4 | 5): void;
  getSelectedSlot(): 1 | 2 | 3 | 4 | 5;
  destroy(): void;
}

interface SlotElements {
  button: HTMLButtonElement;
  badgeEl: HTMLSpanElement;
  subEl: HTMLSpanElement;
}

export function mountHotbar(
  host: HTMLElement,
  state: Readonly<GameState>,
  callbacks: HotbarCallbacks,
  cfg: GameConfig = defaultConfig
): HotbarView {
  const container = document.createElement('div');
  container.id = 'inventory-hotbar';
  container.style.position = 'fixed';
  container.style.bottom = '12px';
  container.style.left = '50%';
  container.style.transform = 'translateX(-50%)';
  container.style.zIndex = '35';
  container.style.display = 'flex';
  container.style.gap = '0.5rem';
  container.style.padding = '0.45rem 0.65rem';
  container.style.background = 'rgba(15, 23, 42, 0.92)';
  container.style.border = '2px solid #475569';
  container.style.borderRadius = '10px';
  container.style.boxShadow = '0 10px 24px rgba(0, 0, 0, 0.55)';
  container.style.fontFamily = 'monospace';

  const slotDefs: Array<{ slot: 1 | 2 | 3 | 4 | 5; key: string; icon: string; label: string }> = [
    { slot: 1, key: '1', icon: '🍬', label: 'CANDY' },
    { slot: 2, key: '2', icon: '🧴', label: 'SM BTL' },
    { slot: 3, key: '3', icon: '💧', label: 'LG BTL' },
    { slot: 4, key: '4', icon: '🍜', label: 'RAMEN' },
    { slot: 5, key: '5', icon: '📢', label: 'SCREAM' },
  ];

  const slots = new Map<1 | 2 | 3 | 4 | 5, SlotElements>();
  let selectedSlot: 1 | 2 | 3 | 4 | 5 = 1;

  for (const def of slotDefs) {
    const btn = document.createElement('button');
    btn.id = `hotbar-slot-${def.slot}`;
    btn.type = 'button';
    btn.style.position = 'relative';
    btn.style.display = 'flex';
    btn.style.flexDirection = 'column';
    btn.style.alignItems = 'center';
    btn.style.justifyContent = 'center';
    btn.style.width = '74px';
    btn.style.height = '62px';
    btn.style.background = '#1e293b';
    btn.style.color = '#e2e8f0';
    btn.style.border = '1.5px solid #475569';
    btn.style.borderRadius = '7px';
    btn.style.cursor = 'pointer';
    btn.style.padding = '0.2rem';
    btn.style.fontFamily = 'monospace';

    const keyEl = document.createElement('span');
    keyEl.textContent = def.key;
    keyEl.style.position = 'absolute';
    keyEl.style.top = '3px';
    keyEl.style.left = '5px';
    keyEl.style.fontSize = '0.68rem';
    keyEl.style.color = '#94a3b8';

    const badgeEl = document.createElement('span');
    badgeEl.style.position = 'absolute';
    badgeEl.style.top = '3px';
    badgeEl.style.right = '5px';
    badgeEl.style.fontSize = '0.68rem';
    badgeEl.style.fontWeight = 'bold';
    badgeEl.style.color = '#38bdf8';

    const iconEl = document.createElement('span');
    iconEl.textContent = def.icon;
    iconEl.style.fontSize = '1.15rem';
    iconEl.style.lineHeight = '1.1';
    iconEl.style.marginTop = '0.25rem';

    const subEl = document.createElement('span');
    subEl.textContent = def.label;
    subEl.style.fontSize = '0.62rem';
    subEl.style.fontWeight = 'bold';
    subEl.style.marginTop = '0.15rem';

    btn.append(keyEl, badgeEl, iconEl, subEl);
    btn.addEventListener('click', () => {
      callbacks.onUseSlot(def.slot);
    });

    container.appendChild(btn);
    slots.set(def.slot, { button: btn, badgeEl, subEl });
  }

  host.appendChild(container);

  const setSlotVisual = (
    slot: 1 | 2 | 3 | 4 | 5,
    badge: string,
    sub: string,
    enabled: boolean
  ): void => {
    const el = slots.get(slot);
    if (!el) return;
    el.badgeEl.textContent = badge;
    el.subEl.textContent = sub;
    el.button.disabled = !enabled;
    el.button.style.opacity = enabled ? '1' : '0.42';
    const isSelected = slot === selectedSlot;
    el.button.style.borderColor = isSelected ? '#38bdf8' : enabled ? '#64748b' : '#334155';
    el.button.style.boxShadow = isSelected ? '0 0 12px rgba(56, 189, 248, 0.55)' : 'none';
    el.button.style.cursor = enabled ? 'pointer' : 'not-allowed';
  };

  const render = (): void => {
    // Slot 1: Candy
    setSlotVisual(1, `x${state.inventory.candy}`, 'CANDY', state.inventory.candy > 0);

    // Slot 2: Small Bottle
    const smallWater = state.nightState.waterLevel.small;
    const smallMax = cfg.tuning.supplies.smallBottle.capacityDrinks;
    const canUseSmall = smallWater > 0 || state.player.location === 'kitchen';
    setSlotVisual(
      2,
      `${smallWater}/${smallMax}`,
      smallWater === 0 && state.player.location === 'kitchen' ? 'REFILL' : 'SM BTL',
      canUseSmall
    );

    // Slot 3: Big Bottle
    const bigWater = state.nightState.waterLevel.big;
    const bigMax = cfg.tuning.supplies.bigBottle.capacityDrinks;
    const canUseBig = bigWater > 0 || state.player.location === 'kitchen';
    setSlotVisual(
      3,
      `${bigWater}/${bigMax}`,
      bigWater === 0 && state.player.location === 'kitchen' ? 'REFILL' : 'LG BTL',
      canUseBig
    );

    // Slot 4: Instant Ramen
    const mw = state.nightState.microwave;
    let ramenBadge = 'RAW';
    let ramenEnabled = state.inventory.ramen > 0;
    if (mw.stage === 'poured') {
      ramenBadge = 'WATERED';
      ramenEnabled = true;
    } else if (mw.stage === 'cooking') {
      ramenBadge = 'COOKING';
      ramenEnabled = false;
    } else if (mw.stage === 'ready') {
      ramenBadge = 'READY';
      ramenEnabled = true;
    }
    setSlotVisual(4, `${ramenBadge}`, `RAMEN x${state.inventory.ramen}`, ramenEnabled);

    // Slot 5: Scream
    const screamsAllowed = cfg.tuning.modes[state.mode].screamsAllowed;
    setSlotVisual(
      5,
      screamsAllowed ? `${state.screamsLeft}` : 'LOCKED',
      'SCREAM',
      screamsAllowed && state.screamsLeft > 0
    );
  };

  render();

  return {
    render,
    setSelectedSlot(slot: 1 | 2 | 3 | 4 | 5): void {
      selectedSlot = slot;
      render();
    },
    getSelectedSlot(): 1 | 2 | 3 | 4 | 5 {
      return selectedSlot;
    },
    destroy(): void {
      container.remove();
    },
  };
}
