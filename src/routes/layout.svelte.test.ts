import { fireEvent, render, screen } from "@testing-library/svelte";
import { createRawSnippet } from "svelte";
import { expect, test, vi } from "vitest";
import { navigateWithMidi } from "#lib/midi-navigation.ts";
import Layout from "./+layout.svelte";

vi.mock("$app/state", () => ({ page: { url: new URL("http://localhost/") } }));
vi.mock("#lib/midi-navigation.ts", async (importOriginal) => ({
  ...(await importOriginal<typeof import("#lib/midi-navigation.ts")>()),
  navigateWithMidi: vi.fn(),
}));

async function renderWithMidi() {
  const input = Object.assign(new EventTarget(), { id: "controller", state: "connected" });
  vi.mocked(navigator.requestMIDIAccess).mockResolvedValueOnce(
    Object.assign(new EventTarget(), {
      inputs: new Map([[input.id, input as MIDIInput]]),
      outputs: new Map(),
      onstatechange: null,
      sysexEnabled: false,
    }),
  );
  render(Layout, { children: createRawSnippet(() => ({ render: () => "<div></div>" })) });
  await screen.findByText("MIDI navigation");
  return (pitch: number, velocity: number) => {
    input.dispatchEvent(
      Object.assign(new Event("midimessage"), { data: Uint8Array.of(0x90, pitch, velocity) }),
    );
  };
}

test("a tab opened in the background waits for visibility and focus", async () => {
  vi.mocked(document.hasFocus).mockReturnValueOnce(false);
  const send = await renderWithMidi();
  expect(screen.getByText(/Return to this tab/)).toBeInTheDocument();
  send(60, 90);
  send(60, 0);
  expect(navigateWithMidi).not.toHaveBeenCalled();

  vi.spyOn(document, "hidden", "get").mockReturnValueOnce(true);
  await fireEvent.focus(window);
  expect(screen.getByText(/Return to this tab/)).toBeInTheDocument();
  await fireEvent(document, new Event("visibilitychange"));
  expect(screen.queryByText("MIDI input paused")).not.toBeInTheDocument();
});

test("losing focus discards unfinished shortcuts and ignores background notes", async () => {
  const send = await renderWithMidi();
  send(60, 90);
  await fireEvent.blur(window);
  expect(screen.getByText(/Return to this tab/)).toBeInTheDocument();
  send(60, 0);
  send(62, 90);
  send(62, 0);
  send(64, 90);
  await fireEvent.focus(window);
  expect(screen.queryByText("MIDI input paused")).not.toBeInTheDocument();
  send(64, 0);
  send(60, 0);
  expect(navigateWithMidi).not.toHaveBeenCalled();

  send(67, 90);
  send(67, 0);
  expect(navigateWithMidi).toHaveBeenCalledExactlyOnceWith(expect.any(HTMLElement), [67]);
});

test("manual pause survives focus changes until explicitly resumed", async () => {
  const send = await renderWithMidi();
  await fireEvent.click(screen.getByRole("button", { name: "Pause MIDI input" }));
  expect(screen.getByText("MIDI input paused")).toBeInTheDocument();
  expect(screen.queryByText("MIDI navigation")).not.toBeInTheDocument();
  await fireEvent.blur(window);
  await fireEvent.focus(window);
  send(60, 90);
  send(60, 0);
  await fireEvent.keyDown(window, { key: "a" });
  await fireEvent.keyUp(window, { key: "a" });
  expect(navigateWithMidi).not.toHaveBeenCalled();

  await fireEvent.click(screen.getByRole("button", { name: "Resume MIDI input" }));
  expect(screen.getByText("MIDI navigation")).toBeInTheDocument();
  send(62, 90);
  send(62, 0);
  expect(navigateWithMidi).toHaveBeenCalledExactlyOnceWith(expect.any(HTMLElement), [62]);
});
