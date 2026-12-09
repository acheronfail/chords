import { fireEvent, render, screen, waitFor, within } from "@testing-library/svelte";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { shuffle } from "#lib/array.ts";
import { chordsByName } from "#lib/chords.ts";
import { settings } from "#lib/svelte/stores.svelte.ts";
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

beforeEach(() => {
  vi.mocked(navigator.requestMIDIAccess).mockResolvedValue(
    Object.assign(new EventTarget(), {
      inputs: new Map(),
      outputs: new Map(),
      onstatechange: null,
      sysexEnabled: false,
    }),
  );
  settings.reset();
  settings.current.practice.chordCount = 5;
  vi.mocked(shuffle).mockReturnValue(
    ["C Major 7", "C Major", "C Major", "C Major", "C Major"].map((name) => chordsByName.get(name)),
  );
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

test("scores fresh solves by response time and gives skips and reveals zero points", async () => {
  let time = 0;
  vi.spyOn(performance, "now").mockImplementation(() => time);
  settings.current.practice.timerEnabled = false;
  settings.current.practice.showPianoRoll = true;
  render(Practice);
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
