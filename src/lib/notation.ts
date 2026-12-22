import { midiNumberToNoteName, type Chord } from "./chords";

const signatureAccidentals = {
  C: 0,
  G: 1,
  D: 2,
  A: 3,
  E: 4,
  B: 5,
  "F#": 6,
  "C#": 7,
  F: -1,
  Bb: -2,
  Eb: -3,
  Ab: -4,
  Db: -5,
  Gb: -6,
  Cb: -7,
} as const;

export type KeySignature = keyof typeof signatureAccidentals;
export const keySignatures = Object.keys(signatureAccidentals) as KeySignature[];

const letters = ["C", "D", "E", "F", "G", "A", "B"] as const;
const naturalPitches = [0, 2, 4, 5, 7, 9, 11];
const sharpOrder = ["F", "C", "G", "D", "A", "E", "B"];
const flatOrder = ["B", "E", "A", "D", "G", "C", "F"];

type SpelledNote = {
  letter: (typeof letters)[number];
  accidental: number;
  pitch: number;
};

export function keySignatureLabel(key: KeySignature): string {
  if (key === "C") return "No signature";
  const count = signatureAccidentals[key];
  const tonic = key.replace("#", "♯").replace("b", "♭");
  return `${tonic} (${Math.abs(count)}${count > 0 ? "♯" : "♭"})`;
}

// Signed distance to the spelling's natural letter, including across an octave boundary.
const accidentalFor = (pitch: number, letterIndex: number) =>
  ((pitch - naturalPitches[letterIndex] + 18) % 12) - 6;

function spellTones(degrees: number[], pitches: number[], rootIndex: number): SpelledNote[] {
  return pitches.map((pitch, i) => {
    const letterIndex = (rootIndex + degrees[i] - 1) % letters.length;
    return { pitch, letter: letters[letterIndex], accidental: accidentalFor(pitch, letterIndex) };
  });
}

function spellInversion(chord: Chord, notes: SpelledNote[], inversion: number): SpelledNote[] {
  if (inversion === 0) return notes;
  const notesByPitchClass = new Map(notes.map((note) => [note.pitch % 12, note]));
  return chord
    .inversion(inversion)
    .map((pitch) => ({ ...notesByPitchClass.get(pitch % 12)!, pitch }));
}

export function spellFromRoot(
  degrees: number[],
  pitches: number[],
  sharps: boolean,
): SpelledNote[] {
  const root = midiNumberToNoteName(pitches[0], { sharps });
  const rootIndex = letters.findIndex((letter) => root.startsWith(letter));
  return spellTones(degrees, pitches, rootIndex);
}

export function spellChordFromRoot(chord: Chord, sharps: boolean, inversion = 0): SpelledNote[] {
  const notes = spellFromRoot(chord.degrees(), chord.inversion(0), sharps);
  return spellInversion(chord, notes, inversion);
}

export function spellChord(chord: Chord, key: KeySignature, inversion = 0): SpelledNote[] {
  const count = signatureAccidentals[key];
  const signatureLetters = (count < 0 ? flatOrder : sharpOrder).slice(0, Math.abs(count));
  const inSignature = ({ letter, accidental }: SpelledNote) =>
    accidental === (signatureLetters.includes(letter) ? Math.sign(count) : 0);
  const pitches = chord.inversion(0);
  const degrees = chord.degrees();

  const candidates = letters.flatMap((_, rootIndex) => {
    if (Math.abs(accidentalFor(chord.root, rootIndex)) > 1) return [];

    const notes = spellTones(degrees, pitches, rootIndex);

    if (notes.some(({ accidental }) => Math.abs(accidental) > 2)) return [];

    return [
      {
        notes,
        doubles: notes.filter(({ accidental }) => Math.abs(accidental) === 2).length,
        rootInSignature: Number(inSignature(notes[0])),
        signs: notes.filter((note) => !inSignature(note)).length,
        rootAccidental: Math.abs(notes[0].accidental),
      },
    ];
  });

  // Keep the signature's root spelling when possible, then prefer simpler accidentals.
  const [{ notes }] = candidates.sort(
    (a, b) =>
      b.rootInSignature - a.rootInSignature ||
      a.doubles - b.doubles ||
      a.signs - b.signs ||
      a.rootAccidental - b.rootAccidental,
  );

  return spellInversion(chord, notes, inversion);
}

export function noteLabel({ letter, accidental }: SpelledNote): string {
  return letter + (accidental < 0 ? "♭" : "♯").repeat(Math.abs(accidental));
}

export function easyScoreNote(
  { letter, accidental, pitch }: SpelledNote,
  midiBase: number,
): string {
  const octave = Math.floor((midiBase + pitch - accidental) / 12) - 1;
  const sign = (accidental < 0 ? "b" : "#").repeat(Math.abs(accidental));
  return `${letter}${sign}${octave}`;
}
