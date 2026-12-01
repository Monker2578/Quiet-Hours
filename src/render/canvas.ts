import { config as defaultConfig, type GameConfig, type SectionNode } from '../core/config';
import type { QuickTimeSnapshot } from '../encounters/quickTime';
import { formatKeyLabel } from '../input/keys';
import type { GameState } from '../state/gameState';
import { isVentilationSection } from '../systems/ventilation';
import { isClosed } from '../world/windows';
import { computeHallucinationIntensity } from './blur';

export interface RenderContextExtras {
  quickTime?: QuickTimeSnapshot;
  quickTimeKeyCode?: string;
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

function getSectionCenter(section: SectionNode): { x: number; y: number } {
  return {
    x: section.layout.x + section.layout.width / 2,
    y: section.layout.y + section.layout.height / 2,
  };
}

export function createPlaceholderWorldSkin(): WorldSkin {
  return {
    render(ctx, width, height, state, cfg, extras) {
      ctx.clearRect(0, 0, width, height);

      // Background
      ctx.fillStyle = '#111318';
      ctx.fillRect(0, 0, width, height);

      const sections = cfg.sections.sections;
      const byId = new Map(sections.map((s) => [s.id, s]));

      // 1. Draw hallway/room connectors
      ctx.strokeStyle = '#555e70';
      ctx.lineWidth = 4;
      const drawnPairs = new Set<string>();
      for (const sec of sections) {
        const c1 = getSectionCenter(sec);
        for (const adjId of sec.adjacent) {
          const pairKey = [sec.id, adjId].sort().join('::');
          if (drawnPairs.has(pairKey)) continue;
          drawnPairs.add(pairKey);
          const adj = byId.get(adjId);
          if (!adj) continue;
          const c2 = getSectionCenter(adj);
          ctx.beginPath();
          ctx.moveTo(c1.x, c1.y);
          ctx.lineTo(c2.x, c2.y);
          ctx.stroke();
        }
      }

      // 2. Draw sections
      for (const sec of sections) {
        const isCurrent = state.player.location === sec.id;
        const isLit = state.lights && sec.playerAccessible;

        if (!sec.playerAccessible) {
          ctx.fillStyle = '#1b1822';
        } else if (isLit) {
          ctx.fillStyle = isCurrent ? '#3b3722' : '#2c2a1e';
        } else {
          ctx.fillStyle = isCurrent ? '#232a36' : '#181c24';
        }

        ctx.fillRect(sec.layout.x, sec.layout.y, sec.layout.width, sec.layout.height);

        ctx.lineWidth = isCurrent ? 3 : 1.5;
        ctx.strokeStyle = isCurrent ? '#ffd166' : sec.playerAccessible ? '#7b879c' : '#584b6b';
        ctx.strokeRect(sec.layout.x, sec.layout.y, sec.layout.width, sec.layout.height);

        // Room label
        ctx.fillStyle = isLit ? '#fff3b0' : '#cfd6e4';
        ctx.font = 'bold 12px monospace';
        ctx.fillText(sec.label, sec.layout.x + 8, sec.layout.y + 18);

        if (sec.id === 'dorm') {
          ctx.fillStyle = state.lights ? '#ffd166' : '#7f8c9f';
          ctx.font = '11px monospace';
          ctx.fillText(
            `Lights: ${state.lights ? 'ON' : 'OFF'}`,
            sec.layout.x + 8,
            sec.layout.y + 34
          );
        } else if (isVentilationSection(sec.id, cfg)) {
          ctx.fillStyle = '#72efdd';
          ctx.font = '10px monospace';
          ctx.fillText('VENT', sec.layout.x + 8, sec.layout.y + 34);
        }
      }

      // 3. Draw Suite Door between Dorm and North Hallway
      const dorm = byId.get('dorm');
      const northHall = byId.get('north-hallway');
      if (dorm && northHall) {
        const doorX = (dorm.layout.x + dorm.layout.width + northHall.layout.x) / 2;
        const doorY = dorm.layout.y + dorm.layout.height / 2;
        const doorOpen = state.suiteDoor === 'open';

        ctx.fillStyle = doorOpen ? '#2ecc71' : '#e74c3c';
        ctx.fillRect(doorX - 8, doorY - 14, 16, 28);
        ctx.fillStyle = '#ffffff';
        ctx.font = '10px monospace';
        ctx.fillText(`Door: ${state.suiteDoor.toUpperCase()}`, doorX - 34, doorY - 18);
      }

      // 4. Draw Windows (Dorm and Common Room)
      const drawWindowBadge = (
        sectionId: string,
        label: string,
        winState: typeof state.windows.dorm
      ) => {
        const sec = byId.get(sectionId);
        if (!sec) return;
        const closed = isClosed(winState);
        const wx = sec.layout.x + 8;
        const wy = sec.layout.y + sec.layout.height - 20;

        ctx.fillStyle = closed ? '#3498db' : '#f39c12';
        ctx.fillRect(wx, wy, 10, 10);
        ctx.fillStyle = '#dce3f0';
        ctx.font = '10px monospace';
        ctx.fillText(
          `${label}: ${winState.toUpperCase()} (${closed ? 'Closed' : 'Not Closed'})`,
          wx + 14,
          wy + 9
        );
      };

      drawWindowBadge('dorm', 'Win', state.windows.dorm);
      drawWindowBadge('common-room', 'Win', state.windows.commonRoom);

      // 5. Draw Bed Entity Placeholder in Dorm when active (G5-12)
      const bedSection = byId.get(cfg.tuning.entities.bed.section);
      if (bedSection && state.nightState.bed.state === 'active') {
        const bx = bedSection.layout.x + bedSection.layout.width - 54;
        const by = bedSection.layout.y + 14;
        ctx.fillStyle = '#c0392b';
        ctx.fillRect(bx, by, 44, 24);
        ctx.strokeStyle = '#ff7675';
        ctx.lineWidth = 2;
        ctx.strokeRect(bx, by, 44, 24);

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 10px monospace';
        ctx.fillText('BED!', bx + 9, by + 15);
      }

      // 5b. Draw Reaper Placeholder when active or in alarm
      const reaperState = state.nightState.reaper;
      if (reaperState.state !== 'idle' && reaperState.section !== null) {
        const reaperSec = byId.get(reaperState.section);
        if (reaperSec) {
          const rx = reaperSec.layout.x + 10;
          const ry = reaperSec.layout.y + reaperSec.layout.height - 32;
          ctx.fillStyle = reaperState.state === 'alarm' ? '#d63031' : '#6c5ce7';
          ctx.fillRect(rx, ry, 58, 22);
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(rx, ry, 58, 22);
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 10px monospace';
          ctx.fillText(
            reaperState.state === 'alarm' ? 'REAPER!' : 'Reaper',
            rx + 6,
            ry + 14
          );
        }
      }

      // 5c. Draw RA Visit Badge in North Hallway when active
      if (state.nightState.ra.activeVisit) {
        const raSec = byId.get('north-hallway');
        if (raSec) {
          const ax = raSec.layout.x + raSec.layout.width - 74;
          const ay = raSec.layout.y + 14;
          ctx.fillStyle = state.nightState.ra.isReal ? '#0984e3' : '#e17055';
          ctx.fillRect(ax, ay, 64, 22);
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(ax, ay, 64, 22);
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 10px monospace';
          ctx.fillText(
            state.nightState.ra.isReal ? 'RA (Real)' : 'RA (Fake)',
            ax + 5,
            ay + 14
          );
        }
      }

      // 5d. Draw Footstep Indicators
      for (const cue of state.nightState.footsteps) {
        const cueSec = byId.get(cue.section);
        if (!cueSec) continue;
        const fx = cueSec.layout.x + cueSec.layout.width / 2 - 22;
        const fy = cueSec.layout.y + cueSec.layout.height - 20;
        ctx.fillStyle = 'rgba(255, 234, 167, 0.9)';
        ctx.font = 'bold 10px monospace';
        ctx.fillText(`*${cue.source}*`, fx, fy);
      }

      // 5e. Draw Knocker Window Cue
      const knockerState = state.nightState.knocker;
      if (
        (knockerState.state === 'knocking' ||
          knockerState.state === 'unraveling' ||
          knockerState.state === 'active') &&
        knockerState.windowSection !== null
      ) {
        const kSec = byId.get(knockerState.windowSection);
        if (kSec) {
          const kx = kSec.layout.x + 10;
          const ky = kSec.layout.y + 14;
          ctx.fillStyle = knockerState.state === 'unraveling' ? '#d63031' : '#fdcb6e';
          ctx.fillRect(kx, ky, 78, 20);
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(kx, ky, 78, 20);
          ctx.fillStyle = '#111111';
          ctx.font = 'bold 10px monospace';
          ctx.fillText(
            knockerState.state === 'unraveling' ? 'UNRAVEL!' : 'KNOCKING',
            kx + 6,
            ky + 13
          );
        }
      }

      // 5f. Draw Kitchen Stalker Cue & Hit Counter
      const stalkerState = state.nightState.stalker;
      if (stalkerState.state === 'hidden' || stalkerState.state === 'visible') {
        const sSec = byId.get('kitchen');
        if (sSec) {
          const sx = sSec.layout.x + 10;
          const sy = sSec.layout.y + 14;
          const hitsReq = cfg.tuning.entities.stalker.maxHitsBeforeGameOver;
          ctx.fillStyle = stalkerState.state === 'visible' ? '#e84393' : '#636e72';
          ctx.fillRect(sx, sy, 88, 20);
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(sx, sy, 88, 20);
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 10px monospace';
          ctx.fillText(
            stalkerState.state === 'visible'
              ? `STALKER ${stalkerState.hitsLanded}/${hitsReq}`
              : `Shadow ${stalkerState.hitsLanded}/${hitsReq}`,
            sx + 5,
            sy + 13
          );
        }
      }

      // 6. Draw Roommates
      state.roommates.forEach((rm, index) => {
        const sec = byId.get(rm.location);
        if (!sec) return;
        const center = getSectionCenter(sec);
        const rx = center.x + 26 + index * 18;
        const ry = center.y + 6;

        ctx.fillStyle = rm.state === 'asleep' ? '#8e44ad' : '#e67e22';
        ctx.beginPath();
        ctx.arc(rx, ry, 8, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.font = '10px monospace';
        const wakeLeft = state.nightState.roommateWakeRemainingGameMinutes;
        const tag =
          rm.state === 'asleep'
            ? `${rm.label} (ZZZ)`
            : rm.pendingExitTo
              ? `${rm.label} (Cue ${Math.ceil(rm.exitCueRemainingRealSeconds)}s)`
              : wakeLeft > 0
                ? `${rm.label} (Woken ${Math.ceil(wakeLeft)}m)`
                : rm.label;
        ctx.fillText(tag, rx - 24, ry + 20);
      });

      // 7. Draw Player token (interpolated if moving between sections)
      const currentSec = byId.get(state.player.location);
      if (currentSec) {
        let px = getSectionCenter(currentSec).x - 24;
        let py = getSectionCenter(currentSec).y + 6;

        if (state.player.transition) {
          const fromSec = byId.get(state.player.transition.from);
          const toSec = byId.get(state.player.transition.to);
          if (fromSec && toSec) {
            const p1 = getSectionCenter(fromSec);
            const p2 = getSectionCenter(toSec);
            const progress =
              1 -
              state.player.transition.remainingRealSeconds /
                Math.max(0.001, state.player.transition.totalRealSeconds);
            px = p1.x + (p2.x - p1.x) * Math.min(1, Math.max(0, progress));
            py = p1.y + (p2.y - p1.y) * Math.min(1, Math.max(0, progress));
          }
        }

        ctx.fillStyle = '#00f5d4';
        ctx.beginPath();
        ctx.arc(px, py, state.player.crouching ? 7 : 10, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#00f5d4';
        ctx.font = 'bold 11px monospace';
        const stance = state.player.crouching ? ' [CROUCH]' : state.player.running ? ' [RUN]' : '';
        ctx.fillText(`YOU${stance}`, px - 18, py - 14);
      }

      // 8. Draw Quick-Time Event Prompt Overlay when active (G5-12)
      const qt = extras?.quickTime;
      if (qt && qt.active) {
        const keyLabel = formatKeyLabel(extras?.quickTimeKeyCode ?? 'KeyE');
        const boxW = 340;
        const boxH = 74;
        const boxX = (width - boxW) / 2;
        const boxY = height - boxH - 16;

        ctx.fillStyle = 'rgba(20, 8, 12, 0.92)';
        ctx.fillRect(boxX, boxY, boxW, boxH);
        ctx.strokeStyle = '#ff4d6d';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(boxX, boxY, boxW, boxH);

        ctx.fillStyle = '#ffccd5';
        ctx.font = 'bold 14px monospace';
        ctx.fillText(
          `RESIST ${String(qt.entityId).toUpperCase()}! Press [${keyLabel}]`,
          boxX + 16,
          boxY + 26
        );

        ctx.fillStyle = '#ffffff';
        ctx.font = '13px monospace';
        ctx.fillText(
          `Presses: ${qt.presses}/${qt.pressesRequired}  |  Time: ${qt.remainingRealSeconds.toFixed(1)}s`,
          boxX + 16,
          boxY + 50
        );
      }

      // 9. Draw Hallucination Vignette & Ventilation Recovery Bar (G10-4)
      const hallucinationIntensity = computeHallucinationIntensity(state, cfg);
      if (hallucinationIntensity > 0) {
        const alpha = (0.18 * hallucinationIntensity).toFixed(3);
        ctx.fillStyle = `rgba(140, 20, 90, ${alpha})`;
        ctx.fillRect(0, 0, width, height);

        ctx.strokeStyle = `rgba(255, 77, 109, ${(0.55 * hallucinationIntensity).toFixed(3)})`;
        ctx.lineWidth = 6;
        ctx.strokeRect(3, 3, width - 6, height - 6);

        const inVent = isVentilationSection(state.player.location, cfg);
        const bannerText = inVent
          ? `VENTILATING... ${state.nightState.ventilationProgressRealSeconds.toFixed(1)}s / ${cfg.tuning.ventilation.recoveryRealSeconds}s`
          : 'HALLUCINATING (Sanity 0) — Go to Bathroom or Balcony to ventilate!';
        ctx.fillStyle = 'rgba(18, 10, 22, 0.88)';
        ctx.fillRect(12, 10, width - 24, 26);
        ctx.fillStyle = inVent ? '#72efdd' : '#ff8fa3';
        ctx.font = 'bold 12px monospace';
        ctx.fillText(bannerText, 20, 27);
      }
    },
  };
}

export interface WorldCanvasView {
  render(state: Readonly<GameState>, extras?: RenderContextExtras): void;
  setSkin(skin: WorldSkin): void;
  destroy(): void;
}

export function mountWorldCanvas(
  host: HTMLElement,
  cfg: GameConfig = defaultConfig,
  initialSkin: WorldSkin = createPlaceholderWorldSkin()
): WorldCanvasView {
  let skin = initialSkin;

  const canvas = document.createElement('canvas');
  canvas.id = 'world-canvas';
  canvas.width = 640;
  canvas.height = 465;
  canvas.style.border = '1px solid #444';
  canvas.style.display = 'block';
  canvas.style.marginBottom = '1rem';
  canvas.style.maxWidth = '100%';

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to acquire 2D rendering context for #world-canvas.');
  }

  host.appendChild(canvas);

  return {
    render(state: Readonly<GameState>, extras?: RenderContextExtras): void {
      skin.render(ctx, canvas.width, canvas.height, state, cfg, extras);
    },
    setSkin(nextSkin: WorldSkin): void {
      skin = nextSkin;
    },
    destroy(): void {
      canvas.remove();
    },
  };
}