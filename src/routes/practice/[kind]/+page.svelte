<script lang="ts">
  import { onMount, untrack } from "svelte";
  import { TriangleAlertIcon } from "@lucide/svelte";
  import { Progress } from "@skeletonlabs/skeleton-svelte";
  import { page } from "$app/state";

  import { getMidiContext } from "#lib/context/midi.svelte.ts";
  import { Chord, chordsByNotes, createChordMapKey } from "#lib/chords.ts";
  import { routes } from "#lib/routes.ts";
  import { settings, user } from "#lib/svelte/stores.svelte.ts";
  import PianoRoll from "#lib/components/PianoRoll.svelte";

  import LeadSheetSettings from "./PracticeSettings.svelte";
  import ChordSymbols from "./ChordSymbols.svelte";
  import ChordNotes from "./ChordNotes.svelte";
  import type { ChordOptions, Result } from "./common";
  import { getLocalTimeZone, today } from "@internationalized/date";

  const midi = getMidiContext();
  const { pressedKeys, onDevSkip, onChord } = midi;

  let chordsToPlay = $state<Chord[]>([]);
  let chordResults = $state<Result[]>([]);
  let currentChordIndex = $state(0);
  let settingsOpen = $state(true);

  let chordOptions = $derived<ChordOptions[]>(
    chordsToPlay.map((chord) =>
      untrack(() => ({
        sharps: Math.random() < 0.5,
        inversion:
          page.params.kind === "notes" && settings.current.practice.randomInversions
            ? Math.floor(Math.random() * chord.intervals().length)
            : undefined,
      })),
    ),
  );

  // TODO: rather than a timer, keep track of time and apply a score (logarithmic)
  // which increases the shorter time between notes? set this as the score?
  let frame: number;
  let releaseMidi: (() => void) | undefined;
  let timerElapsed = $state(0);
  let timerStopped = $state(true);
  let timerDuration = $derived(settings.current.practice.timerDuration);
  const startTimer = () => {
    let last_time = performance.now();

    frame = requestAnimationFrame(function update(time) {
      frame = requestAnimationFrame(update);

      if (!timerStopped) {
        timerElapsed += Math.min(time - last_time, timerDuration - timerElapsed);
      }
      last_time = time;
    });
  };

  const releasePractice = () => {
    cancelAnimationFrame(frame);
    timerStopped = true;
    releaseMidi?.();
    releaseMidi = undefined;
  };

  const endPractice = () => {
    releasePractice();
    settingsOpen = true;
    currentChordIndex = 0;
    timerElapsed = 0;
    chordsToPlay = [];
    chordResults = [];
  };

  const nextChord = () => {
    currentChordIndex = Math.min(chordsToPlay.length, currentChordIndex + 1);
    timerElapsed = 0;
    if (currentChordIndex === chordsToPlay.length) releasePractice();
  };

  onMount(() => {
    const removeDevSkip = import.meta.env.DEV
      ? onDevSkip(() => {
          if (!settingsOpen) nextChord();
        })
      : undefined;
    return () => {
      releasePractice();
      removeDevSkip?.();
    };
  });

  $effect(() => {
    const idx = currentChordIndex;
    const chord = chordsToPlay[idx];
    if (settingsOpen || !chord) return;
    return onChord(chord, chordOptions[idx]?.inversion, () => {
      if (chordResults[idx] === undefined) {
        chordResults[idx] = "correct";
      }

      nextChord();
    });
  });

  // check if timed out
  $effect(() => {
    if (!timerStopped && settings.current.practice.timerEnabled && timerElapsed >= timerDuration) {
      chordResults[currentChordIndex] = "missed";
    }
  });

  // check if complete
  $effect(() => {
    if (!settingsOpen && currentChordIndex === chordsToPlay.length) {
      // TODO: pop up modal or something with stats
      console.log("complete!");
      // TODO: convert to/from set somewhere to avoid duplicates
      const date = today(getLocalTimeZone()).toString();
      if (!user.current.daysPracticed.includes(date)) {
        user.current.daysPracticed.push(date);
      }
    }
  });

  const onStart = () => {
    releaseMidi = midi.captureInput("practice", endPractice);
    timerStopped = false;
    settingsOpen = false;
    if (settings.current.practice.timerEnabled) {
      startTimer();
    }
  };
</script>

{#if settingsOpen}
  <LeadSheetSettings bind:chordsToPlay onSubmit={onStart} />
{:else}
  <div class="relative flex h-full max-h-full flex-col justify-between gap-4">
    <div class="max-h-full min-h-0 max-w-full min-w-0">
      {#if page.params.kind === "symbols"}
        <ChordSymbols {currentChordIndex} {chordsToPlay} {chordResults} {chordOptions} />
      {:else if page.params.kind === "notes"}
        <ChordNotes {currentChordIndex} {chordsToPlay} {chordResults} {chordOptions} />
      {:else}
        <div class="p-4">
          <div
            class="card preset-outlined-error-500 grid grid-cols-1 items-center gap-4 p-4 lg:grid-cols-[auto_1fr_auto]"
          >
            <TriangleAlertIcon />
            <div>
              <p class="font-bold">Something went wrong!</p>
              <p class="text-xs opacity-60">
                Try going back to <a class="text-primary-500 underline" href={routes.home}>
                  the homepage
                </a>?
              </p>
            </div>
          </div>
        </div>
      {/if}
    </div>

    <div class="m-auto flex w-2/3 flex-col gap-4 p-8 text-center">
      <div class="flex items-center justify-center">
        {#if currentChordIndex === chordsToPlay.length}
          Complete!
        {:else if chordResults[currentChordIndex] === "missed"}
          Ahh, better luck next time! Play the chord to continue.
        {:else}
          <span class="font-bold">Play this chord...</span>
        {/if}
      </div>

      {#if settings.current.practice.timerEnabled}
        <label class="label flex flex-row items-center gap-2 whitespace-nowrap">
          Time remaining:
          <progress
            class="progress [&::-webkit-progress-value]:bg-error-500 [&::-moz-progress-bar]:bg-error-500"
            value={timerStopped ? 0 : timerDuration - timerElapsed}
            max={timerDuration}
          ></progress>
        </label>
      {/if}

      <Progress
        value={currentChordIndex}
        max={chordsToPlay.length}
        class="flex-row items-center gap-4"
      >
        <Progress.Label class="text-xs">
          Progress: {((currentChordIndex / chordsToPlay.length) * 100).toFixed(0)}%
        </Progress.Label>
        <Progress.Track>
          <Progress.Range
            class={currentChordIndex === chordsToPlay.length ? "bg-success-500" : "bg-primary-500"}
          />
        </Progress.Track>
      </Progress>

      <div class="flex flex-row items-center justify-center gap-2 text-xs">
        <span class="text-success-500">
          {chordResults.filter((x) => x === "correct").length} correct
        </span>
        <span class="text-surface-500">|</span>
        <span class="text-error-500">
          {chordResults.filter((x) => x === "missed").length} missed
        </span>
      </div>

      {#if midi.captureMode === "practice"}
        <button
          type="button"
          class="btn btn-sm preset-outlined-surface-500 self-center"
          onclick={endPractice}
        >
          End practice
        </button>
      {/if}
    </div>

    {#if settings.current.practice.showPianoRoll || (chordResults[currentChordIndex] === "missed" && chordsToPlay[currentChordIndex])}
      {@const chord = chordsToPlay[currentChordIndex]}
      {@const options = chordOptions[currentChordIndex]}
      <div class="relative flex max-h-2/5 items-center justify-center">
        <PianoRoll
          class="h-full"
          showSharps={options?.sharps}
          showNames={settings.current.practice.showPianoRollNotes}
          highlightedKeys={new Set(chord?.inversion(options?.inversion ?? 0))}
          pressedKeys={new Set(pressedKeys.values().map((x) => x % 24))}
          minKey={0}
          maxKey={24}
        />
      </div>
    {/if}
  </div>
{/if}
