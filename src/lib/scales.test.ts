import { expect, test } from "vitest";
import { noteLabel } from "./notation";
import { arpeggiateScale, createScale, scaleKinds } from "./scales";

test("each scale reaches the octave once and returns to its root in every key", () => {
  for (let root = 0; root < 12; root++) {
    for (const kind of scaleKinds) {
      const { notes, peak } = createScale(root, kind);
      const pitches = notes.map((note) => note.pitch);
      expect(pitches[0]).toBe(root);
      expect(pitches[peak]).toBe(root + 12);
      expect(pitches.at(-1)).toBe(root);
      expect(pitches).toHaveLength(peak * 2 + 1);
      for (let i = 1; i < pitches.length; i++) {
        expect(Math.sign(pitches[i] - pitches[i - 1])).toBe(i <= peak ? 1 : -1);
      }
    }
  }
});

test("the seven modes on successive white keys use the notes of C major", () => {
  const whiteKeys = [0, 2, 4, 5, 7, 9, 11];
  const modes = [
    "Major",
    "Dorian",
    "Phrygian",
    "Lydian",
    "Mixolydian",
    "Natural minor",
    "Locrian",
  ] as const;
  modes.forEach((kind, i) => {
    const { notes } = createScale(whiteKeys[i], kind);
    const up = whiteKeys.slice(i).concat(whiteKeys.slice(0, i));
    expect(notes.map((note) => note.pitch % 12)).toEqual([...up, whiteKeys[i], ...up.toReversed()]);
  });
});

test("spells accidentals by degree and lowers the sixth and seventh on the way down in melodic minor", () => {
  expect(createScale(1, "Major").notes.map(noteLabel).slice(0, 8)).toEqual([
    "D♭",
    "E♭",
    "F",
    "G♭",
    "A♭",
    "B♭",
    "C",
    "D♭",
  ]);
  expect(createScale(9, "Melodic minor").notes.map(noteLabel).join(" ")).toBe(
    "A B C D E F♯ G♯ A G F E D C B A",
  );
});

test("the additional scales follow their characteristic intervals above C", () => {
  const expected = {
    "Double harmonic major": "C D♭ E F G A♭ B C",
    "Hungarian minor": "C D E♭ F♯ G A♭ B C",
    "Phrygian dominant": "C D♭ E F G A♭ B♭ C",
    "Harmonic major": "C D E F G A♭ B C",
    "Whole tone": "C D E F♯ G♯ B♭ C",
    "Whole–half diminished": "C D E♭ F G♭ A♭ A B C",
    "Half–whole diminished": "C D♭ E♭ E F♯ G A B♭ C",
    "Major blues": "C D E♭ E G A C",
    "Minor blues": "C E♭ F G♭ G B♭ C",
    Chromatic: "C C♯ D D♯ E F F♯ G G♯ A A♯ B C",
  };
  for (const kind of Object.keys(expected) as (keyof typeof expected)[]) {
    const { notes, peak } = createScale(0, kind);
    expect(
      notes
        .slice(0, peak + 1)
        .map(noteLabel)
        .join(" "),
    ).toBe(expected[kind]);
    expect(notes.slice(peak + 1).map((n) => n.pitch)).toEqual(
      notes
        .slice(0, peak)
        .reverse()
        .map((n) => n.pitch),
    );
  }
  expect(createScale(0, "Chromatic").notes.slice(12).map(noteLabel).join(" ")).toBe(
    "C B B♭ A A♭ G G♭ F E E♭ D D♭ C",
  );
});

test("arpeggios start on each scale note and always rise within a group", () => {
  for (const kind of scaleKinds) {
    const scale = createScale(11, kind);
    const groups = arpeggiateScale(scale);
    expect(arpeggiateScale(scale, true)).toEqual(groups.map((group) => group.toReversed()));
    expect(groups.map((group) => group[0])).toEqual(scale.notes);
    for (const [low, middle, high] of groups) {
      expect(low.pitch).toBeLessThan(middle.pitch);
      expect(middle.pitch).toBeLessThan(high.pitch);
    }
  }
  const pentatonic = arpeggiateScale(createScale(0, "Major pentatonic"));
  expect(pentatonic[5].map((note) => note.pitch)).toEqual([12, 16, 21]);
  const melodic = arpeggiateScale(createScale(9, "Melodic minor"));
  expect(melodic[6].map(noteLabel)).toEqual(["G♯", "B", "D"]);
  expect(melodic[8].map(noteLabel)).toEqual(["G", "B", "D"]);
});
