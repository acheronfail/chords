import { describe, test, expect, vi } from "vitest";
import "@testing-library/jest-dom/vitest";
import { render, screen, waitFor } from "@testing-library/svelte";
import { flushSync } from "svelte";
import { settings } from "#lib/svelte/stores.svelte.ts";
import Page from "./page.test-fixture.svelte";

// jsdom does not implement the Web Animations API used by the MIDI warning's fade.
vi.mock("svelte/transition", async (importOriginal) => ({
  ...(await importOriginal<typeof import("svelte/transition")>()),
  fade: () => ({ duration: 0 }),
}));

describe("/+page.svelte", () => {
  test("should render grid", () => {
    render(Page);
    expect(screen.getAllByRole("heading", { level: 2 }).length).toBeGreaterThan(1);
  });

  test("shows MIDI navigation hints only while a configured controller is connected", async () => {
    const controller = Object.assign(new EventTarget(), {
      id: "controller",
      state: "disconnected" as MIDIPortDeviceState,
    });
    const access = Object.assign(new EventTarget(), {
      inputs: new Map([[controller.id, controller as MIDIInput]]),
      outputs: new Map(),
      onstatechange: null,
      sysexEnabled: false,
    });
    vi.mocked(navigator.requestMIDIAccess).mockResolvedValueOnce(access);
    settings.current.midiDeviceId = controller.id;
    const { container } = render(Page);
    const hints = () => container.querySelectorAll("[data-midi-hint]");

    await waitFor(() => expect(settings.current.midiDeviceId).toBeNull());
    expect(hints()).toHaveLength(0);
    expect(screen.queryByText("MIDI navigation")).not.toBeInTheDocument();

    controller.state = "connected";
    flushSync(() => access.dispatchEvent(new Event("statechange")));
    expect(hints().length).toBeGreaterThan(0);
    expect(screen.getByText("MIDI navigation")).toBeInTheDocument();

    controller.state = "disconnected";
    flushSync(() => access.dispatchEvent(new Event("statechange")));
    expect(hints()).toHaveLength(0);
    expect(screen.queryByText("MIDI navigation")).not.toBeInTheDocument();
  });
});
