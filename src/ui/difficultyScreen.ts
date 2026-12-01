import { config as defaultConfig, type GameConfig, type GameMode } from '../core/config';

export interface DifficultyScreenCallbacks {
  onSelectDifficulty(mode: GameMode): void;
  onBack(): void;
}

export interface DifficultyScreenView {
  show(): void;
  hide(): void;
  isVisible(): boolean;
  destroy(): void;
}

export function mountDifficultyScreen(
  host: HTMLElement,
  callbacks: DifficultyScreenCallbacks,
  cfg: GameConfig = defaultConfig
): DifficultyScreenView {
  let visible = false;

  const root = document.createElement('div');
  root.id = 'difficulty-screen';
  root.style.position = 'fixed';
  root.style.inset = '0';
  root.style.width = '100vw';
  root.style.height = '100vh';
  root.style.zIndex = '105';
  root.style.display = 'none';
  root.style.flexDirection = 'column';
  root.style.alignItems = 'center';
  root.style.justifyContent = 'center';
  root.style.background = '#090d16';
  root.style.color = '#ffffff';
  root.style.fontFamily = 'monospace';
  root.style.padding = '3rem';
  root.style.boxSizing = 'border-box';
  root.style.overflow = 'hidden';

  const title = document.createElement('h1');
  title.textContent = 'CHOOSE YOUR DIFFICULTY';
  title.style.margin = '0 0 3rem 0';
  title.style.fontSize = 'clamp(2rem, 3.6vw, 3.2rem)';
  title.style.fontWeight = '900';
  title.style.letterSpacing = '0.12em';
  title.style.color = '#ffffff';
  title.style.textAlign = 'center';

  const cardsRow = document.createElement('div');
  cardsRow.style.display = 'flex';
  cardsRow.style.flexWrap = 'wrap';
  cardsRow.style.justifyContent = 'center';
  cardsRow.style.alignItems = 'stretch';
  cardsRow.style.gap = '130px';
  cardsRow.style.padding = '3rem 4rem';
  cardsRow.style.maxWidth = '1280px';

  const singleCfg = cfg.tuning.modes.single;
  const doubleCfg = cfg.tuning.modes.double;
  const tripleCfg = cfg.tuning.modes.triple;

  const cards: Array<{
    mode: GameMode;
    title: string;
    gradient: string;
    hoverColor: string;
    bullets: string[];
  }> = [
    {
      mode: 'triple',
      title: 'TRIPLE',
      gradient:
        'linear-gradient(180deg, rgba(22, 163, 74, 0.65) 0%, #090d16 45%, #090d16 100%)',
      hoverColor: '#4ade80',
      bullets: [
        'Essay Quota: 2,000 words per night',
        'Roommates: 2 active roommates (sleep at 3:00 AM)',
        `Screams: ${tripleCfg.screamsAllowed ? 'Enabled (high wake-up & door risk)' : 'Disabled'}`,
        'Water Filter Refills: Locked until 3:00 AM',
        `Mistake Penalty: -${tripleCfg.mistakePenalty} points per essay mistake`,
      ],
    },
    {
      mode: 'double',
      title: 'DOUBLE',
      gradient:
        'linear-gradient(180deg, rgba(202, 138, 4, 0.65) 0%, #090d16 45%, #090d16 100%)',
      hoverColor: '#facc15',
      bullets: [
        'Essay Quota: 1,750 words per night',
        'Roommates: 1 active suitemate (sleeps at 3:00 AM)',
        `Screams: ${doubleCfg.screamsAllowed ? 'Enabled (10 total budget — wakes roommates)' : 'Disabled'}`,
        'Water Filter Refills: Locked until 1:00 AM',
        `Mistake Penalty: -${doubleCfg.mistakePenalty} points per essay mistake`,
      ],
    },
    {
      mode: 'single',
      title: 'SINGLE',
      gradient:
        'linear-gradient(180deg, rgba(220, 38, 38, 0.65) 0%, #090d16 45%, #090d16 100%)',
      hoverColor: '#f87171',
      bullets: [
        'Essay Quota: 1,500 words per night',
        'Roommates: 0 (solo suite — no roommate movement)',
        `Screams: ${singleCfg.screamsAllowed ? 'Enabled' : 'Disabled (no roommates to alert)'}`,
        'Water Filter Refills: Available starting at 11:00 PM',
        `Mistake Penalty: -${singleCfg.mistakePenalty} point per essay mistake`,
      ],
    },
  ];

  const neutralBg = 'linear-gradient(135deg, #16213e 0%, #090d16 100%)';

  for (const card of cards) {
    const btn = document.createElement('button');
    btn.id = `difficulty-${card.mode}-btn`;
    btn.type = 'button';
    btn.className = 'qh-btn';
    btn.style.width = '270px';
    btn.style.minHeight = '340px';
    btn.style.borderRadius = '18px';
    btn.style.border = '2px solid #ffffff';
    btn.style.background = neutralBg;
    btn.style.color = '#ffffff';
    btn.style.padding = '0';
    btn.style.display = 'flex';
    btn.style.flexDirection = 'column';
    btn.style.alignItems = 'stretch';
    btn.style.justifyContent = 'flex-start';
    btn.style.textAlign = 'left';
    btn.style.fontFamily = 'monospace';
    btn.style.cursor = 'pointer';
    btn.style.overflow = 'hidden';

    const h2 = document.createElement('div');
    h2.textContent = card.title;
    h2.style.width = '100%';
    h2.style.boxSizing = 'border-box';
    h2.style.textAlign = 'center';
    h2.style.fontSize = '1.85rem';
    h2.style.fontWeight = '900';
    h2.style.letterSpacing = '0.1em';
    h2.style.padding = '1rem 1.25rem';
    h2.style.borderBottom = '2px solid #ffffff';
    h2.style.color = '#ffffff';
    h2.style.transition = 'color 0.34s ease';

    const ul = document.createElement('ul');
    ul.style.margin = '0';
    ul.style.padding = '1.1rem 1.35rem 1.35rem 2.35rem';
    ul.style.display = 'flex';
    ul.style.flexDirection = 'column';
    ul.style.gap = '0.55rem';
    ul.style.fontSize = '1.05rem';
    ul.style.lineHeight = '1.4';
    ul.style.color = '#ffffff';
    ul.style.transition = 'color 0.34s ease';

    for (const b of card.bullets) {
      const li = document.createElement('li');
      li.textContent = b;
      ul.appendChild(li);
    }

    const setHoverColor = (hovered: boolean): void => {
      const c = hovered ? card.hoverColor : '#ffffff';
      btn.style.background = hovered ? card.gradient : neutralBg;
      h2.style.color = c;
      ul.style.color = c;
    };
    btn.addEventListener('mouseenter', () => setHoverColor(true));
    btn.addEventListener('mouseleave', () => setHoverColor(false));
    btn.addEventListener('focus', () => setHoverColor(true));
    btn.addEventListener('blur', () => setHoverColor(false));

    btn.append(h2, ul);
    btn.addEventListener('click', () => {
      visible = false;
      root.style.display = 'none';
      callbacks.onSelectDifficulty(card.mode);
    });
    cardsRow.appendChild(btn);
  }

  const backBtn = document.createElement('button');
  backBtn.id = 'difficulty-back-btn';
  backBtn.type = 'button';
  backBtn.className = 'qh-btn';
  backBtn.textContent = 'Back';
  backBtn.style.marginTop = '4.5rem';
  backBtn.style.width = '200px';
  backBtn.style.height = '56px';
  backBtn.style.borderRadius = '16px';
  backBtn.style.border = '2px solid #ffffff';
  backBtn.style.textTransform = 'uppercase';
  backBtn.style.background = 'linear-gradient(135deg, #1d4ed8 0%, #090d16 100%)';
  backBtn.style.color = '#ffffff';
  backBtn.style.fontFamily = 'monospace';
  backBtn.style.fontSize = '1.2rem';
  backBtn.style.fontWeight = 'bold';
  backBtn.style.cursor = 'pointer';
  backBtn.addEventListener('click', () => {
    visible = false;
    root.style.display = 'none';
    callbacks.onBack();
  });

  root.append(title, cardsRow, backBtn);
  host.appendChild(root);

  return {
    show(): void {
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
    destroy(): void {
      root.remove();
    },
  };
}
