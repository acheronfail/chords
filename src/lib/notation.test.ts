import { describe, expect, it } from "vitest";
import { Chord, ChordKind, chordKinds, chordsByKinds, createChordMapKey } from "./chords";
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

  it("uses the ninth's letter for an altered ninth even when it needs a double sharp", () => {
    const chord = new Chord(1, ChordKind.Dominant7Sharp9);
    expect(spellChordFromRoot(chord, true).map(noteLabel)).toEqual(["C♯", "E♯", "G♯", "B", "D♯♯"]);
    expect(spellChordFromRoot(chord, false).map(noteLabel)).toEqual(["D♭", "F", "A♭", "C♭", "E"]);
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

  it("puts the ninth in the bass when inverting past an octave", () => {
    const chord = new Chord(0, ChordKind.Dominant13);
    expect(chord.inversion(4)).toEqual([2, 4, 7, 9, 10, 12]);
    expect(spellChord(chord, "C", 4).map((note) => easyScoreNote(note, 60))).toEqual([
      "D4",
      "E4",
      "G4",
      "A4",
      "Bb4",
      "C5",
    ]);
  });

  it.each(keySignatures)("preserves MIDI pitches for every chord and inversion in %s", (key) => {
    const naturalPitches: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
    const chords = chordsByKinds(chordKinds);
    for (const chord of chords) {
      const canonical = spellChord(chord, key);
      expect(new Set(canonical.map(({ letter }) => letter)).size).toBe(canonical.length);
      for (let inversion = 0; inversion < canonical.length; inversion++) {
        const notes = spellChord(chord, key, inversion);
        const pitches = notes.map(({ pitch }) => pitch);
        expect(pitches).toEqual([...pitches].sort((a, b) => a - b));
        expect(createChordMapKey(pitches)).toBe(
          createChordMapKey(canonical.map(({ pitch }) => pitch)),
        );
        expect(notes[0].pitch).toBe(canonical[inversion].pitch % 12);
        const labelsByPitch = new Map(canonical.map((note) => [note.pitch % 12, noteLabel(note)]));
        expect(notes.map(noteLabel)).toEqual(pitches.map((pitch) => labelsByPitch.get(pitch % 12)));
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
