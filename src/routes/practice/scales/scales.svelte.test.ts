import { fireEvent, render, screen, waitFor } from "@testing-library/svelte";
import { flushSync } from "svelte";
import { expect, test, vi } from "vitest";
import { settings } from "#lib/svelte/stores.svelte.ts";
import Scales from "./scales.test-fixture.svelte";

async function renderWithMidi() {
  const input = Object.assign(new EventTarget(), { id: "test-input", state: "connected" });
  vi.mocked(navigator.requestMIDIAccess).mockResolvedValueOnce(
    Object.assign(new EventTarget(), {
      inputs: new Map([[input.id, input as unknown as MIDIInput]]),
      outputs: new Map(),
      onstatechange: null,
      sysexEnabled: false,
    }),
  );
  const send = (pitch: number, velocity: number) => {
    input.dispatchEvent(
      Object.assign(new Event("midimessage"), { data: Uint8Array.of(0x90, pitch, velocity) }),
    );
  };
  const play = (...pitches: number[]) =>
    flushSync(() => {
      pitches.forEach((pitch, i) => {
        send(pitch, 90);
        if (i) send(pitches[i - 1], 0);
      });
      send(pitches[pitches.length - 1], 0);
    });

  render(Scales);
  await waitFor(() => expect(settings.current.midiDeviceId).toBe(input.id));
  return play;
}

test("guides overlapping MIDI notes from the chosen root up one octave and back down", async () => {
  const play = await renderWithMidi();
  const button = (name: RegExp) => screen.getByRole("button", { name });
  await fireEvent.click(button(/^C\b/));
  expect(button(/Begin/)).toBeDisabled();
  await fireEvent.click(button(/^D\s/));
  await fireEvent.click(screen.getByRole("checkbox", { name: /^Major\b.*Ionian$/ }));
  expect(button(/Begin/)).toBeDisabled();
  await fireEvent.click(screen.getByRole("checkbox", { name: /Dorian/ }));
  await fireEvent.click(button(/Begin/));
  expect(screen.getByRole("heading")).toHaveTextContent("D Dorian");
  const piano = screen.getByRole("graphics-object");
  expect(piano.querySelector("circle")).toBeNull();
  expect(piano.querySelectorAll("rect.fill-secondary-100")).toHaveLength(7);
  const target = () => piano.querySelector("rect.fill-secondary-500 + text");
  expect(target()).toHaveTextContent("D");

  play(50);
  expect(piano.querySelector("rect.fill-primary-500 + text")).toHaveTextContent("D");
  expect(target()).toHaveTextContent("E");
  play(52, 53, 55, 57, 59, 60, 50);
  expect(piano.querySelector("rect.fill-error-700 + text")).toHaveTextContent("D");
  expect(screen.getByText("Try D4 again")).toBeInTheDocument();
  play(62);
  expect(piano.querySelector("rect.fill-error-700")).toBeNull();
  expect(piano.querySelectorAll("rect.fill-primary-500")).toHaveLength(1);
  expect(target()).toHaveTextContent("C");
  play(60, 59, 57, 55, 53, 52, 62);
  expect(screen.getByText("Try D3 again")).toBeInTheDocument();
  play(50);
  expect(piano.querySelectorAll("rect.fill-primary-500")).toHaveLength(8);
  expect(screen.getByText("Scale complete!")).toBeInTheDocument();
  await fireEvent.click(button(/Play again/));
  expect(screen.getByText(/Start on D/)).toBeInTheDocument();
  await fireEvent.click(button(/Back to setup/));
  expect(button(/Begin/)).toBeEnabled();
});

test("Byzantine selects double harmonic major and follows its round trip", async () => {
  render(Scales);
  await fireEvent.click(screen.getByRole("checkbox", { name: /^Major\b.*Ionian$/ }));
  const controls = screen.getAllByRole("checkbox");
  const shortcuts = controls.map((control) => control.dataset.midiShortcut);
  expect(shortcuts).not.toContain(undefined);
  expect(new Set(shortcuts).size).toBe(controls.length);
  await fireEvent.click(screen.getByRole("checkbox", { name: /Byzantine/ }));
  await fireEvent.click(screen.getByRole("button", { name: /Begin/ }));
  expect(screen.getByRole("heading")).toHaveTextContent("C Double harmonic major");
  expect(screen.getByText(/Byzantine/)).toBeInTheDocument();
  for (const key of "awdfgyjkjygfdwa") {
    await fireEvent.keyDown(window, { key });
    await fireEvent.keyUp(window, { key });
  }
  expect(screen.getByText("Scale complete!")).toBeInTheDocument();
});

test("C major arpeggios follow the 45-note demonstration, including the ascending final group", async () => {
  const play = await renderWithMidi();
  await fireEvent.click(screen.getByRole("button", { name: /Arpeggios/ }));
  await fireEvent.click(screen.getByRole("button", { name: /Begin/ }));
  const piano = screen.getByRole("graphics-object");
  expect(piano.querySelector("circle")).toBeNull();
  expect(piano.querySelectorAll("rect.fill-secondary-100")).toHaveLength(2);
  expect(screen.getByText(/Group 1 of 15/)).toBeInTheDocument();

  // The turn is a single high C–E–G, followed by B–D–F.
  play(72, 76, 79, 74, 77, 81, 76, 79, 83, 77, 81, 84, 79, 83, 86, 81, 84, 88, 83, 86, 89);
  expect(piano.querySelector("rect.fill-primary-500")).toBeNull();
  expect(screen.getByText(/Group 8 of 15/)).toBeInTheDocument();
  play(84, 88, 79);
  expect(screen.getByText("Try G6 again")).toBeInTheDocument();
  play(91);
  expect(screen.getByText(/↓ Group 9 of 15 · Play B/)).toBeInTheDocument();
  play(83, 86, 89, 81, 84, 88, 79, 83, 86, 77, 81, 84, 76, 79, 83, 74, 77, 81, 72);
  expect(screen.getByText(/Group 15 of 15 · Play E/)).toBeInTheDocument();
  play(76, 79);
  expect(screen.getByText("Arpeggios complete!")).toBeInTheDocument();
});

test("reverse plays every group high to low on both legs and anchors to the first fifth", async () => {
  const play = await renderWithMidi();
  const toggle = () => screen.queryByRole("checkbox", { name: /Reverse each group/ });
  expect(toggle()).toBeNull();
  await fireEvent.click(screen.getByRole("button", { name: /Arpeggios/ }));
  expect(toggle()).not.toBeChecked();
  await fireEvent.click(toggle()!);
  expect(toggle()).toBeChecked();
  await fireEvent.click(screen.getByRole("button", { name: /Begin/ }));

  expect(screen.getByText(/Group 1 of 15 · Play G/)).toBeInTheDocument();
  const piano = screen.getByRole("graphics-object");
  expect(piano.querySelector("rect.fill-secondary-500 + text")).toHaveTextContent("G");
  play(60);
  expect(screen.getByText("Try G again")).toBeInTheDocument();
  play(67, 76);
  expect(screen.getByText("Try E4 again")).toBeInTheDocument();
  play(64, 60, 69, 65, 62, 71, 67, 64, 72, 69, 65, 74, 71, 67, 76, 72, 69, 77, 74, 71, 79, 76, 72);
  expect(screen.getByText(/↓ Group 9 of 15 · Play F/)).toBeInTheDocument();
  play(77, 74, 71, 76, 72, 69, 74, 71, 67, 72, 69, 65, 71, 67, 64, 69, 65, 62, 67, 64, 60);
  expect(screen.getByText("Arpeggios complete!")).toBeInTheDocument();
});
