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
      title: "Suspended chords",
      kinds: [ChordKind.Sus2, ChordKind.Sus4, ChordKind.Dominant7Sus4],
    },
    {
      title: "Sixth and seventh chords",
      kinds: [
        ChordKind.Major6,
        ChordKind.Minor6,
        ChordKind.Dominant7,
        ChordKind.Major7,
        ChordKind.Minor7,
        ChordKind.MinorMajor7,
        ChordKind.Diminished7,
        ChordKind.HalfDiminished7,
        ChordKind.Augmented7,
      ],
    },
    {
      title: "Added-note chords",
      kinds: [ChordKind.Add9, ChordKind.MinorAdd9, ChordKind.Major69],
    },
    {
      title: "Extended chords",
      kinds: [
        ChordKind.Dominant9,
        ChordKind.Major9,
        ChordKind.Minor9,
        ChordKind.Minor11,
        ChordKind.Dominant13,
      ],
    },
    {
      title: "Altered dominants",
      kinds: [ChordKind.Dominant7Flat9, ChordKind.Dominant7Sharp9, ChordKind.Dominant7Sharp5],
    },
  ];

  const theory: Record<ChordKind, { name: string; description: string }> = {
    [ChordKind.Major]: {
      name: "Major triad",
      description:
        "A root letter by itself indicates a major triad, built with a major third and a perfect fifth.",
    },
    [ChordKind.Minor]: {
      name: "Minor triad",
      description: "The m marks a minor third, one semitone below the third of the major triad.",
    },
    [ChordKind.Diminished]: {
      name: "Diminished triad",
      description: "Lower the fifth of a minor triad by one semitone to get a diminished fifth.",
    },
    [ChordKind.Augmented]: {
      name: "Augmented triad",
      description: "Raise the fifth of a major triad by one semitone to get an augmented fifth.",
    },
    [ChordKind.Sus2]: {
      name: "Suspended second",
      description: "The major second takes the place of the third.",
    },
    [ChordKind.Sus4]: {
      name: "Suspended fourth",
      description:
        "The perfect fourth takes the place of the third. A plain sus usually means sus4.",
    },
    [ChordKind.Dominant7Sus4]: {
      name: "Dominant seventh suspended fourth",
      description: "A suspended fourth chord with a minor seventh. It is also written 7sus.",
    },
    [ChordKind.Major6]: {
      name: "Major sixth",
      description: "The 6 adds a major sixth to a major triad.",
    },
    [ChordKind.Minor6]: {
      name: "Minor sixth",
      description: "A minor triad with a major sixth. The m applies to the third.",
    },
    [ChordKind.Dominant7]: {
      name: "Dominant seventh",
      description:
        "A major triad with a minor seventh. This chord occurs naturally on the fifth degree of a major scale, called the dominant.",
    },
    [ChordKind.Major7]: {
      name: "Major seventh",
      description:
        "The maj7 adds a major seventh to a major triad, one semitone below the next root.",
    },
    [ChordKind.Minor7]: {
      name: "Minor seventh",
      description: "A minor triad with a minor seventh, two semitones below the next root.",
    },
    [ChordKind.MinorMajor7]: {
      name: "Minor-major seventh",
      description: "A minor triad with a major seventh, one semitone below the next root.",
    },
    [ChordKind.Diminished7]: {
      name: "Diminished seventh",
      description:
        "A diminished triad with a diminished seventh, one semitone below a minor seventh.",
    },
    [ChordKind.HalfDiminished7]: {
      name: "Half-diminished seventh",
      description: "A diminished triad with a minor seventh. It is also written ø7.",
    },
    [ChordKind.Augmented7]: {
      name: "Augmented major seventh",
      description: "An augmented triad with a major seventh.",
    },
    [ChordKind.Add9]: {
      name: "Major added ninth",
      description: "A major triad with a major ninth. The add9 suffix leaves out the seventh.",
    },
    [ChordKind.MinorAdd9]: {
      name: "Minor added ninth",
      description: "A minor triad with a major ninth and no seventh.",
    },
    [ChordKind.Major69]: {
      name: "Major six-nine",
      description: "A major triad with a major sixth and a major ninth.",
    },
    [ChordKind.Dominant9]: {
      name: "Dominant ninth",
      description: "A dominant seventh chord with a major ninth, one octave above the second.",
    },
    [ChordKind.Major9]: {
      name: "Major ninth",
      description: "A major seventh chord with a major ninth.",
    },
    [ChordKind.Minor9]: {
      name: "Minor ninth",
      description: "A minor seventh chord with a major ninth.",
    },
    [ChordKind.Minor11]: {
      name: "Minor eleventh",
      description: "A minor ninth chord with a perfect eleventh, one octave above the fourth.",
    },
    [ChordKind.Dominant13]: {
      name: "Dominant thirteenth",
      description:
        "This voicing adds a major thirteenth to a dominant ninth chord. The natural eleventh is usually omitted because it clashes with the major third.",
    },
    [ChordKind.Dominant7Flat9]: {
      name: "Dominant seventh flat ninth",
      description: "A dominant seventh chord with a ninth lowered one semitone.",
    },
    [ChordKind.Dominant7Sharp9]: {
      name: "Dominant seventh sharp ninth",
      description: "A dominant seventh chord with a ninth raised one semitone.",
    },
    [ChordKind.Dominant7Sharp5]: {
      name: "Dominant seventh sharp fifth",
      description: "An augmented triad with a minor seventh. It is also written aug7.",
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
          const maxKey = Math.max(keyboardStart + 12, ...keyLabels.keys());
          return [
            chord.kind,
            { chord, keyLabels, highlightedKeys: new Set(keyLabels.keys()), maxKey },
          ];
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
              {@const { chord, keyLabels, highlightedKeys, maxKey } = examples.get(kind)!}
              {@const { name, description } = theory[kind]}
              {@const formula = chord.formula()}
              <li
                class="grid grid-cols-[minmax(0,1fr)_minmax(0,9rem)] items-center gap-x-4 gap-y-2 px-3 py-3 sm:grid-cols-[minmax(7rem,0.8fr)_9rem_minmax(0,2fr)] sm:px-4 lg:gap-x-6"
              >
                <div>
                  <h3 class="font-mono font-bold break-words sm:text-lg">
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
                    {maxKey}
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
                </div>
              </li>
            {/each}
          </ul>
        </section>
      {/each}
    </div>
  </div>
</div>
