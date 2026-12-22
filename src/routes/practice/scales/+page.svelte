<script lang="ts">
  import { onDestroy } from "svelte";
  import { Switch } from "@skeletonlabs/skeleton-svelte";
  import { shuffle } from "#lib/array.ts";
  import { midiNumberToNoteName } from "#lib/chords.ts";
  import MidiHint from "#lib/components/MidiHint.svelte";
  import PianoRoll, { type KeyState } from "#lib/components/PianoRoll.svelte";
  import { getMidiContext } from "#lib/context/midi.svelte.ts";
  import { midiControl, midiShortcuts } from "#lib/midi-navigation.ts";
  import { noteLabel } from "#lib/notation.ts";
  import {
    arpeggiateScale,
    createScale,
    scaleKinds,
    scalePatterns,
    type Scale,
    type ScaleKind,
  } from "#lib/scales.ts";

  const midi = getMidiContext();
  const shortcuts = midiShortcuts.practice;
  const roots = Array.from({ length: 12 }, (_, pitch) => {
    const flat = midiNumberToNoteName(pitch);
    const sharp = midiNumberToNoteName(pitch, { sharps: true });
    return flat === sharp ? flat : `${flat} / ${sharp}`;
  });
  const modes = ["Scale", "Arpeggios"] as const;
  let mode = $state<(typeof modes)[number]>("Scale");
  let reverseArpeggios = $state(false);
  let selectedRoots = $state([0]);
  let selectedKinds = $state<ScaleKind[]>(["Major"]);
  const valid = $derived(selectedRoots.length > 0 && selectedKinds.length > 0);

  let queue = $state.raw<Scale[]>([]);
  let index = $state(0);
  let step = $state(0);
  let octaveOffset = $state<number>();
  let wrongKey = $state<number>();
  const scale = $derived(queue[index]);
  const groups = $derived(
    scale && mode === "Arpeggios" ? arpeggiateScale(scale, reverseArpeggios) : undefined,
  );
  const sequence = $derived(groups ? groups.flat() : scale?.notes);
  const next = $derived(sequence?.[step]);
  const group = $derived(groups ? Math.min(Math.floor(step / 3), groups.length - 1) : 0);
  const descending = $derived(scale && (groups ? group : step) > scale.peak);
  const highest = $derived(sequence && Math.max(...sequence.map((note) => note.pitch)));
  const labels = $derived.by(() => {
    const groupSize = groups ? 3 : 1;
    const notes = descending
      ? sequence.slice(scale.peak * groupSize)
      : sequence.slice(0, (scale.peak + 1) * groupSize);
    return new Map(notes.map((note) => [note.pitch, noteLabel(note)]));
  });
  const keyStates = $derived.by(() => {
    // Reuse the same keys for the return trip, or for the next arpeggio.
    const start = groups ? group * 3 : descending ? scale.peak : 0;
    const count = groups ? 3 : scale.peak + 1;
    const states = new Map<number, KeyState>();
    for (let i = start; i < start + count; i++) {
      states.set(sequence[i].pitch, i < step ? "played" : i === step ? "next" : "upcoming");
    }
    if (wrongKey !== undefined && wrongKey !== next?.pitch) states.set(wrongKey, "wrong");
    return states;
  });
  const pianoKey = (pitch: number) =>
    octaveOffset === undefined ? pitch % 12 : pitch - octaveOffset;
  const pressedKeys = $derived(new Set(Array.from(midi.pressedKeys, pianoKey)));

  let releaseInput: (() => void) | undefined;

  function resetPrompt() {
    step = 0;
    octaveOffset = undefined;
    wrongKey = undefined;
  }

  function play(pitch: number) {
    if (!next) return;
    if (octaveOffset === undefined) {
      const offset = pitch - next.pitch;
      if (offset % 12 === 0 && scale.root + offset >= 0 && highest + offset <= 127) {
        octaveOffset = offset;
      }
    }
    if (octaveOffset === undefined || pitch !== next.pitch + octaveOffset) {
      wrongKey = pianoKey(pitch);
      return;
    }

    wrongKey = undefined;
    step++;
    if (step === sequence.length) {
      if (index + 1 < queue.length) {
        index++;
        resetPrompt();
      } else {
        releaseInput?.();
      }
    }
  }

  function begin() {
    if (!valid) return;
    queue = shuffle(
      selectedRoots.flatMap((root) => selectedKinds.map((kind) => createScale(root, kind))),
    );
    index = 0;
    resetPrompt();
    const release = midi.captureInput("practice", end);
    const unsubscribe = midi.onNoteOn(play);
    releaseInput = () => {
      unsubscribe();
      release();
    };
  }

  function end() {
    releaseInput?.();
    queue = [];
  }

  onDestroy(end);
</script>

{#if !scale}
  <div class="@container mx-auto flex max-w-5xl flex-col gap-4 p-4 sm:px-8">
    <fieldset class="flex flex-wrap items-center gap-2">
      <legend class="sr-only">Practice mode</legend>
      {#each modes as choice}
        {@const shortcut = shortcuts.scaleMode[choice]}
        <button
          type="button"
          class="btn {mode === choice
            ? 'preset-filled-primary-500'
            : 'preset-outlined-surface-500'}"
          aria-pressed={mode === choice}
          {...midiControl(shortcut)}
          onclick={() => (mode = choice)}
        >
          {choice}
          <MidiHint {shortcut} />
        </button>
      {/each}
      {#if mode === "Arpeggios"}
        <Switch
          class="flex cursor-pointer items-center gap-2"
          checked={reverseArpeggios}
          onCheckedChange={({ checked }) => (reverseArpeggios = checked)}
        >
          <Switch.Control><Switch.Thumb /></Switch.Control>
          <Switch.Label class="text-base">
            Reverse each group <MidiHint shortcut={shortcuts.reverseArpeggios} />
          </Switch.Label>
          <Switch.HiddenInput {...midiControl(shortcuts.reverseArpeggios)} />
        </Switch>
      {/if}
      <span class="text-surface-600-400 text-sm">
        {mode === "Scale"
          ? "Play one octave up and back down."
          : reverseArpeggios
            ? "Play 5–3–1, then 6–4–2, up the scale and back down."
            : "Play 1–3–5, then 2–4–6, up the scale and back down."}
      </span>
    </fieldset>
    <fieldset>
      <legend class="mb-3 font-bold">Root notes</legend>
      <div class="grid grid-cols-3 gap-2 @lg:grid-cols-6">
        {#each roots as name, root}
          {@const shortcut = shortcuts.roots[root]}
          <button
            type="button"
            class="btn flex-col gap-1 px-1 {selectedRoots.includes(root)
              ? 'preset-filled-primary-500'
              : 'preset-outlined-surface-500'}"
            aria-pressed={selectedRoots.includes(root)}
            {...midiControl(shortcut)}
            onclick={() =>
              (selectedRoots = selectedRoots.includes(root)
                ? selectedRoots.filter((n) => n !== root)
                : [...selectedRoots, root])}
          >
            {name}
            <MidiHint {shortcut} />
          </button>
        {/each}
      </div>
    </fieldset>

    <fieldset>
      <legend class="mb-3 font-bold">Scales and modes</legend>
      <div class="grid gap-x-6 gap-y-2 @lg:grid-cols-2 @4xl:grid-cols-3">
        {#each scaleKinds as kind, i}
          {@const shortcut = shortcuts.scales[i]}
          {@const alias = scalePatterns[kind].alias}
          <label class="flex cursor-pointer items-start gap-2">
            <input
              type="checkbox"
              class="checkbox mt-0.5 shrink-0"
              value={kind}
              bind:group={selectedKinds}
              {...midiControl(shortcut)}
            />
            <span>
              {kind}
              <MidiHint {shortcut} />
              {#if alias}
                <small class="text-surface-600-400 block text-xs">{alias}</small>
              {/if}
            </span>
          </label>
        {/each}
      </div>
    </fieldset>
    {#if !valid}
      <p class="text-error-500">Choose at least one root note and one scale.</p>
    {/if}
    <button
      type="button"
      class="btn preset-filled-primary-500"
      disabled={!valid}
      onclick={begin}
      {...midiControl(shortcuts.begin)}
    >
      Begin! <MidiHint shortcut={shortcuts.begin} />
    </button>
  </div>
{:else}
  <div
    class="@container mx-auto flex min-h-full max-w-4xl flex-col items-center justify-center gap-4 p-4 text-center sm:px-8"
  >
    <div>
      <h2 class="text-3xl font-bold sm:text-4xl">{scale.name}</h2>
      {#if scale.alias}
        <p class="text-surface-600-400 mt-1 text-sm">{scale.alias}</p>
      {/if}
      <p aria-live="polite" class="mt-2" class:text-error-500={wrongKey !== undefined}>
        {#if !next}
          {groups ? "Arpeggios complete!" : "Scale complete!"}
        {:else if wrongKey !== undefined}
          Try {noteLabel(next)}{octaveOffset === undefined
            ? ""
            : Math.floor((octaveOffset + next.pitch - next.accidental) / 12) - 1} again
        {:else if groups}
          {descending ? "↓" : "↑"} Group {group + 1} of {groups.length} · Play {noteLabel(next)}
        {:else if step === 0}
          Start on {noteLabel(next)} in any octave. Play up one octave and back down.
        {:else}
          {descending ? "↓ Down" : "↑ Up"} to {noteLabel(next)}
        {/if}
      </p>
    </div>

    {#if groups}
      <div class="grid w-full grid-cols-[1fr_2fr_1fr] items-center gap-2 py-4">
        {#each [group - 1, group, group + 1] as i}
          <div>
            {#if groups[i]}
              <p class="text-surface-600-400 mb-2 text-xs">
                {i < group ? "Previous" : i > group ? "Next" : "Arpeggio"}
              </p>
              <ol
                class="flex items-center justify-center gap-1 @lg:gap-2"
                aria-label="Group {i + 1}"
              >
                {#each groups[i] as note, j}
                  {@const position = i * 3 + j}
                  <li
                    class={[
                      "flex aspect-square min-w-0 flex-1 items-center justify-center rounded-full font-semibold",
                      i === group
                        ? "max-w-16 text-base @lg:text-2xl"
                        : "max-w-10 text-xs opacity-60 @lg:text-base",
                      position < step
                        ? "preset-filled-primary-500"
                        : position === step
                          ? "preset-filled-secondary-500"
                          : "preset-filled-surface-200-800",
                    ]}
                    aria-current={position === step ? "step" : undefined}
                  >
                    {noteLabel(note)}
                  </li>
                {/each}
              </ol>
            {/if}
          </div>
        {/each}
      </div>
    {:else}
      <ol
        class="flex h-28 w-full items-end justify-between gap-0.5 @2xl:h-32"
        aria-label="Scale notes"
      >
        {#each scale.notes as note, i}
          {@const inactive = descending ? i < scale.peak : i > scale.peak}
          <li
            class={[
              "relative aspect-square max-w-10 min-w-0 flex-1 items-center justify-center rounded-full text-xs font-semibold @2xl:text-sm @3xl:text-base",
              inactive ? "hidden @2xl:flex" : "flex",
              i < step
                ? "preset-filled-primary-500"
                : i === step
                  ? "preset-filled-secondary-500"
                  : "preset-filled-surface-200-800",
            ]}
            style:bottom="{(note.pitch - scale.root) * 5}%"
            aria-current={i === step ? "step" : undefined}
          >
            {noteLabel(note)}
          </li>
        {/each}
      </ol>
    {/if}

    <PianoRoll
      class="w-full"
      minKey={0}
      maxKey={highest > 24 ? 36 : 24}
      {pressedKeys}
      showNames
      keyLabels={labels}
      {keyStates}
    />
    <div class="flex flex-wrap justify-center gap-2">
      {#if !next}
        <button
          type="button"
          class="btn preset-filled-primary-500"
          onclick={begin}
          {...midiControl(shortcuts.begin)}
        >
          Play again <MidiHint shortcut={shortcuts.begin} />
        </button>
      {/if}
      <button type="button" class="btn preset-outlined-surface-500" onclick={end}>
        Back to setup
      </button>
    </div>
  </div>
{/if}
