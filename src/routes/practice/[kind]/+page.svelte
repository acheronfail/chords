<script lang="ts">
  import { onMount } from "svelte";
  import { TriangleAlertIcon } from "@lucide/svelte";
  import { Progress } from "@skeletonlabs/skeleton-svelte";
  import { page } from "$app/state";
  import { Dialog } from "bits-ui";

  import { getMidiContext } from "#lib/context/midi.svelte.ts";
  import { getToaster } from "#lib/context/toast.ts";
  import type { Chord } from "#lib/chords.ts";
  import { midiControl, midiShortcuts } from "#lib/midi-navigation.ts";
  import { routes } from "#lib/routes.ts";
  import { settings, user } from "#lib/svelte/stores.svelte.ts";
  import MidiHint from "#lib/components/MidiHint.svelte";
  import PianoRoll from "#lib/components/PianoRoll.svelte";
  import { noteLabel, spellChord, spellChordFromRoot, type KeySignature } from "#lib/notation.ts";

  import LeadSheetSettings from "./PracticeSettings.svelte";
  import ChordSymbols from "./ChordSymbols.svelte";
  import ChordNotes from "./ChordNotes.svelte";
  import { createEndlessDraw, type ChordOptions, type Result } from "./common";
  import { getLocalTimeZone, today } from "@internationalized/date";

  const midi = getMidiContext();
  const { pressedKeys, onDevSkip, onChord } = midi;
  const { toaster } = getToaster();

  let chordsToPlay = $state<Chord[]>([]);
  let chordOptions = $state.raw<ChordOptions[]>([]);
  let chordResults = $state<Result[]>([]);
  let currentChordIndex = $state(0);
  let settingsOpen = $state(true);
  let resultsOpen = $state(false);
  let resultsButton = $state<HTMLButtonElement>();
  let timedDrill = $state(false);
  let score = $state(0);
  let totalResponseTime = $state(0);
  let drawEndlessChord = $state.raw<(() => Chord) | undefined>();
  let endlessSolved = $state(0);
  let endlessMissed = $state(0);
  let playedEndlessChord = false;
  let randomInversions = false;
  let keySignature = $state<KeySignature>("C");

  const endless = $derived(drawEndlessChord !== undefined);
  // Endless sessions keep only the previous, current, and upcoming prompts.
  const chordOffset = $derived(endless ? Math.max(0, currentChordIndex - 1) : 0);
  const activeIndex = $derived(currentChordIndex - chordOffset);
  const currentResult = $derived(chordResults[activeIndex]);
  const sessionComplete = $derived(
    !settingsOpen && !endless && currentChordIndex === chordsToPlay.length,
  );
  const answerRevealed = $derived(currentResult === "missed" || currentResult === "revealed");
  const isMissed = (result: Result) => result !== undefined && result !== "correct";
  const chordsSolved = $derived(
    endless ? endlessSolved : chordResults.filter((result) => result === "correct").length,
  );
  const chordsMissed = $derived(
    endless
      ? endlessMissed + Number(isMissed(currentResult))
      : chordResults.filter(isMissed).length,
  );
  const averageResponseTime = $derived(
    chordsSolved > 0 ? `${(totalResponseTime / chordsSolved / 1_000).toFixed(1)} s` : "—",
  );

  const optionsFor = (chord: Chord): ChordOptions => ({
    sharps: Math.random() < 0.5,
    inversion: randomInversions ? Math.floor(Math.random() * chord.intervals().length) : undefined,
  });

  function pianoPressedKeys(answerBass?: number) {
    if (answerBass === undefined || pressedKeys.size === 0) {
      return new Set(Array.from(pressedKeys, (pitch) => pitch % 24));
    }
    const octaveOffset = 12 * Math.round((Math.min(...pressedKeys) - answerBass) / 12);
    return new Set(Array.from(pressedKeys, (pitch) => pitch - octaveOffset));
  }

  let releaseMidi: (() => void) | undefined;
  let timerElapsed = $state(0);
  let timerDuration = $derived(settings.current.practice.timerDuration);

  // Each prompt keeps its own active time across any number of MIDI pauses.
  function trackResponseTime(idx: number) {
    let accumulated = 0;
    let startedAt: number | undefined;
    const elapsed = () =>
      accumulated + (startedAt === undefined ? 0 : performance.now() - startedAt);

    $effect(() => {
      if (midi.inputPaused) return;
      startedAt = performance.now();
      let frame: number | undefined;
      if (timedDrill) {
        frame = requestAnimationFrame(function update() {
          timerElapsed = Math.min(elapsed(), timerDuration);
          if (timerElapsed >= timerDuration) chordResults[idx] = "missed";
          else frame = requestAnimationFrame(update);
        });
      }

      return () => {
        accumulated = elapsed();
        startedAt = undefined;
        if (frame !== undefined) cancelAnimationFrame(frame);
      };
    });

    return elapsed;
  }

  const releasePractice = () => {
    releaseMidi?.();
    releaseMidi = undefined;
  };

  const recordPracticeSession = () => {
    const date = today(getLocalTimeZone()).toString();
    const { daysPracticed, dailyScores } = user.current;
    user.current = {
      daysPracticed: daysPracticed.includes(date) ? daysPracticed : [...daysPracticed, date],
      dailyScores: { ...dailyScores, [date]: (dailyScores[date] ?? 0) + score },
    };
  };

  const endPractice = () => {
    releasePractice();
    if (endless) {
      if (playedEndlessChord) recordPracticeSession();
      toaster.info({
        title: "Endless practice ended",
        description: `Score ${score.toLocaleString()} · ${chordsSolved} solved · ${chordsMissed} missed · Avg. response ${averageResponseTime}`,
      });
    }
    resultsOpen = false;
    settingsOpen = true;
    currentChordIndex = 0;
    timerElapsed = 0;
    chordsToPlay = [];
    chordOptions = [];
    chordResults = [];
    score = 0;
    totalResponseTime = 0;
    drawEndlessChord = undefined;
    endlessSolved = 0;
    endlessMissed = 0;
    playedEndlessChord = false;
  };

  const nextChord = () => {
    timerElapsed = 0;
    if (drawEndlessChord) {
      if (currentResult === "correct") endlessSolved++;
      if (isMissed(currentResult)) endlessMissed++;

      const next = drawEndlessChord();
      chordsToPlay = [...chordsToPlay.slice(activeIndex), next];
      chordOptions = [...chordOptions.slice(activeIndex), optionsFor(next)];
      chordResults = [currentResult];
      currentChordIndex++;
      return;
    }

    currentChordIndex = Math.min(chordsToPlay.length, currentChordIndex + 1);
    if (currentChordIndex === chordsToPlay.length) {
      releasePractice();
      recordPracticeSession();
      resultsOpen = true;
    }
  };

  const skipChord = () => {
    if (settingsOpen || !chordsToPlay[activeIndex]) return;
    chordResults[activeIndex] = "skipped";
    nextChord();
  };

  onMount(() => {
    const removeDevSkip = import.meta.env.DEV ? onDevSkip(skipChord) : undefined;
    return () => {
      releasePractice();
      removeDevSkip?.();
    };
  });

  $effect(() => {
    const prompt = currentChordIndex;
    const idx = activeIndex;
    const chord = chordsToPlay[idx];
    if (settingsOpen || !chord) return;
    const responseTime = trackResponseTime(idx);

    return onChord(chord, chordOptions[idx]?.inversion, () => {
      if (prompt !== currentChordIndex || settingsOpen) return;
      if (chordResults[idx] === undefined) {
        chordResults[idx] = "correct";
        const elapsed = responseTime();
        totalResponseTime += elapsed;
        // Full points for the first second, then halve every four seconds.
        score += Math.round(100 * 2 ** (-Math.max(0, elapsed - 1_000) / 4_000));
      }

      if (endless) playedEndlessChord = true;
      nextChord();
    });
  });

  const onStart = (chords: Chord[], startEndless: boolean) => {
    const practice = settings.current.practice;
    randomInversions = page.params.kind === "notes" && practice.randomInversions;
    keySignature = practice.keySignature;
    const draw = startEndless ? createEndlessDraw(chords) : undefined;
    drawEndlessChord = draw;
    chordsToPlay = draw ? [draw(), draw()] : chords;
    chordOptions = chordsToPlay.map(optionsFor);
    releaseMidi = midi.captureInput("practice", endPractice);
    timedDrill = practice.timerEnabled;
    settingsOpen = false;
  };
</script>

{#if settingsOpen}
  <LeadSheetSettings onSubmit={onStart} />
{:else}
  <div class="relative flex h-full max-h-full flex-col justify-between gap-4">
    <div class="max-h-full min-h-0 max-w-full min-w-0 shrink-0">
      {#if page.params.kind === "symbols"}
        <ChordSymbols
          currentChordIndex={activeIndex}
          {chordOffset}
          {chordsToPlay}
          {chordResults}
          {chordOptions}
        />
      {:else if page.params.kind === "notes"}
        <ChordNotes
          currentChordIndex={activeIndex}
          {chordsToPlay}
          {chordResults}
          {chordOptions}
          {keySignature}
        />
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

    <div class="m-auto flex w-2/3 shrink-0 flex-col gap-4 p-8 text-center">
      <div class="flex items-center justify-center">
        {#if sessionComplete}
          Complete!
        {:else if currentResult === "missed"}
          Ahh, better luck next time! Play the chord to continue.
        {:else if currentResult === "revealed"}
          Play the highlighted chord to continue.
        {:else}
          <span class="font-bold">Play this chord...</span>
        {/if}
      </div>

      {#if timedDrill}
        <label class="label flex flex-row items-center gap-2 whitespace-nowrap">
          Time remaining:
          <progress
            class="progress [&::-webkit-progress-value]:bg-error-500 [&::-moz-progress-bar]:bg-error-500"
            value={sessionComplete ? 0 : timerDuration - timerElapsed}
            max={timerDuration}
          ></progress>
        </label>
      {/if}

      {#if !endless}
        <Progress
          value={currentChordIndex}
          max={chordsToPlay.length}
          class="flex-row items-center gap-4"
        >
          <Progress.Label class="text-xs">
            Progress: {((currentChordIndex / chordsToPlay.length) * 100).toFixed(0)}%
          </Progress.Label>
          <Progress.Track>
            <Progress.Range class={sessionComplete ? "bg-success-500" : "bg-primary-500"} />
          </Progress.Track>
        </Progress>
      {/if}

      <div class="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs">
        <span class="font-semibold">Score {score}</span>
        <span class="text-success-500">
          {endless
            ? `${chordsSolved} solved`
            : `${chordsSolved}/${chordsToPlay.length} chords solved`}
        </span>
        <span class="text-error-500">{chordsMissed} missed</span>
        <span>
          Avg. response {averageResponseTime}
        </span>
      </div>

      {#if sessionComplete}
        <button
          bind:this={resultsButton}
          type="button"
          class="btn btn-sm preset-outlined-surface-500 self-center"
          onclick={() => (resultsOpen = true)}
        >
          View results
        </button>
      {:else if midi.captureMode === "practice"}
        <div class="flex flex-wrap justify-center gap-2">
          {#if !timedDrill}
            {#if !answerRevealed}
              <button
                type="button"
                class="btn btn-sm preset-outlined-surface-500"
                onclick={() => (chordResults[activeIndex] = "revealed")}
              >
                Show answer
              </button>
            {/if}
            <button
              type="button"
              class="btn btn-sm preset-outlined-surface-500"
              onclick={skipChord}
            >
              Skip chord
            </button>
          {/if}
          <button
            type="button"
            class="btn btn-sm preset-outlined-surface-500"
            onclick={endPractice}
          >
            End practice
          </button>
        </div>
      {/if}
    </div>

    {#if settings.current.practice.showPianoRoll || (answerRevealed && chordsToPlay[activeIndex])}
      {@const chord = chordsToPlay[activeIndex]}
      {@const options = chordOptions[activeIndex]}
      {@const answerNotes =
        answerRevealed && chord
          ? page.params.kind === "notes"
            ? spellChord(chord, keySignature, options?.inversion)
            : spellChordFromRoot(chord, options?.sharps ?? false)
          : []}
      {@const answerLabels = new Map(answerNotes.map((note) => [note.pitch, noteLabel(note)]))}
      <div class="relative flex max-h-2/5 min-h-0 items-center justify-center">
        <PianoRoll
          class="h-full"
          showSharps={options?.sharps}
          showNames={settings.current.practice.showPianoRollNotes}
          highlightedKeys={new Set(answerLabels.keys())}
          keyLabels={answerLabels}
          pressedKeys={pianoPressedKeys(answerNotes[0]?.pitch)}
          minKey={0}
          maxKey={Math.max(24, answerNotes.at(-1)?.pitch ?? 0)}
        />
      </div>
    {/if}
  </div>
{/if}

<Dialog.Root bind:open={resultsOpen}>
  <Dialog.Overlay class="fixed inset-0 z-50 bg-black/60" />
  <Dialog.Content
    data-midi-scope="modal"
    class="border-surface-300-700 bg-surface-100-900 rounded-container fixed inset-x-4 top-1/2 z-50 mx-auto max-h-[calc(100dvh-2rem)] max-w-md -translate-y-1/2 overflow-y-auto border p-6 text-center shadow-xl sm:p-8"
    onCloseAutoFocus={(event) => {
      if (resultsButton) {
        event.preventDefault();
        resultsButton.focus();
      }
    }}
  >
    <Dialog.Title class="text-xl font-semibold">Practice complete</Dialog.Title>

    <dl class="mt-6">
      <dt class="text-surface-600-400 text-sm font-medium">Score</dt>
      <dd class="mt-1 text-6xl font-bold tracking-tight tabular-nums sm:text-7xl">
        {score.toLocaleString()}
      </dd>
    </dl>

    <dl class="border-surface-300-700 mt-6 grid grid-cols-3 gap-3 border-t pt-5">
      <div>
        <dt class="text-surface-600-400 text-sm">Chords solved</dt>
        <dd class="mt-1 text-xl font-semibold tabular-nums">
          {chordsSolved}/{chordsToPlay.length}
        </dd>
      </div>
      <div>
        <dt class="text-surface-600-400 text-sm">Missed</dt>
        <dd class="mt-1 text-xl font-semibold tabular-nums">{chordsMissed}</dd>
      </div>
      <div>
        <dt class="text-surface-600-400 text-sm">Avg. response</dt>
        <dd class="mt-1 text-xl font-semibold tabular-nums">
          {averageResponseTime}
        </dd>
      </div>
    </dl>

    <button
      type="button"
      class="btn preset-filled-primary-500 mt-6"
      {...midiControl(midiShortcuts.back)}
      onclick={endPractice}
    >
      Back to setup
      <MidiHint shortcut={midiShortcuts.back} />
    </button>
  </Dialog.Content>
</Dialog.Root>
