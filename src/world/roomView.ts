import { config as defaultConfig, type GameConfig } from '../core/config';
import { gameEvents } from '../core/events';
import type { GameState } from '../state/gameState';
import type { SectionId } from './map';
import { getSpeedMultiplier } from './movement';

export type WallSide = 'top' | 'bottom' | 'left' | 'right';

export interface DoorwayDef {
  wall: WallSide;
  /** Center offset along the wall (0..1 normalized) */
  offset: number;
  width: number;
  target: SectionId;
  isSuiteDoor?: boolean;
}

export interface WindowDef {
  wall: WallSide;
  offset: number;
  width: number;
  which: 'dorm' | 'commonRoom';
}

export interface RoomObstacle {
  x: number;
  y: number;
  w: number;
  h: number;
  kind:
    | 'bed'
    | 'desk'
    | 'chair'
    | 'lamp'
    | 'closet'
    | 'fridge'
    | 'counter'
    | 'table'
    | 'couch'
    | 'bookshelf'
    | 'toilet'
    | 'sink'
    | 'shower';
}

export interface RoomGeometry {
  id: SectionId;
  label: string;
  width: number;
  height: number;
  doorways: DoorwayDef[];
  window?: WindowDef;
}

export const ROOM_GEOMETRIES: Record<SectionId, RoomGeometry> = {
  dorm: {
    id: 'dorm',
    label: 'Dorm',
    width: 520,
    height: 380,
    doorways: [{ wall: 'right', offset: 0.5, width: 84, target: 'north-hallway', isSuiteDoor: true }],
    window: { wall: 'top', offset: 0.35, width: 90, which: 'dorm' },
  },
  'north-hallway': {
    id: 'north-hallway',
    label: 'North Hallway',
    width: 640,
    height: 220,
    doorways: [
      { wall: 'left', offset: 0.5, width: 84, target: 'dorm', isSuiteDoor: true },
      { wall: 'bottom', offset: 0.5, width: 88, target: 'south-hallway' },
      { wall: 'right', offset: 0.5, width: 84, target: 'bathroom' },
    ],
  },
  bathroom: {
    id: 'bathroom',
    label: 'Bathroom',
    width: 360,
    height: 300,
    doorways: [{ wall: 'left', offset: 0.5, width: 84, target: 'north-hallway' }],
  },
  'south-hallway': {
    id: 'south-hallway',
    label: 'South Hallway',
    width: 240,
    height: 500,
    doorways: [
      { wall: 'top', offset: 0.5, width: 88, target: 'north-hallway' },
      { wall: 'left', offset: 0.65, width: 88, target: 'common-room' },
      { wall: 'right', offset: 0.65, width: 88, target: 'kitchen' },
    ],
  },
  'common-room': {
    id: 'common-room',
    label: 'Common Room',
    width: 560,
    height: 400,
    doorways: [{ wall: 'right', offset: 0.5, width: 88, target: 'south-hallway' }],
    window: { wall: 'left', offset: 0.5, width: 96, which: 'commonRoom' },
  },
  kitchen: {
    id: 'kitchen',
    label: 'Kitchen',
    width: 480,
    height: 360,
    doorways: [{ wall: 'left', offset: 0.5, width: 88, target: 'south-hallway' }],
  },
  suite: {
    id: 'suite',
    label: 'Suite',
    width: 420,
    height: 320,
    doorways: [{ wall: 'left', offset: 0.5, width: 84, target: 'common-room' }],
  },
  balcony: {
    id: 'balcony',
    label: 'Balcony',
    width: 360,
    height: 220,
    doorways: [{ wall: 'bottom', offset: 0.5, width: 84, target: 'common-room' }],
  },
};

export const ROOM_OBSTACLES: Record<SectionId, RoomObstacle[]> = {
  dorm: [
    { x: 24, y: 28, w: 126, h: 76, kind: 'bed' },
    { x: 24, y: 288, w: 130, h: 60, kind: 'desk' },
    { x: 68, y: 256, w: 38, h: 28, kind: 'chair' },
    { x: 164, y: 32, w: 28, h: 28, kind: 'lamp' },
    { x: 420, y: 24, w: 76, h: 48, kind: 'closet' },
  ],
  'north-hallway': [],
  'south-hallway': [],
  kitchen: [
    { x: 340, y: 26, w: 112, h: 64, kind: 'fridge' },
    { x: 340, y: 98, w: 112, h: 234, kind: 'counter' },
    { x: 70, y: 120, w: 120, h: 76, kind: 'table' },
    { x: 86, y: 84, w: 34, h: 28, kind: 'chair' },
    { x: 140, y: 84, w: 34, h: 28, kind: 'chair' },
    { x: 86, y: 204, w: 34, h: 28, kind: 'chair' },
    { x: 140, y: 204, w: 34, h: 28, kind: 'chair' },
  ],
  'common-room': [
    { x: 64, y: 36, w: 184, h: 66, kind: 'couch' },
    { x: 220, y: 160, w: 120, h: 76, kind: 'table' },
    { x: 64, y: 164, w: 54, h: 54, kind: 'chair' },
    { x: 380, y: 164, w: 54, h: 54, kind: 'chair' },
    { x: 266, y: 38, w: 28, h: 28, kind: 'lamp' },
    { x: 150, y: 332, w: 220, h: 40, kind: 'bookshelf' },
  ],
  bathroom: [
    { x: 24, y: 24, w: 108, h: 92, kind: 'shower' },
    { x: 260, y: 28, w: 72, h: 48, kind: 'toilet' },
    { x: 260, y: 92, w: 72, h: 48, kind: 'toilet' },
    { x: 24, y: 224, w: 150, h: 50, kind: 'sink' },
  ],
  balcony: [
    { x: 48, y: 50, w: 52, h: 52, kind: 'chair' },
    { x: 118, y: 58, w: 48, h: 44, kind: 'table' },
  ],
  suite: [
    { x: 24, y: 28, w: 120, h: 72, kind: 'bed' },
    { x: 24, y: 230, w: 120, h: 54, kind: 'desk' },
    { x: 320, y: 24, w: 74, h: 46, kind: 'closet' },
    { x: 160, y: 32, w: 28, h: 28, kind: 'lamp' },
  ],
};

export function getRoomObstacles(section: SectionId): RoomObstacle[] {
  return ROOM_OBSTACLES[section] ?? [];
}

export function getDormInteractivePoints(): {
  laptop: { x: number; y: number };
  chair: { x: number; y: number };
  door: { x: number; y: number };
  lightSwitch: { x: number; y: number };
} {
  return {
    laptop: { x: 87, y: 270 },
    chair: { x: 87, y: 270 },
    door: { x: 520, y: 190 },
    lightSwitch: { x: 508, y: 132 },
  };
}

export function getKitchenInteractivePoints(): {
  sink: { x: number; y: number };
  microwave: { x: number; y: number };
} {
  return {
    sink: { x: 396, y: 276 },
    microwave: { x: 393, y: 204 },
  };
}

export interface LocalPlayerPos {
  x: number;
  y: number;
  section: SectionId;
}

export function createInitialLocalPos(section: SectionId): LocalPlayerPos {
  const geom = ROOM_GEOMETRIES[section] ?? ROOM_GEOMETRIES.dorm;
  return {
    x: geom.width / 2,
    y: geom.height / 2,
    section,
  };
}

function getDoorwayRange(geom: RoomGeometry, d: DoorwayDef): { min: number; max: number } {
  const span = d.wall === 'top' || d.wall === 'bottom' ? geom.width : geom.height;
  const center = d.offset * span;
  return { min: center - d.width / 2, max: center + d.width / 2 };
}

function getDoorwayHitbox(
  geom: RoomGeometry,
  door: DoorwayDef
): { x: number; y: number; w: number; h: number } {
  const range = getDoorwayRange(geom, door);
  const thickness = 14;
  switch (door.wall) {
    case 'left':
      return { x: 0, y: range.min, w: thickness, h: door.width };
    case 'right':
      return { x: geom.width - thickness, y: range.min, w: thickness, h: door.width };
    case 'top':
      return { x: range.min, y: 0, w: door.width, h: thickness };
    case 'bottom':
      return { x: range.min, y: geom.height - thickness, w: door.width, h: thickness };
  }
}

export function getEntrySpawnPoint(
  fromSection: SectionId,
  toSection: SectionId
): { x: number; y: number } {
  const nextGeom = ROOM_GEOMETRIES[toSection] ?? ROOM_GEOMETRIES.dorm;
  const matchingDoor = nextGeom.doorways.find((d) => d.target === fromSection) ?? nextGeom.doorways[0];
  if (!matchingDoor) {
    return { x: nextGeom.width / 2, y: nextGeom.height / 2 };
  }
  const hitbox = getDoorwayHitbox(nextGeom, matchingDoor);
  const playerRadius = 16;
  const offset = playerRadius + 6;
  const centerX = hitbox.x + hitbox.w / 2;
  const centerY = hitbox.y + hitbox.h / 2;

  switch (matchingDoor.wall) {
    case 'left':
      return { x: hitbox.x + hitbox.w + offset, y: centerY };
    case 'right':
      return { x: hitbox.x - offset, y: centerY };
    case 'top':
      return { x: centerX, y: hitbox.y + hitbox.h + offset };
    case 'bottom':
      return { x: centerX, y: hitbox.y - offset };
  }
}

function circleIntersectsRect(
  cx: number,
  cy: number,
  r: number,
  rect: { x: number; y: number; w: number; h: number }
): boolean {
  const closestX = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
  const closestY = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
  const dx = cx - closestX;
  const dy = cy - closestY;
  return dx * dx + dy * dy <= r * r;
}

function resolveCircleAABB(
  cx: number,
  cy: number,
  r: number,
  box: { x: number; y: number; w: number; h: number }
): { x: number; y: number } {
  const closestX = Math.max(box.x, Math.min(cx, box.x + box.w));
  const closestY = Math.max(box.y, Math.min(cy, box.y + box.h));
  const dx = cx - closestX;
  const dy = cy - closestY;
  const distSq = dx * dx + dy * dy;

  if (distSq >= r * r) {
    return { x: cx, y: cy };
  }

  if (distSq > 1e-6) {
    const dist = Math.sqrt(distSq);
    const push = r - dist;
    return {
      x: cx + (dx / dist) * push,
      y: cy + (dy / dist) * push,
    };
  }

  // Circle center is inside the AABB: push out along the shortest axis
  const leftPen = cx - box.x;
  const rightPen = box.x + box.w - cx;
  const topPen = cy - box.y;
  const bottomPen = box.y + box.h - cy;
  const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);

  if (minPen === leftPen) return { x: box.x - r, y: cy };
  if (minPen === rightPen) return { x: box.x + box.w + r, y: cy };
  if (minPen === topPen) return { x: cx, y: box.y - r };
  return { x: cx, y: box.y + box.h + r };
}

export function updateLocalMovement(
  pos: LocalPlayerPos,
  state: GameState,
  dtSeconds: number,
  dxInput: number,
  dyInput: number,
  cfg: GameConfig = defaultConfig
): void {
  // Sync if state.player.location changed externally
  if (pos.section !== state.player.location) {
    const prevSection = pos.section;
    pos.section = state.player.location;
    const spawn = getEntrySpawnPoint(prevSection, state.player.location);
    pos.x = spawn.x;
    pos.y = spawn.y;
  }

  if (dxInput === 0 && dyInput === 0) return;

  const geom = ROOM_GEOMETRIES[pos.section];
  const len = Math.hypot(dxInput, dyInput) || 1;
  const baseSpeed = 210; // px/sec
  const speed = baseSpeed * getSpeedMultiplier(state, cfg);

  let nx = pos.x + (dxInput / len) * speed * dtSeconds;
  let ny = pos.y + (dyInput / len) * speed * dtSeconds;
  const radius = 16;

  // Check doorway crossings only when player circle physically touches the doorway intersection hitbox
  // AND has outward velocity into that doorway
  for (const door of geom.doorways) {
    const blocked = door.isSuiteDoor && state.suiteDoor === 'closed';
    if (blocked) continue;

    const movingOutward =
      (door.wall === 'left' && dxInput < 0) ||
      (door.wall === 'right' && dxInput > 0) ||
      (door.wall === 'top' && dyInput < 0) ||
      (door.wall === 'bottom' && dyInput > 0);
    if (!movingOutward) continue;

    const hitbox = getDoorwayHitbox(geom, door);
    const crossed = circleIntersectsRect(nx, ny, radius, hitbox);

    if (crossed) {
      const from = state.player.location;
      const to = door.target;
      state.player.location = to;
      pos.section = to;
      const spawn = getEntrySpawnPoint(from, to);
      pos.x = spawn.x;
      pos.y = spawn.y;

      gameEvents.emit('playerMoved', { from, to });
      return;
    }
  }

  // Resolve circle-vs-AABB collisions against room furniture
  for (const obs of getRoomObstacles(pos.section)) {
    const resolved = resolveCircleAABB(nx, ny, radius, obs);
    nx = resolved.x;
    ny = resolved.y;
  }

  // Clamp inside room walls
  pos.x = Math.max(radius, Math.min(geom.width - radius, nx));
  pos.y = Math.max(radius, Math.min(geom.height - radius, ny));
}
