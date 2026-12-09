<script lang="ts">
  import {
    ChordKind,
    chordsByKinds,
    isMidiNumberBlackNote,
    midiNumberToNoteName,
  } from "#lib/chords.ts";
  import MidiHint from "#lib/components/MidiHint.svelte";
  import PianoRoll from "#lib/components/PianoRoll.svelte";
  import { availableMidiAdjustment, midiControl, midiShortcuts } from "#lib/midi-navigation.ts";
  import { noteLabel, spellChordFromRoot } from "#lib/notation.ts";

  const groups = [
    {
      title: "Triads",
      kinds: [ChordKind.Major, ChordKind.Minor, ChordKind.Diminished, ChordKind.Augmented],
    },
    {
      title: "Sixth and seventh chords",
      kinds: [
        ChordKind.Major6,
        ChordKind.Dominant7,
        ChordKind.Major7,
        ChordKind.Minor7,
        ChordKind.Diminished7,
        ChordKind.HalfDiminished7,
        ChordKind.Augmented7,
      ],
    },
  ];

  const theory: Record<ChordKind, { name: string; formula: string; description: string }> = {
    [ChordKind.Major]: {
      name: "Major triad",
      formula: "1 · 3 · 5",
      description:
        "A root letter by itself indicates a major triad, built with a major third and a perfect fifth.",
    },
    [ChordKind.Minor]: {
      name: "Minor triad",
      formula: "1 · ♭3 · 5",
      description: "The m marks a minor third, one semitone below the third of the major triad.",
    },
    [ChordKind.Diminished]: {
      name: "Diminished triad",
      formula: "1 · ♭3 · ♭5",
      description: "Lower the fifth of a minor triad by one semitone to get a diminished fifth.",
    },
    [ChordKind.Augmented]: {
      name: "Augmented triad",
      formula: "1 · 3 · ♯5",
      description: "Raise the fifth of a major triad by one semitone to get an augmented fifth.",
    },
    [ChordKind.Major6]: {
      name: "Major sixth",
      formula: "1 · 3 · 5 · 6",
      description: "The 6 adds a major sixth to a major triad.",
    },
    [ChordKind.Dominant7]: {
      name: "Dominant seventh",
      formula: "1 · 3 · 5 · ♭7",
      description:
        "A major triad with a minor seventh. This chord occurs naturally on the fifth degree of a major scale, called the dominant.",
    },
    [ChordKind.Major7]: {
      name: "Major seventh",
      formula: "1 · 3 · 5 · 7",
      description:
        "The maj7 adds a major seventh to a major triad, one semitone below the next root.",
    },
    [ChordKind.Minor7]: {
      name: "Minor seventh",
      formula: "1 · ♭3 · 5 · ♭7",
      description: "A minor triad with a minor seventh, two semitones below the next root.",
    },
    [ChordKind.Diminished7]: {
      name: "Diminished seventh",
      formula: "1 · ♭3 · ♭5 · ♭♭7",
      description:
        "A diminished triad with a diminished seventh, one semitone below a minor seventh.",
    },
    [ChordKind.HalfDiminished7]: {
      name: "Half-diminished seventh",
      formula: "1 · ♭3 · ♭5 · ♭7",
      description:
        "A diminished triad with a minor seventh. The fifth is diminished and the seventh is minor.",
    },
    [ChordKind.Augmented7]: {
      name: "Augmented major seventh",
      formula: "1 · 3 · ♯5 · 7",
      description:
        "An augmented triad with a major seventh. The raised fifth and major seventh give the chord its name.",
    },
  };

  const roots = Array.from({ length: 12 }, (_, pitch) =>
    (isMidiNumberBlackNote(pitch) ? [true, false] : [false]).map((sharps) => ({
      pitch,
      sharps,
      label: midiNumberToNoteName(pitch, { sharps }),
    })),
  ).flat();
  const chords = chordsByKinds(groups.flatMap(({ kinds }) => kinds));
  const noPressedKeys = new Set<number>();

  let rootIndex = $state(0);
  const root = $derived(roots[rootIndex]);
  const rootAdjustment = $derived(
    availableMidiAdjustment(midiShortcuts.chordReference.root, {
      decrease: rootIndex > 0,
      increase: rootIndex < roots.length - 1,
    }),
  );
  const keyboardStart = $derived(60 + root.pitch - Number(isMidiNumberBlackNote(root.pitch)));
  const examples = $derived(
    new Map(
      chords
        .filter((chord) => chord.root === root.pitch)
        .map((chord) => {
          const notes = spellChordFromRoot(chord, root.sharps);
          const keyLabels = new Map(notes.map((note) => [60 + note.pitch, noteLabel(note)]));
          return [chord.kind, { chord, keyLabels, highlightedKeys: new Set(keyLabels.keys()) }];
        }),
    ),
  );
</script>

<div class="flex h-full min-h-0 flex-col">
  <header class="bg-surface-50-950 border-surface-200-800 shrink-0 border-b">
    <div
      class="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8"
    >
      <p class="text-sm">
        The <strong>root</strong> names the chord. The suffix tells you how it’s built.
      </p>
      <div class="flex shrink-0 items-center gap-2 sm:gap-3">
        <label
          for="reference-root"
          class="flex flex-col items-start gap-1 text-sm font-semibold sm:flex-row sm:items-center sm:gap-2"
        >
          Root <MidiHint shortcut={rootAdjustment} />
        </label>
        <select
          id="reference-root"
          class="select preset-outlined-surface-500 w-20"
          bind:value={rootIndex}
          {...midiControl(rootAdjustment)}
        >
          {#each roots as option, index (option.label)}
            <option value={index}>{option.label}</option>
          {/each}
        </select>
      </div>
    </div>
  </header>

  <div class="min-h-0 flex-1 overflow-y-auto">
    <div class="mx-auto max-w-5xl px-4 pb-8 sm:px-6 lg:px-8">
      <p class="text-surface-600-400 mt-3 text-sm">
        Formulas count from the root’s major scale. <strong>1</strong> is the root,
        <strong>♭</strong>
        lowers a note by one semitone, and <strong>♯</strong> raises it by one.
      </p>

      {#each groups as { title, kinds } (title)}
        <section class="mt-5">
          <h2 class="bg-surface-50-950 sticky top-0 z-10 py-2 text-base font-semibold">{title}</h2>
          <ul
            class="card border-surface-200-800 divide-surface-200-800 preset-filled-surface-100-900 divide-y overflow-hidden border"
          >
            {#each kinds as kind (kind)}
              {@const { chord, keyLabels, highlightedKeys } = examples.get(kind)!}
              {@const { name, description, formula } = theory[kind]}
              <li
                class="grid grid-cols-[minmax(0,1fr)_minmax(0,9rem)] items-center gap-x-4 gap-y-2 px-3 py-3 sm:grid-cols-[minmax(7rem,0.8fr)_9rem_minmax(0,2fr)] sm:px-4 lg:gap-x-6"
              >
                <div>
                  <h3 class="font-mono text-lg font-bold">
                    {chord.shortName({ sharps: root.sharps })}
                  </h3>
                  <p class="text-surface-600-400 text-sm">{name}</p>
                </div>
                <div class="min-w-0">
                  <PianoRoll
                    pressedKeys={noPressedKeys}
                    {highlightedKeys}
                    {keyLabels}
                    showNames
                    showSharps={root.sharps}
                    minKey={keyboardStart}
                    maxKey={keyboardStart + 12}
                    class="block w-full"
                  />
                  <p class="mt-1 text-center font-mono text-xs font-semibold">
                    {[...keyLabels.values()].join(" · ")}
                  </p>
                </div>
                <div class="col-span-2 sm:col-span-1">
                  <p
                    class="text-primary-700-300 mb-1 font-mono text-xs font-semibold"
                    aria-label={`Formula ${formula}`}
                  >
                    {formula}
                  </p>
                  <p class="text-surface-700-300 text-sm">{description}</p>
                  {#if kind === ChordKind.HalfDiminished7}
                    <p class="text-surface-600-400 mt-1 text-xs">
                      Common symbols are <strong>{root.label}m7♭5</strong> and
                      <strong>{root.label}ø7</strong>. A dash in lead sheets often means minor.
                    </p>
                  {:else if kind === ChordKind.Augmented7}
                    <p class="text-surface-600-400 mt-1 text-xs">
                      Also written <strong>{root.label}maj7♯5</strong>. Some chord charts use
                      <strong>{root.label}aug7</strong>
                      for <strong>{root.label}7♯5</strong>, which has a minor seventh.
                    </p>
                  {/if}
                </div>
              </li>
            {/each}
          </ul>
        </section>
      {/each}
    </div>
  </div>
</div>
