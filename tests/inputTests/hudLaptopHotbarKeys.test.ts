import { describe, expect, it, vi } from 'vitest';
import { attachInputHandler } from '../../src/input/handler';
import { createKeybindStore } from '../../src/input/keys';

function makeEvent(code: string) {
  return {
    code,
    key: code,
    repeat: false,
    preventDefault: vi.fn(),
  } as unknown as KeyboardEvent;
}

describe('HUD, Laptop, and Hotbar key bindings', () => {
  it('triggers toggleHud on Tab, toggleLaptop on KeyT, and hotbar slots on Digit1-Digit5', () => {
    const keybinds = createKeybindStore({}, false);
    const listeners = new Map<string, (e: Event) => void>();
    const target = {
      addEventListener: (type: string, fn: (e: Event) => void) => listeners.set(type, fn),
      removeEventListener: vi.fn(),
    } as unknown as Window;

    const onToggleHud = vi.fn();
    const onToggleLaptop = vi.fn();
    const onHotbarSlot = vi.fn();

    attachInputHandler(
      keybinds,
      {
        onMoveDirection: vi.fn(),
        onSetRunning: vi.fn(),
        onToggleCrouch: vi.fn(),
        onInteract: vi.fn(),
        onToggleWindow: vi.fn(),
        isEssayTypingFocused: () => false,
        onToggleHud,
        onToggleLaptop,
        onHotbarSlot,
      },
      target
    );

    const keydown = listeners.get('keydown')!;

    const tabEvent = makeEvent('Tab');
    keydown(tabEvent as unknown as Event);
    expect(onToggleHud).toHaveBeenCalledTimes(1);
    expect(tabEvent.preventDefault).toHaveBeenCalledTimes(1);

    keydown(makeEvent('KeyT') as unknown as Event);
    expect(onToggleLaptop).toHaveBeenCalledTimes(1);

    keydown(makeEvent('Digit1') as unknown as Event);
    keydown(makeEvent('Digit2') as unknown as Event);
    keydown(makeEvent('Digit3') as unknown as Event);
    keydown(makeEvent('Digit4') as unknown as Event);
    keydown(makeEvent('Digit5') as unknown as Event);
    expect(onHotbarSlot.mock.calls).toEqual([[1], [2], [3], [4], [5]]);
  });

  it('blocks KeyT and Digit1-Digit5 when essay input is focused, but still allows Tab', () => {
    const keybinds = createKeybindStore({}, false);
    const listeners = new Map<string, (e: Event) => void>();
    const target = {
      addEventListener: (type: string, fn: (e: Event) => void) => listeners.set(type, fn),
      removeEventListener: vi.fn(),
    } as unknown as Window;

    const onToggleHud = vi.fn();
    const onToggleLaptop = vi.fn();
    const onHotbarSlot = vi.fn();

    attachInputHandler(
      keybinds,
      {
        onMoveDirection: vi.fn(),
        onSetRunning: vi.fn(),
        onToggleCrouch: vi.fn(),
        onInteract: vi.fn(),
        onToggleWindow: vi.fn(),
        isEssayTypingFocused: () => true,
        onToggleHud,
        onToggleLaptop,
        onHotbarSlot,
      },
      target
    );

    const keydown = listeners.get('keydown')!;
    keydown(makeEvent('KeyT') as unknown as Event);
    keydown(makeEvent('Digit1') as unknown as Event);
    keydown(makeEvent('Digit5') as unknown as Event);

    expect(onToggleLaptop).not.toHaveBeenCalled();
    expect(onHotbarSlot).not.toHaveBeenCalled();

    const tabEvent = makeEvent('Tab');
    keydown(tabEvent as unknown as Event);
    expect(onToggleHud).toHaveBeenCalledTimes(1);
    expect(tabEvent.preventDefault).toHaveBeenCalledTimes(1);
  });
});
