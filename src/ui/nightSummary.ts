import type { NightNumber } from '../state/gameState';

export interface NightSummaryData {
  night: NightNumber;
  grade: number;
  payout: number;
  totalCredits: number;
}

export interface NightSummaryView {
  showSummary(data: NightSummaryData, onOpenShop: () => void): void;
  showNextNightTransition(nextNight: NightNumber, onStartNextNight: () => void): void;
  hideAll(): void;
  isVisible(): boolean;
  destroy(): void;
}

export function mountNightSummary(host: HTMLElement): NightSummaryView {
  let visible = false;

  const summaryRoot = document.createElement('div');
  summaryRoot.id = 'night-summary-screen';
  summaryRoot.style.position = 'fixed';
  summaryRoot.style.inset = '0';
  summaryRoot.style.width = '100vw';
  summaryRoot.style.height = '100vh';
  summaryRoot.style.zIndex = '70';
  summaryRoot.style.display = 'none';
  summaryRoot.style.flexDirection = 'column';
  summaryRoot.style.alignItems = 'center';
  summaryRoot.style.justifyContent = 'center';
  summaryRoot.style.gap = '1.5rem';
  summaryRoot.style.background = 'rgba(9, 13, 22, 0.96)';
  summaryRoot.style.color = '#ffffff';
  summaryRoot.style.fontFamily = 'monospace';
  summaryRoot.style.textAlign = 'center';
  summaryRoot.style.padding = '2rem';
  summaryRoot.style.boxSizing = 'border-box';

  const titleEl = document.createElement('h1');
  titleEl.style.margin = '0';
  titleEl.style.fontSize = 'clamp(2.2rem, 4vw, 3.4rem)';
  titleEl.style.fontWeight = '900';
  titleEl.style.letterSpacing = '0.12em';

  const scoreEl = document.createElement('div');
  scoreEl.style.fontSize = '1.35rem';
  scoreEl.style.color = '#e2e8f0';

  const creditsEl = document.createElement('div');
  creditsEl.style.fontSize = '1.25rem';
  creditsEl.style.color = '#4ade80';

  const promptEl = document.createElement('div');
  promptEl.textContent = 'Buy the resources that you need';
  promptEl.style.fontSize = '1.15rem';
  promptEl.style.color = '#cbd5e1';
  promptEl.style.marginTop = '0.5rem';

  const shopBtn = document.createElement('button');
  shopBtn.id = 'night-summary-shop-btn';
  shopBtn.type = 'button';
  shopBtn.className = 'qh-btn';
  shopBtn.textContent = 'SHOP';
  shopBtn.style.marginTop = '0.75rem';
  shopBtn.style.padding = '0.9rem 2.6rem';
  shopBtn.style.background = 'linear-gradient(135deg, #1d4ed8 0%, #090d16 100%)';
  shopBtn.style.color = '#ffffff';
  shopBtn.style.fontSize = '1.25rem';
  shopBtn.style.cursor = 'pointer';

  summaryRoot.append(titleEl, scoreEl, creditsEl, promptEl, shopBtn);

  // Next Night Transition Screen
  const nextRoot = document.createElement('div');
  nextRoot.id = 'next-night-screen';
  nextRoot.style.position = 'fixed';
  nextRoot.style.inset = '0';
  nextRoot.style.width = '100vw';
  nextRoot.style.height = '100vh';
  nextRoot.style.zIndex = '70';
  nextRoot.style.display = 'none';
  nextRoot.style.flexDirection = 'column';
  nextRoot.style.alignItems = 'center';
  nextRoot.style.justifyContent = 'center';
  nextRoot.style.gap = '1.75rem';
  nextRoot.style.background = '#090d16';
  nextRoot.style.color = '#ffffff';
  nextRoot.style.fontFamily = 'monospace';
  nextRoot.style.textAlign = 'center';

  const nextTitleEl = document.createElement('h1');
  nextTitleEl.style.margin = '0';
  nextTitleEl.style.fontSize = 'clamp(2.5rem, 5vw, 4rem)';
  nextTitleEl.style.fontWeight = '900';
  nextTitleEl.style.letterSpacing = '0.16em';

  nextRoot.appendChild(nextTitleEl);
  host.append(summaryRoot, nextRoot);

  let shopClickHandler: (() => void) | null = null;
  shopBtn.addEventListener('click', () => {
    summaryRoot.style.display = 'none';
    visible = false;
    shopClickHandler?.();
  });

  return {
    showSummary(data, onOpenShop): void {
      visible = true;
      nextRoot.style.display = 'none';
      titleEl.textContent = `END OF NIGHT ${data.night}`;
      scoreEl.textContent = `Essay Score: ${data.grade}/100`;
      creditsEl.textContent = `Sleep Credits Earned: +${data.payout} (Total: ${data.totalCredits})`;
      shopClickHandler = onOpenShop;
      summaryRoot.style.display = 'flex';
    },
    showNextNightTransition(nextNight, onStartNextNight): void {
      visible = true;
      summaryRoot.style.display = 'none';
      nextTitleEl.textContent = `NIGHT ${nextNight}`;
      nextRoot.style.display = 'flex';
      window.setTimeout(() => {
        nextRoot.style.display = 'none';
        visible = false;
        onStartNextNight();
      }, 1100);
    },
    hideAll(): void {
      visible = false;
      summaryRoot.style.display = 'none';
      nextRoot.style.display = 'none';
    },
    isVisible(): boolean {
      return visible;
    },
    destroy(): void {
      summaryRoot.remove();
      nextRoot.remove();
    },
  };
}
