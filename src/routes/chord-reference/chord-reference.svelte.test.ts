import { fireEvent, render, screen, within } from "@testing-library/svelte";
import { expect, test, vi } from "vitest";
import { chordKinds } from "#lib/chords.ts";
import ChordReference from "./+page.svelte";

vi.mock("#lib/context/midi.svelte.ts", () => ({
  getMidiContext: () => ({ hasConnectedInput: false }),
}));

const card = (symbol: string) =>
  within(screen.getByRole("heading", { name: symbol, level: 3 }).closest("li")!);

function highlightedLabels(symbol: string) {
  const piano = card(symbol).getByRole("graphics-object");
  return [...piano.querySelectorAll("rect.fill-secondary-500 + text")].map((note) =>
    note.textContent?.trim(),
  );
}

test("shows one card per chord type with the standard symbols and the full extension on the keyboard", () => {
  render(ChordReference);
  expect(screen.getAllByRole("heading", { level: 3 })).toHaveLength(chordKinds.length);
  for (const name of [
    "Suspended chords",
    "Added-note chords",
    "Extended chords",
    "Altered dominants",
  ]) {
    expect(screen.getByRole("heading", { name })).toBeInTheDocument();
  }
  expect(card("Cm7(♭5)").getByText(/also written ø7/)).toBeInTheDocument();
  expect(card("Cmaj7(♯5)").getByLabelText("Formula 1 · 3 · ♯5 · 7")).toBeInTheDocument();
  expect(card("C13").getByText("C · E · G · B♭ · D · A")).toBeInTheDocument();
  expect(card("C13").getByLabelText("Formula 1 · 3 · 5 · ♭7 · 9 · 13")).toBeInTheDocument();
  expect(highlightedLabels("C13")).toEqual(["C", "E", "G", "D", "A", "B♭"]);
});

test("respells an altered ninth after choosing an enharmonic root", async () => {
  render(ChordReference);
  const root = screen.getByRole<HTMLSelectElement>("combobox", { name: "Root" });
  const select = (label: string) =>
    fireEvent.change(root, {
      target: { value: within(root).getByRole<HTMLOptionElement>("option", { name: label }).value },
    });

  await select("C♯");
  expect(card("C♯7(♯9)").getByText("C♯ · E♯ · G♯ · B · D♯♯")).toBeInTheDocument();
  expect(highlightedLabels("C♯7(♯9)")).toContain("D♯♯");
  await select("D♭");
  expect(card("D♭7(♯9)").getByText("D♭ · F · A♭ · C♭ · E")).toBeInTheDocument();
  expect(highlightedLabels("D♭7(♯9)")).toHaveLength(5);
});
