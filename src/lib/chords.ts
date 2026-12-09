import { SvelteMap } from "svelte/reactivity";

type ChordNotesKey = string;

export const createChordMapKey = (notes: Iterable<number>): ChordNotesKey => {
  return Array.from(
    new Set(
      Array.from(notes)
        .map((n) => n % 12)
        .sort((a, b) => a - b),
    ),
  ).join(",");
};

export enum Clef {
  Treble = "treble",
  Bass = "bass",
}

// Practice settings store these numeric values. Add new kinds at the end.
export enum ChordKind {
  Major,
  Minor,
  Diminished,
  Augmented,
  Dominant7,
  Major7,
  Minor7,
  Diminished7,
  HalfDiminished7,
  Augmented7,
  Major6,
  Sus2,
  Sus4,
  Dominant7Sus4,
  Add9,
  MinorAdd9,
  Major69,
  Minor6,
  MinorMajor7,
  Dominant9,
  Major9,
  Minor9,
  Minor11,
  Dominant13,
  Dominant7Flat9,
  Dominant7Sharp9,
  Dominant7Sharp5,
}

type ChordTone = number | readonly [degree: number, alteration: -2 | -1 | 1];
type ChordDefinition = { name: string; suffix: string; tones: readonly ChordTone[] };

const flatThird = [3, -1] as const;
const flatFifth = [5, -1] as const;
const sharpFifth = [5, 1] as const;
const flatSeventh = [7, -1] as const;

export const chordDefinitions: Record<ChordKind, ChordDefinition> = {
  [ChordKind.Major]: { name: "Major", suffix: "", tones: [1, 3, 5] },
  [ChordKind.Minor]: { name: "Minor", suffix: "m", tones: [1, flatThird, 5] },
  [ChordKind.Diminished]: { name: "Diminished", suffix: "dim", tones: [1, flatThird, flatFifth] },
  [ChordKind.Augmented]: { name: "Augmented", suffix: "aug", tones: [1, 3, sharpFifth] },
  [ChordKind.Dominant7]: { name: "Dominant 7", suffix: "7", tones: [1, 3, 5, flatSeventh] },
  [ChordKind.Major7]: { name: "Major 7", suffix: "maj7", tones: [1, 3, 5, 7] },
  [ChordKind.Minor7]: { name: "Minor 7", suffix: "m7", tones: [1, flatThird, 5, flatSeventh] },
  [ChordKind.Diminished7]: {
    name: "Diminished 7",
    suffix: "dim7",
    tones: [1, flatThird, flatFifth, [7, -2]],
  },
  [ChordKind.HalfDiminished7]: {
    name: "Half-Diminished 7",
    suffix: "m7(♭5)",
    tones: [1, flatThird, flatFifth, flatSeventh],
  },
  [ChordKind.Augmented7]: {
    name: "Augmented Major 7",
    suffix: "maj7(♯5)",
    tones: [1, 3, sharpFifth, 7],
  },
  [ChordKind.Major6]: { name: "Major 6", suffix: "6", tones: [1, 3, 5, 6] },
  [ChordKind.Sus2]: { name: "Suspended 2nd", suffix: "sus2", tones: [1, 2, 5] },
  [ChordKind.Sus4]: { name: "Suspended 4th", suffix: "sus4", tones: [1, 4, 5] },
  [ChordKind.Dominant7Sus4]: {
    name: "Dominant 7 Sus4",
    suffix: "7sus4",
    tones: [1, 4, 5, flatSeventh],
  },
  [ChordKind.Add9]: { name: "Major Add9", suffix: "add9", tones: [1, 3, 5, 9] },
  [ChordKind.MinorAdd9]: { name: "Minor Add9", suffix: "m(add9)", tones: [1, flatThird, 5, 9] },
  [ChordKind.Major69]: { name: "Major 6/9", suffix: "6/9", tones: [1, 3, 5, 6, 9] },
  [ChordKind.Minor6]: { name: "Minor 6", suffix: "m6", tones: [1, flatThird, 5, 6] },
  [ChordKind.MinorMajor7]: {
    name: "Minor-Major 7",
    suffix: "m(maj7)",
    tones: [1, flatThird, 5, 7],
  },
  [ChordKind.Dominant9]: { name: "Dominant 9", suffix: "9", tones: [1, 3, 5, flatSeventh, 9] },
  [ChordKind.Major9]: { name: "Major 9", suffix: "maj9", tones: [1, 3, 5, 7, 9] },
  [ChordKind.Minor9]: { name: "Minor 9", suffix: "m9", tones: [1, flatThird, 5, flatSeventh, 9] },
  [ChordKind.Minor11]: {
    name: "Minor 11",
    suffix: "m11",
    tones: [1, flatThird, 5, flatSeventh, 9, 11],
  },
  [ChordKind.Dominant13]: {
    name: "Dominant 13",
    suffix: "13",
    tones: [1, 3, 5, flatSeventh, 9, 13],
  },
  [ChordKind.Dominant7Flat9]: {
    name: "Dominant 7 Flat 9",
    suffix: "7(♭9)",
    tones: [1, 3, 5, flatSeventh, [9, -1]],
  },
  [ChordKind.Dominant7Sharp9]: {
    name: "Dominant 7 Sharp 9",
    suffix: "7(♯9)",
    tones: [1, 3, 5, flatSeventh, [9, 1]],
  },
  [ChordKind.Dominant7Sharp5]: {
    name: "Dominant 7 Sharp 5",
    suffix: "7(♯5)",
    tones: [1, 3, sharpFifth, flatSeventh],
  },
};

export const chordKinds = Object.values(ChordKind).filter((kind) => typeof kind === "number");

const majorScale = [0, 2, 4, 5, 7, 9, 11];
const toneDegree = (tone: ChordTone) => (typeof tone === "number" ? tone : tone[0]);
const toneAlteration = (tone: ChordTone) => (typeof tone === "number" ? 0 : tone[1]);

const NOTE_NAMES = {
  flats: ["C", "D♭", "D", "E♭", "E", "F", "G♭", "G", "A♭", "A", "B♭", "B"],
  sharps: ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"],
};

export interface NoteNameOptions {
  sharps?: boolean;
  withNumber?: boolean;
  ascii?: boolean;
}

export function isMidiNumberBlackNote(n: number): boolean {
  const offset = n % 12;
  return (offset + (offset >= 5 ? 1 : 0)) % 2 === 1;
}

export function midiNumberToNoteName(
  n: number,
  { ascii, sharps, withNumber }: NoteNameOptions = {},
): string {
  if (n < 0 || n > 127) {
    return "?";
  }

  const names = sharps ? NOTE_NAMES.sharps : NOTE_NAMES.flats;
  let noteName = names[n % 12];
  if (ascii) {
    noteName = noteName.replace("♭", "b").replace("♯", "#");
  }

  if (!withNumber) {
    return noteName;
  }

  const number = Math.floor(n / 12) - 1; // MIDI note numbers start at C-1 (MIDI number 0)
  return `${noteName}${number}`;
}

export class Chord {
  private readonly notes: number[];

  constructor(
    public readonly root: number,
    public readonly kind: ChordKind,
  ) {
    this.notes = chordDefinitions[kind].tones.map((tone) => {
      const degreeOffset = toneDegree(tone) - 1;
      return (
        root +
        majorScale[degreeOffset % 7] +
        12 * Math.floor(degreeOffset / 7) +
        toneAlteration(tone)
      );
    });
  }

  private getNoteNames({ sharps }: NoteNameOptions = { sharps: false }): string[] {
    return sharps ? NOTE_NAMES.sharps : NOTE_NAMES.flats;
  }

  /** Long name of chord */
  name(options?: NoteNameOptions): string {
    return `${this.getNoteNames(options)[this.root]} ${chordDefinitions[this.kind].name}`;
  }

  /** short name of chord */
  shortName(options?: NoteNameOptions): string {
    return `${this.getNoteNames(options)[this.root]}${chordDefinitions[this.kind].suffix}`;
  }

  degrees(): number[] {
    return chordDefinitions[this.kind].tones.map(toneDegree);
  }

  formula(): string {
    return chordDefinitions[this.kind].tones
      .map((tone) => {
        const alteration = toneAlteration(tone);
        return (alteration < 0 ? "♭" : "♯").repeat(Math.abs(alteration)) + toneDegree(tone);
      })
      .join(" · ");
  }

  /** list of intervals starting from root */
  intervals(): number[] {
    return this.notes.map((n) => n - this.root);
  }

  /** return notes (starting from lowest midi octave) in a particular inversion */
  inversion(nth: number): number[] {
    const bass = this.notes[nth];
    const bassOctave = 12 * Math.floor(bass / 12);
    // Compound tones can sit beyond a single octave rotation. Keep the chosen bass lowest.
    return this.notes
      .map((note) => note + 12 * Math.max(0, Math.ceil((bass - note) / 12)) - bassOctave)
      .sort((a, b) => a - b);
  }
}

export const chordsByName = new SvelteMap<string, Chord>();
export const chordsByNotes = new SvelteMap<ChordNotesKey, Chord[]>();

export function chordsByKinds(kinds: Iterable<ChordKind>): Chord[] {
  const all = Array.from(kinds);
  return Array.from(chordsByName.values()).filter((chord) => all.includes(chord.kind));
}

const add = (chord: Chord) => {
  const mapKey = createChordMapKey(chord.inversion(0));

  chordsByName.set(chord.name(), chord);
  const bucket =
    chordsByNotes.get(mapKey) ??
    (() => {
      const bucket: Chord[] = [];
      chordsByNotes.set(mapKey, bucket);
      return bucket;
    })();
  bucket.push(chord);
};

for (let root = 0; root < 12; root++) {
  for (const kind of chordKinds) add(new Chord(root, kind));
}
