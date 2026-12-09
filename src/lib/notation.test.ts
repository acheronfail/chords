import { describe, expect, it } from "vitest";
import { ChordKind, chordsByKinds } from "./chords";
import {
  easyScoreNote,
  keySignatures,
  noteLabel,
  spellChord,
  spellChordFromRoot,
} from "./notation";

describe("reference spelling", () => {
  it("spells the same piano keys according to the selected root", () => {
    const chord = chordsByKinds([ChordKind.Major7]).find(({ root }) => root === 1)!;
    const sharps = spellChordFromRoot(chord, true);
    const flats = spellChordFromRoot(chord, false);

    expect(sharps.map(noteLabel)).toEqual(["C♯", "E♯", "G♯", "B♯"]);
    expect(flats.map(noteLabel)).toEqual(["D♭", "F", "A♭", "C"]);
    expect(sharps.map(({ pitch }) => pitch)).toEqual(flats.map(({ pitch }) => pitch));
  });
});

describe("staff spelling", () => {
  it("uses chord degrees for chromatic notes and added sixths", () => {
    const gMinor = chordsByKinds([ChordKind.Minor]).find(({ root }) => root === 7)!;
    const dFlatSixth = chordsByKinds([ChordKind.Major6]).find(({ root }) => root === 1)!;
    const cDiminished = chordsByKinds([ChordKind.Diminished7]).find(({ root }) => root === 0)!;

    expect(spellChord(gMinor, "G").map(noteLabel)).toEqual(["G", "B♭", "D"]);
    expect(spellChord(dFlatSixth, "Db").map(noteLabel)).toEqual(["D♭", "F", "A♭", "B♭"]);
    expect(spellChord(cDiminished, "C").map(noteLabel)).toEqual(["C", "E♭", "G♭", "B♭♭"]);
  });

  it("keeps the spelling through inversions and the octave boundary in both clefs", () => {
    const gSharp = chordsByKinds([ChordKind.Major]).find(({ root }) => root === 8)!;
    const cFlat = chordsByKinds([ChordKind.Major]).find(({ root }) => root === 11)!;

    expect(spellChord(gSharp, "C#", 1).map((note) => easyScoreNote(note, 60))).toEqual([
      "B#3",
      "D#4",
      "G#4",
    ]);
    expect(spellChord(cFlat, "Cb", 0).map((note) => easyScoreNote(note, 36))).toEqual([
      "Cb3",
      "Eb3",
      "Gb3",
    ]);
  });

  it.each(keySignatures)("preserves MIDI pitches for every chord and inversion in %s", (key) => {
    const naturalPitches: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
    const chordKinds = Object.values(ChordKind).filter((kind) => typeof kind === "number");
    const chords = chordsByKinds(chordKinds);
    for (const chord of chords) {
      const canonical = spellChord(chord, key);
      expect(new Set(canonical.map(({ letter }) => letter)).size).toBe(canonical.length);
      for (let inversion = 0; inversion < canonical.length; inversion++) {
        const notes = spellChord(chord, key, inversion);
        expect(notes.map(noteLabel)).toEqual(
          [...canonical.slice(inversion), ...canonical.slice(0, inversion)].map(noteLabel),
        );
        for (const midiBase of [36, 60]) {
          const midi = notes.map((note) => {
            const [, letter, signs, octave] = /^([A-G])([#b]{0,2})(-?\d+)$/.exec(
              easyScoreNote(note, midiBase),
            )!;
            const offset = signs.startsWith("b") ? -signs.length : signs.length;
            return (Number(octave) + 1) * 12 + naturalPitches[letter] + offset;
          });
          expect(midi).toEqual(chord.inversion(inversion).map((pitch) => midiBase + pitch));
        }
      }
    }
  });
});
