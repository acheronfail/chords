import { resolve } from "$app/paths";

export const routes = {
  home: resolve("/"),
  practiceSymbols: resolve("/practice/[kind]", { kind: "symbols" }),
  practiceNotes: resolve("/practice/[kind]", { kind: "notes" }),
  midiDebug: resolve("/midi-debug"),
} as const;
