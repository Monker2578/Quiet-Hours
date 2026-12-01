export type InputAction =
  | 'moveUp'
  | 'moveDown'
  | 'moveLeft'
  | 'moveRight'
  | 'run'
  | 'crouch'
  | 'interact'
  | 'toggleLights'
  | 'toggleWindow'
  | 'quickTimePress'
  | 'acceptRaVisit'
  | 'refuseRaVisit'
  | 'scream'
  | 'toggleLaptop'
  | 'toggleHud'
  | 'hotbar1'
  | 'hotbar2'
  | 'hotbar3'
  | 'hotbar4'
  | 'hotbar5'
  | 'openMenu'
  | 'openShop';

export type KeyBindings = Record<InputAction, string>;

export const DEFAULT_KEY_BINDINGS: Readonly<KeyBindings> = {
  moveUp: 'KeyW',
  moveDown: 'KeyS',
  moveLeft: 'KeyA',
  moveRight: 'KeyD',
  run: 'ShiftLeft',
  crouch: 'KeyC',
  interact: 'KeyE',
  toggleLights: 'KeyL',
  toggleWindow: 'KeyF',
  quickTimePress: 'KeyE',
  acceptRaVisit: 'KeyY',
  refuseRaVisit: 'KeyN',
  scream: 'KeyG',
  toggleLaptop: 'KeyT',
  toggleHud: 'Tab',
  hotbar1: 'Digit1',
  hotbar2: 'Digit2',
  hotbar3: 'Digit3',
  hotbar4: 'Digit4',
  hotbar5: 'Digit5',
  openMenu: 'KeyM',
  openShop: 'KeyB',
};

const STORAGE_KEY = 'quiet-hours:keybinds:v1';

/**
 * Normalizes KeyboardEvent.code (or raw key strings in tests) into a canonical binding code.
 */
export function normalizeKeyCode(codeOrKey: string): string {
  const trimmed = codeOrKey.trim();
  if (trimmed.length === 1 && /^[a-zA-Z]$/.test(trimmed)) {
    return `Key${trimmed.toUpperCase()}`;
  }
  if (trimmed === 'Shift' || trimmed === 'ShiftRight') {
    return 'ShiftLeft';
  }
  if (trimmed === 'Control' || trimmed === 'ControlRight') {
    return 'ControlLeft';
  }
  return trimmed;
}

export function formatKeyLabel(code: string): string {
  if (code.startsWith('Key') && code.length === 4) {
    return code.slice(3);
  }
  if (code === 'ShiftLeft' || code === 'ShiftRight') {
    return 'Shift';
  }
  if (code === 'ControlLeft' || code === 'ControlRight') {
    return 'Ctrl';
  }
  return code;
}

export interface KeybindStore {
  getBindings(): KeyBindings;
  getKeyFor(action: InputAction): string;
  getActionForCode(code: string): InputAction | null;
  rebind(
    action: InputAction,
    newCode: string
  ): { ok: true } | { ok: false; reason: 'duplicate' | 'reserved' };
  reset(): void;
}

const RESERVED_CODES = new Set(['Escape', 'Tab', 'Enter', 'Space']);

function allowedToShareKey(a: InputAction, b: InputAction): boolean {
  return (
    (a === 'quickTimePress' && b === 'interact') ||
    (a === 'interact' && b === 'quickTimePress')
  );
}

export function createKeybindStore(
  initial: Partial<KeyBindings> = {},
  persistToStorage = typeof window !== 'undefined' && typeof window.localStorage !== 'undefined'
): KeybindStore {
  let bindings: KeyBindings = {
    ...DEFAULT_KEY_BINDINGS,
  };

  if (persistToStorage) {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<KeyBindings>;
        for (const action of Object.keys(DEFAULT_KEY_BINDINGS) as InputAction[]) {
          if (typeof parsed[action] === 'string') {
            bindings[action] = normalizeKeyCode(parsed[action]!);
          }
        }
      }
    } catch {
      // Ignore storage read errors in restricted environments
    }
  }

  for (const [action, code] of Object.entries(initial) as [InputAction, string][]) {
    if (code) {
      bindings[action] = normalizeKeyCode(code);
    }
  }

  const save = (): void => {
    if (!persistToStorage) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(bindings));
    } catch {
      // Ignore storage write errors
    }
  };

  return {
    getBindings(): KeyBindings {
      return { ...bindings };
    },

    getKeyFor(action: InputAction): string {
      return bindings[action];
    },

    getActionForCode(code: string): InputAction | null {
      const normalized = normalizeKeyCode(code);
      for (const action of Object.keys(bindings) as InputAction[]) {
        if (action === 'quickTimePress') continue;
        if (bindings[action] === normalized) {
          return action;
        }
      }
      if (bindings.quickTimePress === normalized) {
        return 'quickTimePress';
      }
      return null;
    },

    rebind(action: InputAction, newCode: string) {
      const normalized = normalizeKeyCode(newCode);
      if (RESERVED_CODES.has(normalized)) {
        return { ok: false, reason: 'reserved' };
      }
      for (const [existingAction, existingCode] of Object.entries(bindings) as [
        InputAction,
        string,
      ][]) {
        if (
          existingAction !== action &&
          !allowedToShareKey(action, existingAction) &&
          existingCode === normalized
        ) {
          return { ok: false, reason: 'duplicate' };
        }
      }
      bindings[action] = normalized;
      save();
      return { ok: true };
    },

    reset(): void {
      bindings = { ...DEFAULT_KEY_BINDINGS };
      save();
    },
  };
}