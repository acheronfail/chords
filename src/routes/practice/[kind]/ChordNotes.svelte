<script lang="ts">
  import { onMount } from "svelte";
  import { Accidental, Factory, Formatter, Stave } from "vexflow";

  import { Clef, type Chord } from "#lib/chords.ts";
  import { easyScoreNote, spellChord, type KeySignature } from "#lib/notation.ts";
  import { settings } from "#lib/svelte/stores.svelte.ts";

  import type { ChordOptions, Result } from "./common";

  let {
    currentChordIndex,
    chordsToPlay,
    chordResults,
    chordOptions,
    keySignature,
  }: {
    currentChordIndex: number;
    chordsToPlay: Chord[];
    chordResults: Result[];
    chordOptions: ChordOptions[];
    keySignature: KeySignature;
  } = $props();

  const update = () =>
    renderMusic(
      [currentChordIndex - 1, currentChordIndex, currentChordIndex + 1],
      settings.current.practice.clef,
    );

  // re-render when current index changes
  $effect(() => {
    currentChordIndex;
    update();
  });

  // re-render when resized
  onMount(() => {
    const observer = new ResizeObserver(update);
    observer.observe(parentDiv);
    return () => {
      observer.disconnect();
    };
  });

  // see https://github.com/0xfe/vexflow/blob/master/tests/bach_tests.ts
  // for a good example of how to build bars
  let div: HTMLDivElement;
  let parentDiv: HTMLDivElement;

  const makeTransparent = (cssStyle: string, pct: number) =>
    `color-mix(in srgb, ${cssStyle} ${pct}%, transparent)`;
  const connectorStyle = { fillStyle: "var(--color-surface-300)" };
  const staveStyle = {
    fillStyle: makeTransparent("var(--color-surface-50)", 70),
    strokeStyle: makeTransparent("var(--color-surface-300)", 70),
  };

  const noteStyle = (index: number) => {
    const result = chordResults[index];

    let style = "var(--color-surface-50)";
    if (result === "correct") {
      style = "var(--color-success-100)";
    }
    if (result === "missed" || result === "revealed" || result === "skipped") {
      style = "var(--color-error-500)";
    }
    if (index === currentChordIndex && !result) {
      style = "white";
    }

    if (index !== currentChordIndex) {
      style = makeTransparent(style, 30);
    }

    return { fillStyle: style, strokeStyle: style };
  };

  const padding = 16;
  function renderMusic(indices: number[], clef: Clef) {
    div.innerHTML = "";

    const fullWidth = Math.max(200, div.clientWidth);
    const height = 150;
    const outsideStaff = padding * 2 + 5;
    const staveWidth = fullWidth - outsideStaff;

    const factory = new Factory({
      renderer: { elementId: div.id, width: fullWidth, height },
    });
    const system = factory.System({ width: staveWidth, x: padding });
    const score = factory.EasyScore();

    // set time signature to allow enough space for all chords in bar
    const noteDuration = 4;
    const totalChords = indices.length;
    const timeSpec = `${totalChords}/${noteDuration}`;
    score.set({ time: timeSpec });

    const midiBase = clef === Clef.Treble ? 60 : 36;
    const restNote = clef === Clef.Treble ? "B4" : "D3";

    const chordNotes = indices.map((index) => {
      if (!chordsToPlay[index]) {
        return null;
      }

      const chord = chordsToPlay[index];
      return spellChord(chord, keySignature, chordOptions[index]?.inversion).map((note) =>
        easyScoreNote(note, midiBase),
      );
    });

    const noteSpec = chordNotes
      .map((notes) =>
        notes ? `(${notes.join(" ")})/${noteDuration}` : `${restNote}/${noteDuration}/r`,
      )
      .join(", ");

    // create notes
    const notes = score.notes(noteSpec, { clef, stem: "up" });
    const voice = score.voice(notes);
    Accidental.applyAccidentals([voice], keySignature);
    notes.forEach((note, i) => note.setStyle(noteStyle(indices[i])));

    // create the stave
    const stave = system
      .addStave({ voices: [voice] })
      .addClef(clef)
      .setKeySignature(keySignature);
    stave.setStyle(staveStyle);
    stave.setDefaultLedgerLineStyle(staveStyle);

    // Engrave at a readable spacing before fitting the SVG into a narrow viewport.
    const musicWidth = new Formatter().joinVoices([voice]).preCalculateMinTotalWidth([voice]);
    const minimumWidth = Math.ceil(
      stave.getNoteStartX() - stave.getX() + musicWidth + Stave.defaultPadding,
    );
    // Leave room for stems above the staff when an extension reaches a high ledger line.
    const stemTop = Math.min(
      ...notes.filter((note) => note.hasStem()).map((note) => note.getStemExtents().topY),
    );
    const headroom = Math.max(0, Math.ceil(padding - stemTop));
    if (headroom > 0) system.setY(system.getY() + headroom);
    if (minimumWidth > staveWidth || headroom > 0) {
      const renderWidth = Math.max(minimumWidth, staveWidth);
      system.setWidth(renderWidth);
      factory.getContext().resize(renderWidth + outsideStaff, height + headroom);
    }

    // close off either side of the bar
    system.addConnector("singleRight").setStyle(connectorStyle);
    system.addConnector("singleLeft").setStyle(connectorStyle);

    factory.draw();
    div.style.removeProperty("width");
    const svg = div.querySelector("svg");
    if (svg) {
      svg.style.width = "100%";
      svg.style.height = "auto";
    }
  }
</script>

<div bind:this={parentDiv} class="relative max-w-full overflow-hidden p-4">
  <div
    class="card preset-filled-surface-100-900 border-surface-700 border px-[{padding}px]"
    id="staff"
    bind:this={div}
  ></div>
</div>
