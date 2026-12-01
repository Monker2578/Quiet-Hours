import type { SectionId } from '../world/map';
import { normalizeKeyCode, type KeybindStore } from './keys';

export type Direction = 'up' | 'down' | 'left' | 'right';

export interface InputActionCallbacks {
  onMoveDirection(direction: Direction): void;
  onSetRunning(running: boolean): void;
  onToggleCrouch(): void;
  onInteract(): void;
  onToggleLights?(): void;
  onToggleWindow(): void;
  isEssayTypingFocused(): boolean;
  isQuickTimeActive?(): boolean;
  onQuickTimePress?(): void;
  onAcceptRaVisit?(): void;
  onRefuseRaVisit?(): void;
  onScream?(): void;
  onToggleLaptop?(): void;
  onToggleHud?(): void;
  onHotbarSlot?(slot: 1 | 2 | 3 | 4 | 5): void;
  onOpenMenu?(): void;
  onOpenShop?(): void;
}

/**
 * Resolves a directional press (W/A/S/D) from the player's current section into the target adjacent section.
 */
const DIRECTION_MAP: Record<SectionId, Partial<Record<Direction, SectionId>>> = {
  dorm: {
    right: 'north-hallway',
  },
  'north-hallway': {
    left: 'dorm',
    down: 'south-hallway',
    right: 'bathroom',
  },
  'south-hallway': {
    up: 'north-hallway',
    left: 'common-room',
    right: 'kitchen',
  },
  'common-room': {
    right: 'south-hallway',
    left: 'balcony',
  },
  kitchen: {
    left: 'south-hallway',
  },
  suite: {
    up: 'common-room',
  },
  bathroom: {
    left: 'north-hallway',
  },
  balcony: {
    right: 'common-room',
  },
};

export function resolveAdjacentByDirection(
  currentSection: SectionId,
  direction: Direction
): SectionId | null {
  return DIRECTION_MAP[currentSection]?.[direction] ?? null;
}

export function attachInputHandler(
  keybinds: KeybindStore,
  callbacks: InputActionCallbacks,
  target: Window | HTMLElement = window
): () => void {
  const handleKeyDown = (rawEvent: Event): void => {
    const event = rawEvent as KeyboardEvent;
    if (event.repeat) return;

    const code = normalizeKeyCode(event.code || event.key);

    // D1 & D2: While a quick-time event is active, route quickTimePress exclusively to the QTE
    // (blocking essay typing, movement, and Milestone 4 light/door/window actions).
    if (callbacks.isQuickTimeActive?.()) {
      event.preventDefault();
      if (code === keybinds.getKeyFor('quickTimePress')) {
        callbacks.onQuickTimePress?.();
      } else if (code === keybinds.getKeyFor('scream')) {
        event.preventDefault();
        callbacks.onScream?.();
      }
      return;
    }

    if (code === keybinds.getKeyFor('toggleHud')) {
      event.preventDefault();
      callbacks.onToggleHud?.();
      return;
    }

    // Do not intercept letter/modifier keys while the player is actively typing in the essay box
    if (callbacks.isEssayTypingFocused()) {
      return;
    }

    const action = keybinds.getActionForCode(code);
    if (!action) return;

    switch (action) {
      case 'moveUp':
        event.preventDefault();
        callbacks.onMoveDirection('up');
        break;
      case 'moveDown':
        event.preventDefault();
        callbacks.onMoveDirection('down');
        break;
      case 'moveLeft':
        event.preventDefault();
        callbacks.onMoveDirection('left');
        break;
      case 'moveRight':
        event.preventDefault();
        callbacks.onMoveDirection('right');
        break;
      case 'run':
        callbacks.onSetRunning(true);
        break;
      case 'crouch':
        event.preventDefault();
        callbacks.onToggleCrouch();
        break;
      case 'interact':
        event.preventDefault();
        callbacks.onInteract();
        break;
      case 'toggleLights':
        event.preventDefault();
        callbacks.onToggleLights?.();
        break;
      case 'toggleWindow':
        event.preventDefault();
        callbacks.onToggleWindow();
        break;
      case 'acceptRaVisit':
        event.preventDefault();
        callbacks.onAcceptRaVisit?.();
        break;
      case 'refuseRaVisit':
        event.preventDefault();
        callbacks.onRefuseRaVisit?.();
        break;
      case 'scream':
        event.preventDefault();
        callbacks.onScream?.();
        break;
      case 'toggleLaptop':
        event.preventDefault();
        callbacks.onToggleLaptop?.();
        break;
      case 'toggleHud':
        event.preventDefault();
        callbacks.onToggleHud?.();
        break;
      case 'hotbar1':
        event.preventDefault();
        callbacks.onHotbarSlot?.(1);
        break;
      case 'hotbar2':
        event.preventDefault();
        callbacks.onHotbarSlot?.(2);
        break;
      case 'hotbar3':
        event.preventDefault();
        callbacks.onHotbarSlot?.(3);
        break;
      case 'hotbar4':
        event.preventDefault();
        callbacks.onHotbarSlot?.(4);
        break;
      case 'hotbar5':
        event.preventDefault();
        callbacks.onHotbarSlot?.(5);
        break;
      case 'openMenu':
        event.preventDefault();
        callbacks.onOpenMenu?.();
        break;
      case 'openShop':
        event.preventDefault();
        callbacks.onOpenShop?.();
        break;
      case 'quickTimePress':
        break;
    }
  };

  const handleKeyUp = (rawEvent: Event): void => {
    const event = rawEvent as KeyboardEvent;
    const action = keybinds.getActionForCode(event.code || event.key);
    if (action === 'run') {
      callbacks.onSetRunning(false);
    }
  };

  target.addEventListener('keydown', handleKeyDown);
  target.addEventListener('keyup', handleKeyUp);

  return () => {
    target.removeEventListener('keydown', handleKeyDown);
    target.removeEventListener('keyup', handleKeyUp);
  };
}