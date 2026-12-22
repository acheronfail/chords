import { noteLabel, spellFromRoot } from "./notation";

type Pattern = {
  intervals: number[];
  degrees?: number[];
  descent?: number[];
  alias?: string;
};

const naturalMinor = [0, 2, 3, 5, 7, 8, 10];
const patterns = {
  Major: { intervals: [0, 2, 4, 5, 7, 9, 11], alias: "Ionian" },
  Dorian: { intervals: [0, 2, 3, 5, 7, 9, 10] },
  Phrygian: { intervals: [0, 1, 3, 5, 7, 8, 10] },
  Lydian: { intervals: [0, 2, 4, 6, 7, 9, 11] },
  Mixolydian: { intervals: [0, 2, 4, 5, 7, 9, 10] },
  "Natural minor": { intervals: naturalMinor, alias: "Aeolian" },
  Locrian: { intervals: [0, 1, 3, 5, 6, 8, 10] },
  "Harmonic minor": { intervals: [0, 2, 3, 5, 7, 8, 11], alias: "Aeolian ♮7" },
  "Melodic minor": {
    intervals: [0, 2, 3, 5, 7, 9, 11],
    descent: naturalMinor,
    alias: "Classical melodic minor",
  },
  "Major pentatonic": { intervals: [0, 2, 4, 7, 9], degrees: [1, 2, 3, 5, 6] },
  "Minor pentatonic": { intervals: [0, 3, 5, 7, 10], degrees: [1, 3, 4, 5, 7] },
  "Double harmonic major": {
    intervals: [0, 1, 4, 5, 7, 8, 11],
    alias: "Byzantine · Double harmonic",
  },
  "Hungarian minor": {
    intervals: [0, 2, 3, 6, 7, 8, 11],
    alias: "Double harmonic minor · Harmonic minor ♯4",
  },
  "Phrygian dominant": { intervals: [0, 1, 4, 5, 7, 8, 10], alias: "Freygish · Spanish Phrygian" },
  "Harmonic major": { intervals: [0, 2, 4, 5, 7, 8, 11], alias: "Ionian ♭6" },
  "Whole tone": {
    alias: "Whole-step scale",
    intervals: [0, 2, 4, 6, 8, 10],
    degrees: [1, 2, 3, 4, 5, 7],
  },
  "Whole–half diminished": {
    intervals: [0, 2, 3, 5, 6, 8, 9, 11],
    degrees: [1, 2, 3, 4, 5, 6, 6, 7],
    alias: "Whole–half octatonic",
  },
  "Half–whole diminished": {
    intervals: [0, 1, 3, 4, 6, 7, 9, 10],
    degrees: [1, 2, 3, 3, 4, 5, 6, 7],
    alias: "Dominant diminished · Half–whole octatonic",
  },
  "Major blues": {
    alias: "Gospel scale",
    intervals: [0, 2, 3, 4, 7, 9],
    degrees: [1, 2, 3, 3, 5, 6],
  },
  "Minor blues": {
    intervals: [0, 3, 5, 6, 7, 10],
    degrees: [1, 3, 4, 5, 5, 7],
    alias: "Blues scale",
  },
  Chromatic: { alias: "Twelve-tone scale", intervals: Array.from({ length: 12 }, (_, i) => i) },
} satisfies Record<string, Pattern>;

export type ScaleKind = keyof typeof patterns;
export const scaleKinds = Object.keys(patterns) as ScaleKind[];
export const scalePatterns: Record<ScaleKind, Pattern> = patterns;

export function createScale(root: number, kind: ScaleKind) {
  const {
    intervals: up,
    descent = up,
    degrees = [1, 2, 3, 4, 5, 6, 7],
    alias,
  } = scalePatterns[kind];
  const pitches = [...up, 12, ...descent.toReversed()].map((offset) => root + offset);
  const peak = up.length;
  const notes =
    kind === "Chromatic"
      ? // Use sharps going up and flats going down, keeping the tonic spelling stable.
        pitches.map(
          (pitch, i) => spellFromRoot([1], [pitch], i <= peak || i === pitches.length - 1)[0],
        )
      : spellScale([...degrees, 8, ...degrees.toReversed()], pitches);

  return { root, name: `${noteLabel(notes[0])} ${kind}`, alias, notes, peak };
}

function spellScale(steps: number[], pitches: number[]) {
  // Choose the simpler spelling for black-key roots, e.g. D♭ major but C♯ minor.
  const flats = spellFromRoot(steps, pitches, false);
  const sharps = spellFromRoot(steps, pitches, true);
  const cost = (notes: typeof flats) => notes.reduce((sum, note) => sum + note.accidental ** 2, 0);
  return cost(sharps) < cost(flats) ? sharps : flats;
}

export type Scale = ReturnType<typeof createScale>;

// Reverse the three notes within each group without changing the order of the groups.
export function arpeggiateScale({ notes, peak }: Scale, reverse = false) {
  const offsets = reverse ? [4, 2, 0] : [0, 2, 4];
  const ascending = notes.slice(0, peak);
  const descending = notes.slice(peak + 1).reverse();
  return notes.map((_, i) => {
    const up = i <= peak;
    const octave = up ? ascending : descending;
    const start = up ? i : 2 * peak - i;
    return offsets.map((offset) => {
      const degree = start + offset;
      const note = octave[degree % peak];
      return { ...note, pitch: note.pitch + 12 * Math.floor(degree / peak) };
    });
  });
}
