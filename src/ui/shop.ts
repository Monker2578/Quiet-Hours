import { config as defaultConfig, type GameConfig } from '../core/config';
import { gameEvents, type EventBus, type ShopItemId } from '../core/events';
import type { GameState } from '../state/gameState';
import { canAfford, getItemPrice, purchase } from '../systems/economy';

export interface ShopScreen {
  render(): void;
  setOpen(open: boolean): void;
  isOpen(): boolean;
  destroy(): void;
}

interface ShopCatalogEntry {
  id: ShopItemId;
  label: string;
  description: string;
}

const CATALOG: readonly ShopCatalogEntry[] = [
  { id: 'candy', label: 'Candy', description: '+20 sanity (instant)' },
  { id: 'ramen', label: 'Instant Ramen', description: '+60 sanity (pour water + 3m microwave)' },
  { id: 'smallBottle', label: 'Small Water Bottle', description: 'Holds 3 drinks (+10 sanity each)' },
  { id: 'bigBottle', label: 'Big Water Bottle', description: 'Holds 10 drinks (+10 sanity each)' },
];

export function mountShopScreen(
  container: HTMLElement,
  state: GameState,
  cfg: GameConfig = defaultConfig,
  bus: EventBus = gameEvents,
  onStateMutated?: () => void,
  onConfirmPurchase?: () => void
): ShopScreen {
  let open = false;
  let statusMessage = '';

  const wrapper = document.createElement('section');
  wrapper.id = 'shop-screen';
  wrapper.style.border = '1px solid #555';
  wrapper.style.padding = '1rem';
  wrapper.style.marginTop = '1rem';
  wrapper.style.display = 'none';

  const title = document.createElement('h2');
  title.textContent = 'Between-Nights Supply Shop';

  const summary = document.createElement('p');
  summary.id = 'shop-summary';

  const list = document.createElement('div');
  list.style.display = 'grid';
  list.style.gap = '0.5rem';

  const feedback = document.createElement('p');
  feedback.id = 'shop-feedback';
  feedback.style.minHeight = '1.25rem';

  wrapper.append(title, summary, list, feedback);
  container.appendChild(wrapper);

  const render = (): void => {
    wrapper.style.display = open ? 'block' : 'none';
    const ramenCap = cfg.tuning.supplies.ramen.gameCap;
    const ramenRemaining = Math.max(0, ramenCap - state.ramenEaten);
    summary.textContent = `Credits: ${state.credits} | Ramen cap remaining: ${ramenRemaining} / ${ramenCap} (eaten: ${state.ramenEaten}, owned: ${state.inventory.ramen})`;
    feedback.textContent = statusMessage;

    list.innerHTML = '';
    for (const entry of CATALOG) {
      const row = document.createElement('div');
      row.style.display = 'flex';
      row.style.alignItems = 'center';
      row.style.justifyContent = 'space-between';
      row.style.gap = '0.75rem';
      row.style.borderBottom = '1px solid #333';
      row.style.paddingBottom = '0.4rem';

      const price = getItemPrice(entry.id, cfg);
      const owned = state.inventory[entry.id];

      const info = document.createElement('span');
      info.textContent = `${entry.label} (${price} cr) — ${entry.description} [Owned: ${owned}]`;

      const actionArea = document.createElement('span');
      actionArea.style.display = 'flex';
      actionArea.style.alignItems = 'center';
      actionArea.style.gap = '0.5rem';

      let disabledReason = '';
      if (
        entry.id === 'ramen' &&
        state.ramenEaten + state.inventory.ramen >= cfg.tuning.supplies.ramen.gameCap
      ) {
        disabledReason = 'Whole-game ramen cap reached';
      } else if (!canAfford(state, entry.id, 1, cfg)) {
        disabledReason = 'Insufficient credits';
      }

      if (disabledReason) {
        const reasonSpan = document.createElement('small');
        reasonSpan.textContent = disabledReason;
        actionArea.appendChild(reasonSpan);
      }

      const buyBtn = document.createElement('button');
      buyBtn.type = 'button';
      buyBtn.className = 'qh-btn';
      buyBtn.textContent = `Buy (${price})`;
      buyBtn.style.padding = '0.45rem 1rem';
      buyBtn.style.background = '#1e293b';
      buyBtn.style.color = '#ffffff';
      buyBtn.style.cursor = 'pointer';
      buyBtn.disabled = disabledReason.length > 0;
      buyBtn.addEventListener('click', () => {
        const result = purchase(state, entry.id, 1, cfg, bus);
        if (result.ok) {
          statusMessage = `Bought 1 ${entry.label} for ${result.cost} credits (${result.creditsLeft} left).`;
        } else {
          statusMessage = `Purchase rejected (${entry.label}): ${result.reason}.`;
        }
        render();
        onStateMutated?.();
      });

      actionArea.appendChild(buyBtn);
      row.append(info, actionArea);
      list.appendChild(row);
    }
  };

  const confirmBtn = document.createElement('button');
  confirmBtn.id = 'shop-confirm-btn';
  confirmBtn.type = 'button';
  confirmBtn.className = 'qh-btn';
  confirmBtn.textContent = 'CONFIRM PURCHASE';
  confirmBtn.style.marginTop = '1.25rem';
  confirmBtn.style.padding = '0.8rem 2rem';
  confirmBtn.style.background = 'linear-gradient(135deg, #15803d 0%, #090d16 100%)';
  confirmBtn.style.color = '#ffffff';
  confirmBtn.style.fontSize = '1.05rem';
  confirmBtn.style.cursor = 'pointer';
  confirmBtn.addEventListener('click', () => {
    open = false;
    render();
    onConfirmPurchase?.();
  });
  wrapper.appendChild(confirmBtn);

  const unsubCredits = bus.on('creditsChanged', () => render());
  const unsubConsumed = bus.on('itemConsumed', () => render());

  render();

  return {
    render,
    setOpen(nextOpen: boolean): void {
      open = nextOpen;
      render();
    },
    isOpen(): boolean {
      return open;
    },
    destroy(): void {
      unsubCredits();
      unsubConsumed();
      wrapper.remove();
    },
  };
}