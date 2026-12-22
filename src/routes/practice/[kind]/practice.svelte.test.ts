import { fireEvent, render, screen, waitFor, within } from "@testing-library/svelte";
import { getLocalTimeZone, today } from "@internationalized/date";
import { flushSync } from "svelte";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { page } from "$app/state";
import { shuffle } from "#lib/array.ts";
import { ChordKind, chordKinds, chordsByKinds, chordsByName } from "#lib/chords.ts";
import { settings, user } from "#lib/svelte/stores.svelte.ts";
import Practice from "./practice.test-fixture.svelte";

vi.mock("$app/state", () => ({ page: { params: { kind: "symbols" } } }));
vi.mock("#lib/array.ts", () => ({ shuffle: vi.fn() }));

const cMajor = ["a", "d", "g"];
const cMajor7 = [...cMajor, "j"];

async function playChord(keys: string[]) {
  for (const key of keys) await fireEvent.keyDown(window, { key });
}

async function releaseChord(keys: string[]) {
  for (const key of keys) await fireEvent.keyUp(window, { key });
}

function mockMidiInput() {
  const input = Object.assign(new EventTarget(), { id: "test-input", state: "connected" });
  vi.mocked(navigator.requestMIDIAccess).mockResolvedValue(
    Object.assign(new EventTarget(), {
      inputs: new Map([[input.id, input as unknown as MIDIInput]]),
      outputs: new Map(),
      onstatechange: null,
      sysexEnabled: false,
    }),
  );
  return async (pitches: number[], status = 0x90) => {
    for (const pitch of pitches) {
      const message = Object.assign(new Event("midimessage"), {
        data: Uint8Array.of(status, pitch, 64),
      });
      await fireEvent(input as unknown as Element, message);
    }
  };
}

beforeEach(() => {
  page.params.kind = "symbols";
  vi.mocked(navigator.requestMIDIAccess).mockResolvedValue(
    Object.assign(new EventTarget(), {
      inputs: new Map(),
      outputs: new Map(),
      onstatechange: null,
      sysexEnabled: false,
    }),
  );
  settings.reset();
  user.reset();
  settings.current.practice.chordCount = 5;
  vi.mocked(shuffle).mockReturnValue(
    ["C Major 7", "C Major", "C Major", "C Major", "C Major"].map((name) => chordsByName.get(name)),
  );
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

test("chord selection follows saved settings and persists control changes", async () => {
  const key = "settings_v0";
  const saved = {
    ...settings.current,
    practice: { ...settings.current.practice, chordKinds: [ChordKind.Major, ChordKind.Major] },
  };
  const oldValue = JSON.stringify(saved);
  localStorage.setItem(key, oldValue);
  render(Practice);

  const major = screen.getByRole("checkbox", { name: "Major" });
  const minor = screen.getByRole("checkbox", { name: "Minor" });
  expect(major).toBeChecked();
  expect(localStorage.getItem(key)).toBe(oldValue);

  saved.practice.chordKinds = [ChordKind.Minor];
  const newValue = JSON.stringify(saved);
  localStorage.setItem(key, newValue);
  await fireEvent(
    window,
    new StorageEvent("storage", { key, oldValue, newValue, storageArea: localStorage }),
  );
  expect(major).not.toBeChecked();
  expect(minor).toBeChecked();

  await fireEvent.click(major);
  expect(settings.current.practice.chordKinds).toEqual([ChordKind.Minor, ChordKind.Major]);

  await fireEvent.click(screen.getByRole("button", { name: /^all\b/i }));
  expect(settings.current.practice.chordKinds).toHaveLength(chordKinds.length);

  await fireEvent.click(screen.getByRole("button", { name: /^none\b/i }));
  expect(settings.current.practice.chordKinds).toEqual([]);
  expect(screen.getByRole("button", { name: /begin/i })).toBeDisabled();

  vi.mocked(shuffle).mockImplementationOnce((kinds) => [...kinds].reverse());
  await fireEvent.click(screen.getByRole("button", { name: /^random\b/i }));
  const randomKinds = settings.current.practice.chordKinds;
  expect(randomKinds.length).toBeGreaterThan(0);
  expect(new Set(randomKinds).size).toBe(randomKinds.length);
  expect(screen.getByRole("button", { name: /begin/i })).toBeEnabled();
});

test("selects extended chord symbols and shows the whole answer above the original keyboard range", async () => {
  const sendMidi = mockMidiInput();
  settings.current.practice.timerEnabled = false;
  settings.current.practice.showPianoRollNotes = true;
  const { container } = render(Practice);
  await waitFor(() => expect(settings.current.midiDeviceId).toBe("test-input"));

  await fireEvent.click(screen.getByRole("button", { name: /^none\b/i }));
  const kind = screen.getByRole("checkbox", { name: /^dominant 13\b/i });
  expect(kind).toHaveAttribute("data-midi-shortcut", "3,6");
  await fireEvent.click(kind);
  expect(settings.current.practice.chordKinds).toEqual([ChordKind.Dominant13]);
  vi.mocked(shuffle).mockImplementation((pool) => {
    expect(pool).toEqual(chordsByKinds([ChordKind.Dominant13]));
    return [...pool].reverse();
  });
  vi.spyOn(Math, "random").mockReturnValue(0);
  await fireEvent.click(screen.getByRole("button", { name: /begin/i }));
  expect(container.querySelector(".text-4xl")).toHaveTextContent(/^B13$/);

  const lowerNotes = [71, 75, 78, 81, 85];
  await sendMidi(lowerNotes);
  expect(screen.getByText("0/5 chords solved")).toBeInTheDocument();
  await fireEvent.click(screen.getByRole("button", { name: "Show answer" }));
  const piano = screen.getByRole("graphics-object");
  expect(piano.querySelectorAll("rect.fill-primary-300")).toHaveLength(5);
  expect(piano.querySelector("rect.fill-secondary-500 + text")).toHaveTextContent("G♯");
  await sendMidi([92]);
  expect(screen.getByText("Progress: 20%")).toBeInTheDocument();
});

test("renders an extended staff chord and checks the written inversion and bass pitch class", async () => {
  page.params.kind = "notes";
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    measureText: () => ({ width: 12, actualBoundingBoxAscent: 12, actualBoundingBoxDescent: 3 }),
  } as unknown as CanvasRenderingContext2D);
  const sendMidi = mockMidiInput();
  settings.current.practice.chordKinds = [ChordKind.Dominant13];
  settings.current.practice.timerEnabled = false;
  settings.current.practice.randomInversions = true;
  const c13 = chordsByName.get("C Dominant 13")!;
  const b13 = chordsByName.get("B Dominant 13")!;
  vi.mocked(shuffle).mockReturnValue([c13, b13, c13, c13, c13]);
  vi.spyOn(Math, "random").mockReturnValueOnce(0).mockReturnValueOnce(0.75).mockReturnValue(0);
  const { container } = render(Practice);
  await waitFor(() => expect(settings.current.midiDeviceId).toBe("test-input"));
  await fireEvent.click(screen.getByRole("button", { name: /begin/i }));
  const staff = container.querySelector("#staff svg");
  expect(staff).toBeInTheDocument();
  expect(staff!.querySelectorAll(".vf-notehead")).toHaveLength(13);
  expect(Number(staff!.getAttribute("height"))).toBeGreaterThan(150);

  const rootPosition = [60, 64, 67, 70, 74, 81];
  await sendMidi(rootPosition);
  await sendMidi(rootPosition, 0x80);
  const inversion = [62, 64, 67, 69, 70, 72];
  const transposed = inversion.map((pitch) => pitch + 1);
  await sendMidi(transposed);
  expect(screen.getByText("0/5 chords solved")).toBeInTheDocument();
  await sendMidi(transposed, 0x80);
  await sendMidi(inversion.map((pitch) => pitch + 12));
  expect(screen.getByText("1/5 chords solved")).toBeInTheDocument();
});

test("scores fresh solves by response time and gives skips and reveals zero points", async () => {
  let time = 0;
  vi.spyOn(performance, "now").mockImplementation(() => time);
  settings.current.practice.timerEnabled = false;
  settings.current.practice.showPianoRoll = true;
  const date = today(getLocalTimeZone()).toString();
  localStorage.setItem("user_v0", JSON.stringify({ daysPracticed: [date] }));
  const { container } = render(Practice, { showCalendar: true });
  const todayCell = () => container.querySelector<HTMLElement>("[data-bits-day][data-today]")!;
  expect(todayCell().querySelector("svg")).toBeInTheDocument();
  await fireEvent.focus(todayCell());
  expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  await fireEvent.blur(todayCell());
  await fireEvent.click(screen.getByRole("button", { name: /begin/i }));

  expect(screen.queryByText("Time remaining:")).not.toBeInTheDocument();
  const pianoRoll = screen.getByRole("graphics-object");
  expect(pianoRoll.querySelector("rect.fill-secondary-500")).toBeNull();

  time += 1_000;
  await playChord(cMajor7);
  expect(screen.getByText("Score 100")).toBeInTheDocument();
  await releaseChord(["j"]);
  expect(screen.getByText("1/5 chords solved")).toBeInTheDocument();
  await releaseChord(cMajor);

  time += 5_000;
  await playChord(cMajor);
  expect(screen.getByText("Score 150")).toBeInTheDocument();
  await releaseChord(cMajor);

  time += 25_000;
  await playChord(cMajor);
  expect(screen.getByText("Score 152")).toBeInTheDocument();
  await releaseChord(cMajor);

  await fireEvent.click(screen.getByRole("button", { name: "Show answer" }));
  expect(pianoRoll.querySelectorAll("rect.fill-secondary-500")).toHaveLength(3);
  await playChord(cMajor);
  expect(screen.getByText("Score 152")).toBeInTheDocument();
  await releaseChord(cMajor);

  await fireEvent.click(screen.getByRole("button", { name: "Skip chord" }));
  const dialog = await screen.findByRole("dialog", { name: "Practice complete" });
  const results = within(dialog);
  expect(results.getByText("152")).toBeInTheDocument();
  expect(results.getByText("3/5")).toBeInTheDocument();
  expect(results.getByText("2")).toBeInTheDocument();
  expect(results.getByText("10.3 s")).toBeInTheDocument();

  await fireEvent.keyDown(dialog, { key: "Escape" });
  await waitFor(() => expect(dialog).not.toBeInTheDocument());
  await fireEvent.click(screen.getByRole("button", { name: "View results" }));
  const reopened = await screen.findByRole("dialog", { name: "Practice complete" });
  await fireEvent.click(within(reopened).getByRole("button", { name: /back to setup/i }));
  expect(screen.getByRole("button", { name: /begin/i })).toBeInTheDocument();
  expect(user.current).toEqual({ daysPracticed: [date], dailyScores: { [date]: 152 } });
  await fireEvent.focus(todayCell());
  expect(await screen.findByText("152 points earned")).toBeInTheDocument();
});

test("starting practice while paused waits for MIDI before measuring response time", async () => {
  vi.useFakeTimers({ toFake: ["performance"] });
  settings.current.practice.timerEnabled = false;
  const { component } = render(Practice);
  flushSync(component.togglePause);
  await fireEvent.click(screen.getByRole("button", { name: /begin/i }));
  await vi.advanceTimersByTimeAsync(20_000);
  flushSync(component.togglePause);
  await vi.advanceTimersByTimeAsync(1_000);
  await playChord(cMajor7);
  expect(screen.getByText("Score 100")).toBeInTheDocument();
  expect(screen.getByText("Avg. response 1.0 s")).toBeInTheDocument();
});

test("countdown and scoring only include time with MIDI input active", async () => {
  vi.useFakeTimers({ toFake: ["performance", "requestAnimationFrame", "cancelAnimationFrame"] });
  settings.current.practice.timerDuration = 10_000;
  const { component, container } = render(Practice);
  await fireEvent.click(screen.getByRole("button", { name: /begin/i }));
  const countdown = container.querySelector("progress")!;

  await vi.advanceTimersByTimeAsync(2_000);
  await fireEvent.blur(window);
  await vi.advanceTimersByTimeAsync(20_000);
  expect(countdown.value).toBe(8_000);
  expect(screen.getByText("0 missed")).toBeInTheDocument();

  await fireEvent.focus(window);
  await vi.advanceTimersByTimeAsync(3_000);
  await playChord(cMajor7);
  expect(screen.getByText("Score 50")).toBeInTheDocument();
  expect(screen.getByText("Avg. response 5.0 s")).toBeInTheDocument();
  await releaseChord(cMajor7);

  await vi.advanceTimersByTimeAsync(4_000);
  flushSync(component.togglePause);
  await fireEvent.blur(window);
  await fireEvent.focus(window);
  await vi.advanceTimersByTimeAsync(20_000);
  expect(screen.getByText("0 missed")).toBeInTheDocument();
  flushSync(component.togglePause);
  await vi.advanceTimersByTimeAsync(5_950);
  expect(screen.getByText("0 missed")).toBeInTheDocument();
  await vi.advanceTimersByTimeAsync(100);
  expect(screen.getByText("1 missed")).toBeInTheDocument();
});

test("the countdown uses the same score and reveals a miss when it expires", async () => {
  vi.useFakeTimers({ toFake: ["performance", "requestAnimationFrame", "cancelAnimationFrame"] });
  settings.current.practice.timerDuration = 10_000;
  render(Practice);
  await fireEvent.click(screen.getByRole("button", { name: /begin/i }));

  expect(screen.getByText("Time remaining:")).toBeInTheDocument();
  await vi.advanceTimersByTimeAsync(5_000);
  await playChord(cMajor7);
  expect(screen.getByText("Score 50")).toBeInTheDocument();
  expect(screen.getByText("Avg. response 5.0 s")).toBeInTheDocument();
  await releaseChord(cMajor7);

  await vi.advanceTimersByTimeAsync(10_050);
  expect(screen.getByText("1 missed")).toBeInTheDocument();
  expect(screen.getByText("Progress: 20%")).toBeInTheDocument();

  await playChord(cMajor);
  expect(screen.getByText("Progress: 40%")).toBeInTheDocument();
  expect(screen.getByText("1/5 chords solved")).toBeInTheDocument();
  expect(screen.getByText("Score 50")).toBeInTheDocument();
  expect(screen.getByText("Avg. response 5.0 s")).toBeInTheDocument();
});

test("endless practice keeps the preview through a refill and shows its score on exit", async () => {
  settings.current.practice.timerEnabled = false;
  settings.current.practice.chordCount = 4;
  const date = today(getLocalTimeZone()).toString();
  user.current = { daysPracticed: [date], dailyScores: { [date]: 152 } };
  vi.mocked(shuffle)
    .mockImplementationOnce((pool) => [...pool])
    .mockImplementationOnce(([first, ...rest]) => [...rest, first]);
  vi.spyOn(Math, "random").mockReturnValue(0.99);
  let time = 0;
  vi.spyOn(performance, "now").mockImplementation(() => time);

  render(Practice);
  const begin = () => screen.getByRole("button", { name: /begin/i });
  const count = () => screen.getByRole("spinbutton", { name: /number of chords/i });
  expect(begin()).toBeDisabled();
  await fireEvent.click(screen.getByRole("checkbox", { name: /endless practice/i }));
  expect(count()).toBeDisabled();
  expect(begin()).toBeEnabled();
  await fireEvent.click(begin());
  expect(screen.queryByText(/Progress:/)).not.toBeInTheDocument();

  const current = () => document.querySelector(".text-4xl");
  const roots = new Set<string>();
  for (let index = 0; index < 11; index++) {
    roots.add(current()!.textContent!.trim());
    await fireEvent.click(screen.getByRole("button", { name: "Skip chord" }));
  }
  expect(current()).toHaveTextContent(/^C$/);
  expect(roots.size).toBe(11);
  expect(roots.has("C")).toBe(false);

  const preview = current()?.parentElement?.nextElementSibling;
  expect(preview).toHaveTextContent(/^B$/);
  time += 5_000;
  await playChord(cMajor);
  expect(current()?.parentElement).toBe(preview);
  expect(screen.getByText("Score 50")).toBeInTheDocument();
  expect(screen.getByText("1 solved")).toBeInTheDocument();
  expect(screen.getByText("11 missed")).toBeInTheDocument();
  await releaseChord(cMajor);

  await fireEvent.click(screen.getByRole("button", { name: "End practice" }));
  expect(begin()).toBeEnabled();
  expect(
    screen.getByText("Score 50 · 1 solved · 11 missed · Avg. response 5.0 s"),
  ).toBeInTheDocument();
  expect(user.current).toEqual({ daysPracticed: [date], dailyScores: { [date]: 202 } });
  await fireEvent.click(screen.getByRole("checkbox", { name: /endless practice/i }));
  expect(count()).toHaveValue(4);
  expect(begin()).toBeDisabled();
});

test("ending a timed endless drill by MIDI credits a late match but a timeout alone earns no day", async () => {
  vi.useFakeTimers({ toFake: ["performance", "requestAnimationFrame", "cancelAnimationFrame"] });
  vi.mocked(shuffle).mockImplementation((pool) => [...pool].reverse());
  settings.current.practice.endless = true;
  settings.current.practice.timerDuration = 100;
  const { container } = render(Practice, { showCalendar: true });

  const begin = () => screen.getByRole("button", { name: /begin/i });
  await fireEvent.click(begin());
  await vi.advanceTimersByTimeAsync(150);
  expect(screen.getByText("1 missed")).toBeInTheDocument();
  await fireEvent.click(screen.getByRole("button", { name: "End practice" }));
  expect(user.current.daysPracticed).toEqual([]);
  expect(user.current.dailyScores).toEqual({});

  await fireEvent.click(begin());
  await vi.advanceTimersByTimeAsync(150);
  await playChord(cMajor);
  await releaseChord(cMajor);
  const endGesture = ["a", "s", "d", "f", "g", "h", "j"];
  await playChord(endGesture);
  await releaseChord(endGesture);

  expect(begin()).toBeEnabled();
  expect(screen.getAllByText("Score 0 · 0 solved · 1 missed · Avg. response —")).toHaveLength(2);
  const date = today(getLocalTimeZone()).toString();
  expect(user.current).toEqual({ daysPracticed: [date], dailyScores: { [date]: 0 } });
  await fireEvent.focus(container.querySelector<HTMLElement>("[data-bits-day][data-today]")!);
  expect(await screen.findByText("0 points earned")).toBeInTheDocument();
});
