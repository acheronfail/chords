import { ChordKind } from "#lib/chords.ts";

export type MidiShortcut = number | readonly [number, number];
export type MidiAdjustment = { decrease?: MidiShortcut; increase?: MidiShortcut };

const [C, CSharp, D, DSharp, E, F, FSharp, G, GSharp, A, ASharp, B] = [
  0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11,
] as const;

export const midiShortcuts = {
  back: A,
  sidebar: ASharp,
  settings: DSharp,
  home: { symbols: FSharp, notes: GSharp, scales: G, chordReference: B },
  chordReference: { root: { decrease: F, increase: G } },
  calendar: {
    previousMonth: C,
    today: CSharp,
    nextMonth: D,
  },
  stats: {
    totalDays: [E, F],
    longestStreak: [E, FSharp],
    lastPractice: [E, G],
  },
  devices: {
    select: { decrease: F, increase: G },
    refresh: D,
    tester: B,
    reset: [C, D],
  },
  practice: {
    all: E,
    random: FSharp,
    none: GSharp,
    count: { decrease: F, increase: G },
    endless: [D, ASharp],
    inversions: [D, E],
    clef: { decrease: [D, FSharp], increase: [D, GSharp] },
    keySignature: { decrease: [E, GSharp], increase: [E, ASharp] },
    timer: [D, B],
    duration: { decrease: [D, F], increase: [D, G] },
    showNotes: [D, CSharp],
    showPiano: [D, A],
    begin: B,
    scaleMode: { Scale: F, Arpeggios: G },
    reverseArpeggios: E,
    scales: [
      [C, CSharp],
      [C, D],
      [C, DSharp],
      [C, E],
      [C, F],
      [C, FSharp],
      [C, G],
      [C, GSharp],
      [C, A],
      [C, ASharp],
      [C, B],
      [D, DSharp],
      [D, FSharp],
      [D, G],
      [D, GSharp],
      [D, A],
      [D, ASharp],
      [D, B],
      [DSharp, E],
      [DSharp, F],
      [DSharp, FSharp],
    ],
    roots: [
      [CSharp, D],
      [CSharp, DSharp],
      [CSharp, E],
      [CSharp, F],
      [CSharp, FSharp],
      [CSharp, G],
      [CSharp, GSharp],
      [CSharp, A],
      [CSharp, ASharp],
      [CSharp, B],
      [D, E],
      [D, F],
    ],
    chords: {
      [ChordKind.Major]: [C, CSharp],
      [ChordKind.Minor]: [C, D],
      [ChordKind.Diminished]: [C, DSharp],
      [ChordKind.Augmented]: [C, E],
      [ChordKind.Dominant7]: [C, F],
      [ChordKind.Major7]: [C, FSharp],
      [ChordKind.Minor7]: [C, G],
      [ChordKind.Diminished7]: [C, GSharp],
      [ChordKind.HalfDiminished7]: [C, A],
      [ChordKind.Augmented7]: [C, ASharp],
      [ChordKind.Major6]: [C, B],
      [ChordKind.Sus2]: [CSharp, D],
      [ChordKind.Sus4]: [CSharp, DSharp],
      [ChordKind.Dominant7Sus4]: [CSharp, E],
      [ChordKind.Add9]: [CSharp, F],
      [ChordKind.MinorAdd9]: [CSharp, FSharp],
      [ChordKind.Major69]: [CSharp, G],
      [ChordKind.Minor6]: [CSharp, GSharp],
      [ChordKind.MinorMajor7]: [CSharp, A],
      [ChordKind.Dominant9]: [CSharp, ASharp],
      [ChordKind.Major9]: [CSharp, B],
      [ChordKind.Minor9]: [DSharp, E],
      [ChordKind.Minor11]: [DSharp, F],
      [ChordKind.Dominant13]: [DSharp, FSharp],
      [ChordKind.Dominant7Flat9]: [DSharp, G],
      [ChordKind.Dominant7Sharp9]: [DSharp, GSharp],
      [ChordKind.Dominant7Sharp5]: [DSharp, A],
    } satisfies Record<ChordKind, MidiShortcut>,
  },
  tester: {
    firstKey: { decrease: F, increase: G },
    lastKey: { decrease: FSharp, increase: GSharp },
    showNames: E,
    showSharps: B,
  },
} as const;

export function isMidiAdjustment(
  shortcut: MidiShortcut | MidiAdjustment,
): shortcut is MidiAdjustment {
  return typeof shortcut === "object" && !Array.isArray(shortcut);
}

export function availableMidiAdjustment(
  shortcuts: MidiAdjustment,
  { decrease = true, increase = true }: { decrease?: boolean; increase?: boolean },
): MidiAdjustment | undefined {
  const previous = decrease ? shortcuts.decrease : undefined;
  const next = increase ? shortcuts.increase : undefined;
  return previous === undefined && next === undefined
    ? undefined
    : { decrease: previous, increase: next };
}

const shortcutId = (notes: readonly number[]) => [...notes].sort((a, b) => a - b).join(",");
const controlId = (shortcut?: MidiShortcut) =>
  typeof shortcut === "number" ? String(shortcut) : shortcut && shortcutId(shortcut);

export function midiControl(shortcut?: MidiShortcut | MidiAdjustment) {
  if (shortcut === undefined) return {};
  if (isMidiAdjustment(shortcut)) {
    return {
      "data-midi-decrease": controlId(shortcut.decrease),
      "data-midi-increase": controlId(shortcut.increase),
    };
  }
  return { "data-midi-shortcut": controlId(shortcut) };
}

function adjustControl(control: HTMLElement, direction: number) {
  if (control instanceof HTMLSelectElement) {
    const options = Array.from(control.options);
    const candidates =
      direction > 0
        ? options.slice(control.selectedIndex + 1)
        : options.slice(0, Math.max(0, control.selectedIndex)).reverse();
    const option = candidates.find(
      (option) => !option.disabled && !option.closest("optgroup:disabled"),
    );
    if (!option) return;

    control.selectedIndex = option.index;
    control.dispatchEvent(new Event("change", { bubbles: true }));
  } else if (
    control instanceof HTMLInputElement &&
    control.type === "number" &&
    !control.readOnly
  ) {
    const previousValue = control.value;
    control.stepUp(direction * Number(control.dataset.midiStep ?? 1));
    if (control.value !== previousValue)
      control.dispatchEvent(new Event("input", { bubbles: true }));
  }
}

export function navigateWithMidi(root: HTMLElement, notes: number[]) {
  const scope = root.querySelector('[data-midi-scope="modal"]') ?? root;
  const key = shortcutId(notes.map((note) => note % 12));
  const control = Array.from(
    scope.querySelectorAll<HTMLElement>(
      `[data-midi-shortcut="${key}"], [data-midi-decrease="${key}"], [data-midi-increase="${key}"]`,
    ),
  ).find(
    (control) =>
      !control.closest(':disabled, [aria-disabled="true"], [inert]') &&
      control.getClientRects().length > 0 &&
      getComputedStyle(control).visibility === "visible",
  );
  if (!control) return;

  control.focus({ preventScroll: true });
  const target = control instanceof HTMLInputElement ? (control.labels?.[0] ?? control) : control;
  target.scrollIntoView({ block: "nearest", inline: "nearest" });

  if (control.dataset.midiShortcut === key) control.click();
  else adjustControl(control, control.dataset.midiIncrease === key ? 1 : -1);
}
