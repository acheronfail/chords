import "@testing-library/jest-dom/vitest";
import { vi } from "vitest";

// jsdom reports an unfocused document until an element receives focus.
Object.defineProperty(document, "hasFocus", { configurable: true, value: vi.fn(() => true) });

// required for svelte5 + jsdom as jsdom does not support matchMedia
Object.defineProperty(window, "matchMedia", {
  writable: true,
  enumerable: true,
  value: vi.fn().mockImplementation((query) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })),
});

// add more mocks here if you need them
Object.defineProperty(window.navigator, "requestMIDIAccess", {
  writable: true,
  enumerable: true,
  value: vi.fn().mockResolvedValue(
    Object.assign(new EventTarget(), {
      inputs: new Map(),
      outputs: new Map(),
      onstatechange: null,
      sysexEnabled: false,
    }),
  ),
});
