export type Result = "missed" | "correct" | "revealed" | "skipped" | undefined;
export type ChordOptions = {
  sharps: boolean;
  inversion?: number;
};
