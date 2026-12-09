import { describe, expect, it } from "vitest";
import { Chord, ChordKind, chordsByNotes, createChordMapKey } from "./chords";

describe("chord formulas", () => {
  it.each([
    [ChordKind.Sus2, "Csus2", [0, 2, 7]],
    [ChordKind.Sus4, "Csus4", [0, 5, 7]],
    [ChordKind.Dominant7Sus4, "C7sus4", [0, 5, 7, 10]],
    [ChordKind.Add9, "Cadd9", [0, 4, 7, 14]],
    [ChordKind.MinorAdd9, "Cm(add9)", [0, 3, 7, 14]],
    [ChordKind.Major69, "C6/9", [0, 4, 7, 9, 14]],
    [ChordKind.Minor6, "Cm6", [0, 3, 7, 9]],
    [ChordKind.MinorMajor7, "Cm(maj7)", [0, 3, 7, 11]],
    [ChordKind.Dominant9, "C9", [0, 4, 7, 10, 14]],
    [ChordKind.Major9, "Cmaj9", [0, 4, 7, 11, 14]],
    [ChordKind.Minor9, "Cm9", [0, 3, 7, 10, 14]],
    [ChordKind.Minor11, "Cm11", [0, 3, 7, 10, 14, 17]],
    [ChordKind.Dominant13, "C13", [0, 4, 7, 10, 14, 21]],
    [ChordKind.Dominant7Flat9, "C7(♭9)", [0, 4, 7, 10, 13]],
    [ChordKind.Dominant7Sharp9, "C7(♯9)", [0, 4, 7, 10, 15]],
    [ChordKind.Dominant7Sharp5, "C7(♯5)", [0, 4, 8, 10]],
    [ChordKind.HalfDiminished7, "Cm7(♭5)", [0, 3, 6, 10]],
    [ChordKind.Augmented7, "Cmaj7(♯5)", [0, 4, 8, 11]],
  ] as const)("gives kind %i the symbol %s and its expected pitches", (kind, symbol, pitches) => {
    const chord = new Chord(0, kind);
    expect(chord.shortName()).toBe(symbol);
    expect(chord.intervals()).toEqual(pitches);
  });

  it("keeps existing numeric IDs used by saved settings", () => {
    expect([
      ChordKind.Major,
      ChordKind.Minor,
      ChordKind.Diminished,
      ChordKind.Augmented,
      ChordKind.Dominant7,
      ChordKind.Major7,
      ChordKind.Minor7,
      ChordKind.Diminished7,
      ChordKind.HalfDiminished7,
      ChordKind.Augmented7,
      ChordKind.Major6,
    ]).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });

  it.each([
    [
      [65, 72, 79, 84],
      ["Csus4", "Fsus2"],
    ],
    [
      [57, 60, 63, 67],
      ["Cm6", "Am7(♭5)"],
    ],
  ])("recognizes all chord names for the played notes %j", (notes, symbols) => {
    const matches = chordsByNotes.get(createChordMapKey(notes))?.map((chord) => chord.shortName());
    expect(matches?.sort()).toEqual([...symbols].sort());
  });
});
