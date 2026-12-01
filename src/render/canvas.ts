import { config as defaultConfig, type GameConfig } from '../core/config';
import type { QuickTimeSnapshot } from '../encounters/quickTime';
import { formatKeyLabel } from '../input/keys';
import type { GameState } from '../state/gameState';
import { isRoomLit } from '../systems/lights';
import {
  getDormInteractivePoints,
  getKitchenInteractivePoints,
  getRoomObstacles,
  ROOM_GEOMETRIES,
  type DoorwayDef,
  type LocalPlayerPos,
  type RoomGeometry,
} from '../world/roomView';
import { isClosed } from '../world/windows';
import { computeHallucinationIntensity } from './blur';

export interface RenderContextExtras {
  quickTime?: QuickTimeSnapshot;
  quickTimeKeyCode?: string;
  laptopOpen?: boolean;
  localPos?: LocalPlayerPos;
  selectedSlot?: 1 | 2 | 3 | 4 | 5;
}

export interface WorldSkin {
  render(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    state: Readonly<GameState>,
    cfg: GameConfig,
    extras?: RenderContextExtras
  ): void;
}

function drawCrewmate(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  crouching = false
): void {
  ctx.save();
  ctx.translate(x, y);
  if (crouching) {
    ctx.scale(1, 0.78);
  }
  // Backpack
  ctx.fillStyle = color;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(-17, -8, 8, 18, 4);
  ctx.fill();
  ctx.stroke();

  // Body
  ctx.beginPath();
  ctx.roundRect(-12, -16, 24, 30, 11);
  ctx.fill();
  ctx.stroke();

  // Visor
  ctx.fillStyle = '#bae6fd';
  ctx.beginPath();
  ctx.roundRect(-2, -11, 14, 9, 4);
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

function drawRoomProps(ctx: CanvasRenderingContext2D, geom: RoomGeometry, state: Readonly<GameState>): void {
  ctx.save();
  const obstacles = getRoomObstacles(geom.id);

  for (const obs of obstacles) {
    ctx.save();
    if (obs.kind === 'bed') {
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(obs.x, obs.y, obs.w, obs.h, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(obs.x + 8, obs.y + 8, 28, obs.h - 16);
      ctx.fillStyle = '#334155';
      ctx.fillRect(obs.x + 44, obs.y + 6, obs.w - 50, obs.h - 12);
    } else if (obs.kind === 'desk') {
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2;
      ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
      ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(obs.x + obs.w * 0.3, obs.y + 14, 44, 28);
      ctx.strokeStyle = '#0f172a';
      ctx.strokeRect(obs.x + obs.w * 0.3, obs.y + 14, 44, 28);
    } else if (obs.kind === 'chair') {
      ctx.fillStyle = '#475569';
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(obs.x, obs.y, obs.w, obs.h, 6);
      ctx.fill();
      ctx.stroke();
    } else if (obs.kind === 'lamp') {
      ctx.fillStyle = state.lights ? '#fde047' : '#64748b';
      ctx.beginPath();
      ctx.arc(obs.x + obs.w / 2, obs.y + obs.h / 2, obs.w / 2 - 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else if (obs.kind === 'closet') {
      ctx.fillStyle = '#27272a';
      ctx.strokeStyle = '#52525b';
      ctx.lineWidth = 2;
      ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
      ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);
      ctx.beginPath();
      ctx.moveTo(obs.x + obs.w / 2, obs.y);
      ctx.lineTo(obs.x + obs.w / 2, obs.y + obs.h);
      ctx.stroke();
    } else if (obs.kind === 'fridge') {
      ctx.fillStyle = '#cbd5e1';
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(obs.x, obs.y, obs.w, obs.h, 6);
      ctx.fill();
      ctx.stroke();
    } else if (obs.kind === 'counter') {
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 2;
      ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
      ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);
      ctx.fillStyle = '#0284c7';
      ctx.beginPath();
      ctx.arc(obs.x + obs.w / 2, obs.y + 38, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(obs.x + 18, obs.y + 84, 70, 44);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(obs.x + 22, obs.y + 154, 64, 48);
    } else if (obs.kind === 'table') {
      ctx.fillStyle = '#475569';
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(obs.x, obs.y, obs.w, obs.h, 8);
      ctx.fill();
      ctx.stroke();
    } else if (obs.kind === 'couch') {
      ctx.fillStyle = '#312e81';
      ctx.strokeStyle = '#6366f1';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(obs.x, obs.y, obs.w, obs.h, 10);
      ctx.fill();
      ctx.stroke();
    } else if (obs.kind === 'bookshelf') {
      ctx.fillStyle = '#3f2e21';
      ctx.strokeStyle = '#785a40';
      ctx.lineWidth = 2;
      ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
      ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);
    } else if (obs.kind === 'shower') {
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
      ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);
    } else if (obs.kind === 'toilet') {
      ctx.fillStyle = '#e2e8f0';
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(obs.x, obs.y, obs.w, obs.h, 10);
      ctx.fill();
      ctx.stroke();
    } else if (obs.kind === 'sink') {
      ctx.fillStyle = '#cbd5e1';
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2;
      ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
      ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);
    }
    ctx.restore();
  }

  if (geom.id === 'north-hallway' || geom.id === 'south-hallway') {
    ctx.fillStyle = 'rgba(99, 102, 241, 0.16)';
    ctx.fillRect(24, 24, geom.width - 48, geom.height - 48);
  } else if (geom.id === 'balcony') {
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 3;
    for (let rx = 20; rx < geom.width; rx += 28) {
      ctx.beginPath();
      ctx.moveTo(rx, 6);
      ctx.lineTo(rx, 18);
      ctx.stroke();
    }
  } else if (geom.id === 'dorm') {
    const sw = getDormInteractivePoints().lightSwitch;
    ctx.fillStyle = state.lights ? '#facc15' : '#475569';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.fillRect(sw.x - 5, sw.y - 8, 10, 16);
    ctx.strokeRect(sw.x - 5, sw.y - 8, 10, 16);
  }

  ctx.restore();
}

function drawAdjacentGlimpse(
  ctx: CanvasRenderingContext2D,
  geom: RoomGeometry,
  door: DoorwayDef,
  state: Readonly<GameState>
): void {
  const blocked = door.isSuiteDoor && state.suiteDoor === 'closed';
  if (blocked) return;

  const glimpseDepth = 110;
  ctx.save();
  ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2;

  if (door.wall === 'left') {
    const cy = door.offset * geom.height;
    ctx.fillRect(-glimpseDepth, cy - door.width / 2, glimpseDepth, door.width);
    ctx.strokeRect(-glimpseDepth, cy - door.width / 2, glimpseDepth, door.width);
  } else if (door.wall === 'right') {
    const cy = door.offset * geom.height;
    ctx.fillRect(geom.width, cy - door.width / 2, glimpseDepth, door.width);
    ctx.strokeRect(geom.width, cy - door.width / 2, glimpseDepth, door.width);
  } else if (door.wall === 'top') {
    const cx = door.offset * geom.width;
    ctx.fillRect(cx - door.width / 2, -glimpseDepth, door.width, glimpseDepth);
    ctx.strokeRect(cx - door.width / 2, -glimpseDepth, door.width, glimpseDepth);
  } else {
    const cx = door.offset * geom.width;
    ctx.fillRect(cx - door.width / 2, geom.height, door.width, glimpseDepth);
    ctx.strokeRect(cx - door.width / 2, geom.height, door.width, glimpseDepth);
  }
  ctx.restore();
}

export function createDefaultWorldSkin(): WorldSkin {
  return {
    render(ctx, width, height, state, cfg, extras): void {
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = '#07090e';
      ctx.fillRect(0, 0, width, height);

      const geom = ROOM_GEOMETRIES[state.player.location] ?? ROOM_GEOMETRIES.dorm;
      const localPos: LocalPlayerPos = extras?.localPos ?? {
        x: geom.width / 2,
        y: geom.height / 2,
        section: geom.id,
      };

      const scale = 1.25;
      ctx.save();
      ctx.translate(width / 2, height / 2);
      ctx.scale(scale, scale);
      ctx.translate(-localPos.x, -localPos.y);

      // Adjacent room glimpses through open doorways
      for (const door of geom.doorways) {
        drawAdjacentGlimpse(ctx, geom, door, state);
      }

      // Room floor
      const roomLit = isRoomLit(state, geom.id);
      ctx.fillStyle = roomLit ? '#1e2533' : '#111620';
      ctx.fillRect(0, 0, geom.width, geom.height);

      // Paneled floor grid
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
      ctx.lineWidth = 1;
      for (let gx = 40; gx < geom.width; gx += 40) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, geom.height);
        ctx.stroke();
      }
      for (let gy = 40; gy < geom.height; gy += 40) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(geom.width, gy);
        ctx.stroke();
      }

      drawRoomProps(ctx, geom, state);

      // Thick beveled hull walls
      ctx.strokeStyle = '#4a5568';
      ctx.lineWidth = 12;
      ctx.strokeRect(0, 0, geom.width, geom.height);

      // Doorway cutouts & suite door blast gate
      for (const door of geom.doorways) {
        const blocked = door.isSuiteDoor && state.suiteDoor === 'closed';
        ctx.fillStyle = blocked ? '#ef4444' : '#1e2533';
        if (door.wall === 'left' || door.wall === 'right') {
          const x = door.wall === 'left' ? -7 : geom.width - 7;
          const y = door.offset * geom.height - door.width / 2;
          ctx.fillRect(x, y, 14, door.width);
          if (blocked) {
            ctx.strokeStyle = '#fca5a5';
            ctx.lineWidth = 2;
            ctx.strokeRect(x, y, 14, door.width);
          }
        } else {
          const x = door.offset * geom.width - door.width / 2;
          const y = door.wall === 'top' ? -7 : geom.height - 7;
          ctx.fillRect(x, y, door.width, 14);
        }
      }

      // Window rectangle protruding from exterior wall
      if (geom.window) {
        const wState = geom.window.which === 'dorm' ? state.windows.dorm : state.windows.commonRoom;
        const locked = isClosed(wState);
        ctx.fillStyle = locked ? '#38bdf8' : '#f59e0b';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        if (geom.window.wall === 'top') {
          const wx = geom.window.offset * geom.width - geom.window.width / 2;
          ctx.fillRect(wx, -16, geom.window.width, 12);
          ctx.strokeRect(wx, -16, geom.window.width, 12);
        } else if (geom.window.wall === 'left') {
          const wy = geom.window.offset * geom.height - geom.window.width / 2;
          ctx.fillRect(-16, wy, 12, geom.window.width);
          ctx.strokeRect(-16, wy, 12, geom.window.width);
        }
      }

      // Roommates in current room
      state.roommates.forEach((rm, idx) => {
        if (rm.location === geom.id) {
          const rx = geom.width * (0.28 + idx * 0.22);
          const ry = geom.height * 0.35;
          drawCrewmate(ctx, rx, ry, idx === 0 ? '#f472b6' : '#facc15', false);
        }
      });

      // Player crewmate (seated on chair when laptop is open in dorm, otherwise standing)
      if (extras?.laptopOpen && geom.id === 'dorm') {
        const chairPt = getDormInteractivePoints().chair;
        drawCrewmate(ctx, chairPt.x, chairPt.y - 2, '#38bdf8', true);
      } else {
        drawCrewmate(ctx, localPos.x, localPos.y, '#38bdf8', state.player.crouching);
      }

      // Radial FOV lighting / darkness mask
      const fovRadius = roomLit ? 280 : 135;
      const grad = ctx.createRadialGradient(
        localPos.x,
        localPos.y,
        fovRadius * 0.35,
        localPos.x,
        localPos.y,
        fovRadius
      );
      grad.addColorStop(0, 'rgba(5, 7, 12, 0)');
      grad.addColorStop(1, roomLit ? 'rgba(5, 7, 12, 0.55)' : 'rgba(5, 7, 12, 0.86)');

      ctx.fillStyle = grad;
      ctx.fillRect(-140, -140, geom.width + 280, geom.height + 280);

      // Crisp white room label outside top exterior wall border
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 16px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(geom.label.toUpperCase(), geom.width / 2, -22);

      // Proximity-based interactive pop-up (single closest target)
      const candidates: Array<{ dist: number; label: string; x: number; y: number }> = [];
      if (geom.id === 'dorm' && !extras?.laptopOpen) {
        const pts = getDormInteractivePoints();
        const chairDist = Math.hypot(localPos.x - pts.chair.x, localPos.y - pts.chair.y);
        if (chairDist <= 44) {
          candidates.push({ dist: chairDist, label: '[T] Sit & Open Laptop', x: pts.chair.x, y: pts.chair.y - 36 });
        }
        const doorDist = Math.hypot(localPos.x - pts.door.x, localPos.y - pts.door.y);
        if (doorDist <= 48) {
          const doorLabel = state.suiteDoor === 'open' ? '[E] Close Door' : '[E] Open Door';
          candidates.push({ dist: doorDist, label: doorLabel, x: pts.door.x - 40, y: pts.door.y - 38 });
        }
        const switchDist = Math.hypot(localPos.x - pts.lightSwitch.x, localPos.y - pts.lightSwitch.y);
        if (switchDist <= 48) {
          candidates.push({ dist: switchDist, label: '[L] Toggle Lights', x: pts.lightSwitch.x - 42, y: pts.lightSwitch.y - 28 });
        }
      } else if (geom.id === 'north-hallway') {
        const doorDist = Math.hypot(localPos.x - 0, localPos.y - geom.height / 2);
        if (doorDist <= 48) {
          const doorLabel = state.suiteDoor === 'open' ? '[E] Close Door' : '[E] Open Door';
          candidates.push({ dist: doorDist, label: doorLabel, x: 46, y: geom.height / 2 - 38 });
        }
      } else if (geom.id === 'kitchen') {
        const kPts = getKitchenInteractivePoints();
        const slot = extras?.selectedSlot;
        const sinkDist = Math.hypot(localPos.x - kPts.sink.x, localPos.y - kPts.sink.y);
        const hasBottle =
          (slot === 2 && state.inventory.smallBottle > 0) ||
          (slot === 3 && state.inventory.bigBottle > 0);
        if (sinkDist <= 48 && hasBottle) {
          candidates.push({ dist: sinkDist, label: '[E] Refill Bottle', x: kPts.sink.x - 40, y: kPts.sink.y - 36 });
        }
        const microDist = Math.hypot(localPos.x - kPts.microwave.x, localPos.y - kPts.microwave.y);
        const hasRamenOrReady = slot === 4 && state.inventory.ramen > 0;
        if (microDist <= 48 && hasRamenOrReady) {
          candidates.push({ dist: microDist, label: '[E] Cook Ramen', x: kPts.microwave.x - 40, y: kPts.microwave.y - 36 });
        }
      }

      if (candidates.length > 0) {
        candidates.sort((a, b) => a.dist - b.dist);
        const best = candidates[0];
        ctx.font = 'bold 12px monospace';
        const textW = ctx.measureText(best.label).width;
        const padX = 10;
        const boxW = textW + padX * 2;
        const boxH = 26;
        ctx.fillStyle = 'rgba(11, 14, 20, 0.94)';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(best.x - boxW / 2, best.y - boxH / 2, boxW, boxH, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(best.label, best.x, best.y);
      }

      ctx.restore();

      // Quick-Time prompt overlay
      if (extras?.quickTime?.active) {
        const keyLabel = formatKeyLabel(extras.quickTimeKeyCode ?? 'KeyR');
        ctx.save();
        ctx.fillStyle = 'rgba(220, 38, 38, 0.9)';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(width / 2 - 160, height * 0.16, 320, 68, 14);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 22px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`PRESS [${keyLabel}]!`, width / 2, height * 0.16 + 34);
        ctx.restore();
      }

      // Hallucination blur vignette
      const blurIntensity = computeHallucinationIntensity(state, cfg);
      if (blurIntensity > 0.05) {
        ctx.save();
        ctx.fillStyle = `rgba(120, 20, 40, ${Math.min(0.35, blurIntensity * 0.35)})`;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      }
    },
  };
}

export interface WorldRenderer {
  render(state: Readonly<GameState>, extras?: RenderContextExtras): void;
  setSkin(nextSkin: WorldSkin): void;
  destroy(): void;
}

export function createWorldRenderer(
  host: HTMLElement,
  cfg: GameConfig = defaultConfig,
  initialSkin: WorldSkin = createDefaultWorldSkin()
): WorldRenderer {
  const canvas = document.createElement('canvas');
  canvas.id = 'world-canvas';
  canvas.style.position = 'fixed';
  canvas.style.inset = '0';
  canvas.style.width = '100vw';
  canvas.style.height = '100vh';
  canvas.style.display = 'block';
  canvas.style.zIndex = '1';

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not acquire 2D context for world canvas.');
  }

  let skin = initialSkin;
  let cssWidth = window.innerWidth;
  let cssHeight = window.innerHeight;

  const syncCanvasSize = (): void => {
    const dpr = window.devicePixelRatio || 1;
    cssWidth = window.innerWidth;
    cssHeight = window.innerHeight;
    canvas.width = Math.max(1, Math.floor(cssWidth * dpr));
    canvas.height = Math.max(1, Math.floor(cssHeight * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  syncCanvasSize();
  window.addEventListener('resize', syncCanvasSize);

  host.appendChild(canvas);

  return {
    render(state: Readonly<GameState>, extras?: RenderContextExtras): void {
      skin.render(ctx, cssWidth, cssHeight, state, cfg, extras);
    },
    setSkin(nextSkin: WorldSkin): void {
      skin = nextSkin;
    },
    destroy(): void {
      window.removeEventListener('resize', syncCanvasSize);
      canvas.remove();
    },
  };
}

export const mountWorldCanvas = createWorldRenderer;
