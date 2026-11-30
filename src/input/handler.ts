import type { SectionId } from '../world/map';
import type { KeybindStore } from './keys';

export type Direction = 'up' | 'down' | 'left' | 'right';

export interface InputActionCallbacks {
  onMoveDirection(direction: Direction): void;
  onSetRunning(running: boolean): void;
  onToggleCrouch(): void;
  onInteract(): void;
  onToggleWindow(): void;
  isEssayTypingFocused(): boolean;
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
  },
  'south-hallway': {
    up: 'north-hallway',
    left: 'common-room',
    right: 'kitchen',
  },
  'common-room': {
    right: 'south-hallway',
  },
  kitchen: {
    left: 'south-hallway',
  },
  suite: {
    up: 'common-room',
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

    // Do not intercept letter/modifier keys while the player is actively typing in the essay box
    if (callbacks.isEssayTypingFocused()) {
      return;
    }

    const action = keybinds.getActionForCode(event.code || event.key);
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
      case 'toggleWindow':
        event.preventDefault();
        callbacks.onToggleWindow();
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