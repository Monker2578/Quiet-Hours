export interface EssayNotificationsView {
  show(message: string): void;
  clear(): void;
  destroy(): void;
}

const EDGE_POSITIONS: Array<{ top?: string; bottom?: string; left?: string; right?: string }> = [
  { top: '14%', left: '3%' },
  { top: '18%', right: '3%' },
  { bottom: '22%', left: '3%' },
  { bottom: '18%', right: '3%' },
];

export function mountEssayNotifications(host: HTMLElement): EssayNotificationsView {
  const container = document.createElement('div');
  container.id = 'essay-notifications';
  container.style.position = 'fixed';
  container.style.inset = '0';
  container.style.pointerEvents = 'none';
  container.style.zIndex = '85';
  host.appendChild(container);

  let posIndex = 0;

  return {
    show(message: string): void {
      const pos = EDGE_POSITIONS[posIndex % EDGE_POSITIONS.length];
      posIndex += 1;

      const el = document.createElement('div');
      el.textContent = message;
      el.style.position = 'fixed';
      if (pos.top) el.style.top = pos.top;
      if (pos.bottom) el.style.bottom = pos.bottom;
      if (pos.left) el.style.left = pos.left;
      if (pos.right) el.style.right = pos.right;
      el.style.maxWidth = '240px';
      el.style.padding = '0.6rem 0.9rem';
      el.style.background = 'rgba(11, 14, 20, 0.88)';
      el.style.border = '1px solid rgba(248, 113, 113, 0.65)';
      el.style.borderRadius = '10px';
      el.style.color = '#fecaca';
      el.style.fontFamily = 'monospace';
      el.style.fontSize = '0.85rem';
      el.style.fontStyle = 'italic';
      el.style.boxShadow = '0 8px 24px rgba(0, 0, 0, 0.6)';
      el.style.opacity = '0';
      el.style.transition = 'opacity 450ms ease';

      container.appendChild(el);
      requestAnimationFrame(() => {
        el.style.opacity = '1';
      });

      window.setTimeout(() => {
        el.style.opacity = '0';
        window.setTimeout(() => {
          el.remove();
        }, 480);
      }, 2520);
    },
    clear(): void {
      container.replaceChildren();
    },
    destroy(): void {
      container.remove();
    },
  };
}
