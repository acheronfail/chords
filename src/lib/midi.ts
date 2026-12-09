import { isMidiNumberBlackNote } from "#lib/chords.ts";

export interface Device {
  id: string;
  name: string;
}

export function hasAdjacentWhiteKeys(notes: Iterable<number>, count: number) {
  const whiteKeys = Array.from(new Set(notes))
    .filter((note) => !isMidiNumberBlackNote(note))
    .sort((a, b) => a - b);

  let run = 0;
  let nextWhiteKey: number | undefined;
  for (const note of whiteKeys) {
    run = note === nextWhiteKey ? run + 1 : 1;
    if (run >= count) return true;
    nextWhiteKey = note + (isMidiNumberBlackNote(note + 1) ? 2 : 1);
  }
  return false;
}

export function intervals(keys: number[]) {
  const min = Math.min(...keys);
  return keys.map((n) => n - min);
}

export function keysMatch(a: number[], b: number[]) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; ++i) {
    if (a[i] !== b[i]) return false;
  }

  return true;
}
