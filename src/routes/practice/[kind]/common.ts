import { shuffle } from "#lib/array.ts";
import type { Chord } from "#lib/chords.ts";

export type Result = "missed" | "correct" | "revealed" | "skipped" | undefined;
export type ChordOptions = {
  sharps: boolean;
  inversion?: number;
};

export function createEndlessDraw(pool: Chord[]): () => Chord {
  let remaining: Chord[] = [];
  let lastDraw: Chord;

  return () => {
    if (remaining.length === 0) {
      remaining = shuffle(pool);
      const first = remaining.length - 1;
      if (first > 0 && remaining[first] === lastDraw) {
        const swap = Math.floor(Math.random() * first);
        [remaining[first], remaining[swap]] = [remaining[swap], remaining[first]];
      }
    }

    lastDraw = remaining.pop()!;
    return lastDraw;
  };
}
