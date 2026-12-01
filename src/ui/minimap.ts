import { config as defaultConfig, type GameConfig } from '../core/config';
import type { GameState } from '../state/gameState';
import type { SectionGraph, SectionId } from '../world/map';
import { getRoomObstacles, ROOM_GEOMETRIES } from '../world/roomView';
import { isClosed } from '../world/windows';

export interface MinimapView {
  update(state: GameState): void;
  openFullscreen(): void;
  closeFullscreen(): void;
  isFullscreenOpen(): boolean;
  show(): void;
  hide(): void;
  destroy(): void;
}

const ROOMMATE_COLORS = ['#f472b6', '#facc15', '#a78bfa', '#fb923c'];

function drawFloorplan(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  graph: SectionGraph,
  state: GameState
): void {
  ctx.clearRect(0, 0, width, height);

  const sections = graph.getAllSections();
  if (sections.length === 0) return;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const s of sections) {
    minX = Math.min(minX, s.layout.x);
    minY = Math.min(minY, s.layout.y);
    maxX = Math.max(maxX, s.layout.x + s.layout.width);
    maxY = Math.max(maxY, s.layout.y + s.layout.height);
  }

  const mapW = Math.max(1, maxX - minX);
  const mapH = Math.max(1, maxY - minY);
  const pad = Math.min(width, height) * 0.08;
  const scale = Math.min((width - pad * 2) / mapW, (height - pad * 2) / mapH);
  const offsetX = (width - mapW * scale) / 2 - minX * scale;
  const offsetY = (height - mapH * scale) / 2 - minY * scale;

  const toScreenX = (x: number) => x * scale + offsetX;
  const toScreenY = (y: number) => y * scale + offsetY;

  // Draw connections / corridors
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = Math.max(2, scale * 0.18);
  for (const s of sections) {
    const cx1 = toScreenX(s.layout.x + s.layout.width / 2);
    const cy1 = toScreenY(s.layout.y + s.layout.height / 2);
    for (const adjId of s.adjacent) {
      if (s.id < adjId) {
        const adj = graph.getSection(adjId);
        const cx2 = toScreenX(adj.layout.x + adj.layout.width / 2);
        const cy2 = toScreenY(adj.layout.y + adj.layout.height / 2);
        ctx.beginPath();
        ctx.moveTo(cx1, cy1);
        ctx.lineTo(cx2, cy2);
        ctx.stroke();
      }
    }
  }

  // Draw rooms
  for (const s of sections) {
    const rx = toScreenX(s.layout.x);
    const ry = toScreenY(s.layout.y);
    const rw = s.layout.width * scale;
    const rh = s.layout.height * scale;
    const isCurrent = state.player.location === s.id;

    ctx.fillStyle = isCurrent
      ? 'rgba(56, 189, 248, 0.25)'
      : s.playerAccessible
        ? 'rgba(30, 41, 59, 0.9)'
        : 'rgba(15, 23, 42, 0.65)';
    ctx.fillRect(rx, ry, rw, rh);

    // Miniature furniture silhouettes
    const secId = s.id as SectionId;
    const geom = ROOM_GEOMETRIES[secId];
    if (geom) {
      const obstacles = getRoomObstacles(secId);
      ctx.fillStyle = 'rgba(148, 163, 184, 0.25)';
      for (const obs of obstacles) {
        const ox = rx + (obs.x / geom.width) * rw;
        const oy = ry + (obs.y / geom.height) * rh;
        const ow = Math.max(2, (obs.w / geom.width) * rw);
        const oh = Math.max(2, (obs.h / geom.height) * rh);
        ctx.fillRect(ox, oy, ow, oh);
      }

      // Locked window indicator (blue wall rectangle)
      if (geom.window) {
        const wState = geom.window.which === 'dorm' ? state.windows.dorm : state.windows.commonRoom;
        ctx.fillStyle = isClosed(wState) ? '#38bdf8' : '#f59e0b';
        if (geom.window.wall === 'top') {
          const wx = rx + geom.window.offset * rw - (geom.window.width / geom.width) * rw * 0.5;
          const ww = Math.max(6, (geom.window.width / geom.width) * rw);
          ctx.fillRect(wx, ry - 2, ww, 4);
        } else if (geom.window.wall === 'left') {
          const wy = ry + geom.window.offset * rh - (geom.window.width / geom.height) * rh * 0.5;
          const wh = Math.max(6, (geom.window.width / geom.height) * rh);
          ctx.fillRect(rx - 2, wy, 4, wh);
        }
      }
    }

    ctx.strokeStyle = !s.playerAccessible ? '#a855f7' : isCurrent ? '#38bdf8' : '#64748b';
    ctx.lineWidth = isCurrent || !s.playerAccessible ? 2.5 : 1.5;
    ctx.strokeRect(rx, ry, rw, rh);

    if (width >= 400) {
      ctx.fillStyle = isCurrent ? '#e0f2fe' : '#cbd5e1';
      ctx.font = `bold ${Math.max(10, Math.floor(scale * 0.28))}px monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const label =
        s.id === 'suite'
          ? state.mode === 'triple'
            ? 'SUITEMATE 1 & 2'
            : 'SUITEMATE 1'
          : s.label.toUpperCase();
      ctx.fillText(label, rx + rw / 2, ry + rh / 2);
    }
  }

  // Draw suite door indicator between dorm and north-hallway
  if (graph.hasSection('dorm') && graph.hasSection('north-hallway')) {
    const dorm = graph.getSection('dorm');
    const nh = graph.getSection('north-hallway');
    const dx = toScreenX((dorm.layout.x + dorm.layout.width / 2 + nh.layout.x + nh.layout.width / 2) / 2);
    const dy = toScreenY((dorm.layout.y + dorm.layout.height / 2 + nh.layout.y + nh.layout.height / 2) / 2);
    ctx.fillStyle = state.suiteDoor === 'closed' ? '#ef4444' : '#22c55e';
    ctx.beginPath();
    ctx.arc(dx, dy, Math.max(3.5, scale * 0.14), 0, Math.PI * 2);
    ctx.fill();
  }

  // Draw roommates
  state.roommates.forEach((rm, idx) => {
    if (!graph.hasSection(rm.location)) return;
    const sec = graph.getSection(rm.location);
    const offsetAngle = (idx + 1) * 1.1;
    const rx = toScreenX(sec.layout.x + sec.layout.width / 2) + Math.cos(offsetAngle) * Math.max(6, scale * 0.25);
    const ry = toScreenY(sec.layout.y + sec.layout.height / 2) + Math.sin(offsetAngle) * Math.max(6, scale * 0.25);
    const r = Math.max(4.5, Math.min(10, scale * 0.22));
    ctx.fillStyle = ROOMMATE_COLORS[idx % ROOMMATE_COLORS.length];
    ctx.beginPath();
    ctx.arc(rx, ry, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  });

  // Draw player
  if (graph.hasSection(state.player.location)) {
    const pSec = graph.getSection(state.player.location);
    const px = toScreenX(pSec.layout.x + pSec.layout.width / 2);
    const py = toScreenY(pSec.layout.y + pSec.layout.height / 2);
    const pr = Math.max(5.5, Math.min(12, scale * 0.26));
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

export function mountMinimap(
  host: HTMLElement,
  graph: SectionGraph,
  cfg: GameConfig = defaultConfig
): MinimapView {
  void cfg;
  let fullscreenOpen = false;
  let lastState: GameState | null = null;

  const widget = document.createElement('div');
  widget.id = 'minimap-widget';
  widget.style.position = 'fixed';
  widget.style.top = '16px';
  widget.style.left = '16px';
  widget.style.width = '210px';
  widget.style.height = '150px';
  widget.style.border = '2px solid #ffffff';
  widget.style.borderRadius = '14px';
  widget.style.background = 'rgba(11, 14, 20, 0.92)';
  widget.style.cursor = 'pointer';
  widget.style.zIndex = '30';
  widget.style.transformOrigin = 'top left';
  widget.style.transition = 'transform 0.34s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.34s ease';
  widget.style.overflow = 'hidden';
  widget.style.display = 'none';

  widget.addEventListener('mouseenter', () => {
    widget.style.transform = 'scale(1.1)';
    widget.style.boxShadow = '0 0 18px rgba(56, 189, 248, 0.35)';
  });
  widget.addEventListener('mouseleave', () => {
    widget.style.transform = 'scale(1)';
    widget.style.boxShadow = 'none';
  });

  const miniCanvas = document.createElement('canvas');
  miniCanvas.width = 210;
  miniCanvas.height = 150;
  miniCanvas.style.width = '100%';
  miniCanvas.style.height = '100%';
  miniCanvas.style.display = 'block';
  widget.appendChild(miniCanvas);

  // Fullscreen map overlay
  const overlay = document.createElement('div');
  overlay.id = 'fullscreen-map-overlay';
  overlay.style.position = 'fixed';
  overlay.style.inset = '0';
  overlay.style.width = '100vw';
  overlay.style.height = '100vh';
  overlay.style.background = '#0b0e14';
  overlay.style.zIndex = '60';
  overlay.style.display = 'none';

  const fullCanvas = document.createElement('canvas');
  fullCanvas.style.position = 'absolute';
  fullCanvas.style.top = '50%';
  fullCanvas.style.left = '50%';
  fullCanvas.style.transform = 'translate(-50%, -50%)';
  overlay.appendChild(fullCanvas);

  const escBtn = document.createElement('button');
  escBtn.id = 'fullscreen-map-esc-btn';
  escBtn.type = 'button';
  escBtn.className = 'qh-btn';
  escBtn.textContent = 'ESC';
  escBtn.style.position = 'fixed';
  escBtn.style.top = '22px';
  escBtn.style.left = '22px';
  escBtn.style.transformOrigin = 'top left';
  escBtn.style.padding = '0.55rem 1.25rem';
  escBtn.style.background = 'rgba(15, 23, 42, 0.9)';
  escBtn.style.color = '#ffffff';
  escBtn.style.fontSize = '1rem';
  escBtn.style.cursor = 'pointer';
  escBtn.style.zIndex = '61';
  overlay.appendChild(escBtn);

  const legend = document.createElement('div');
  legend.id = 'minimap-legend';
  legend.style.position = 'absolute';
  legend.style.top = '10px';
  legend.style.right = '10px';
  legend.style.background = 'rgba(11, 14, 20, 0.92)';
  legend.style.border = '1px solid #475569';
  legend.style.borderRadius = '10px';
  legend.style.padding = '0.75rem 1rem';
  legend.style.color = '#ffffff';
  legend.style.fontFamily = 'monospace';
  legend.style.fontSize = '0.82rem';
  legend.style.lineHeight = '1.55';
  legend.style.zIndex = '61';
  legend.innerHTML = [
    '<div style="color:#38bdf8;font-weight:bold;margin-bottom:4px;">MAP LEGEND</div>',
    '<div><span style="color:#38bdf8;">●</span> Cyan Crewmate: You</div>',
    '<div><span style="color:#f472b6;">●</span> Colored Crewmate: Suitemate / Roommate</div>',
    '<div><span style="color:#22c55e;">■</span>/<span style="color:#ef4444;">■</span> Green / Red Bar: Open / Closed Door</div>',
    '<div><span style="color:#38bdf8;">▬</span> Blue Wall Tab: Locked Window</div>',
    '<div><span style="color:#a855f7;">□</span> Purple Outline: Suitemate Dorm</div>',
  ].join('');
  overlay.appendChild(legend);

  const miniLegend = document.createElement('div');
  miniLegend.id = 'minimap-mini-legend';
  miniLegend.style.position = 'absolute';
  miniLegend.style.top = '6px';
  miniLegend.style.right = '6px';
  miniLegend.style.background = 'rgba(11, 14, 20, 0.85)';
  miniLegend.style.border = '1px solid #334155';
  miniLegend.style.borderRadius = '6px';
  miniLegend.style.padding = '3px 5px';
  miniLegend.style.color = '#ffffff';
  miniLegend.style.fontFamily = 'monospace';
  miniLegend.style.fontSize = '8px';
  miniLegend.style.lineHeight = '1.25';
  miniLegend.style.pointerEvents = 'none';
  miniLegend.innerHTML = [
    '<div><span style="color:#38bdf8;">●</span> You</div>',
    '<div><span style="color:#f472b6;">●</span> Mate</div>',
    '<div><span style="color:#22c55e;">■</span>/<span style="color:#ef4444;">■</span> Door</div>',
    '<div><span style="color:#38bdf8;">▬</span> Win</div>',
    '<div><span style="color:#a855f7;">□</span> Suite</div>',
  ].join('');
  widget.appendChild(miniLegend);

  const resizeFullCanvas = () => {
    const w = Math.min(window.innerWidth * 0.86, 1100);
    const h = Math.min(window.innerHeight * 0.82, 760);
    fullCanvas.width = Math.max(320, Math.floor(w));
    fullCanvas.height = Math.max(240, Math.floor(h));
    if (lastState && fullscreenOpen) {
      const fctx = fullCanvas.getContext('2d');
      if (fctx) drawFloorplan(fctx, fullCanvas.width, fullCanvas.height, graph, lastState);
    }
  };

  const openFullscreen = () => {
    fullscreenOpen = true;
    overlay.style.display = 'block';
    resizeFullCanvas();
  };

  const closeFullscreen = () => {
    fullscreenOpen = false;
    overlay.style.display = 'none';
  };

  widget.addEventListener('click', openFullscreen);
  escBtn.addEventListener('click', closeFullscreen);

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && fullscreenOpen) {
      e.preventDefault();
      e.stopPropagation();
      closeFullscreen();
    }
  };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('resize', resizeFullCanvas);

  host.append(widget, overlay);

  return {
    update(state: GameState): void {
      lastState = state;
      const mctx = miniCanvas.getContext('2d');
      if (mctx) {
        drawFloorplan(mctx, miniCanvas.width, miniCanvas.height, graph, state);
      }
      if (fullscreenOpen) {
        const fctx = fullCanvas.getContext('2d');
        if (fctx) {
          drawFloorplan(fctx, fullCanvas.width, fullCanvas.height, graph, state);
        }
      }
    },
    openFullscreen,
    closeFullscreen,
    isFullscreenOpen(): boolean {
      return fullscreenOpen;
    },
    show(): void {
      widget.style.display = 'block';
    },
    hide(): void {
      widget.style.display = 'none';
      closeFullscreen();
    },
    destroy(): void {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', resizeFullCanvas);
      widget.remove();
      overlay.remove();
    },
  };
}
