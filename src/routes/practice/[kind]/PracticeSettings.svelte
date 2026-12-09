<script lang="ts">
  import { Switch } from "@skeletonlabs/skeleton-svelte";
  import { Chord, ChordKind, ChordNames, chordsByKinds, Clef } from "#lib/chords.ts";
  import { shuffle } from "#lib/array.ts";
  import MidiHint from "#lib/components/MidiHint.svelte";
  import { availableMidiAdjustment, midiControl, midiShortcuts } from "#lib/midi-navigation.ts";
  import { keySignatureLabel, keySignatures } from "#lib/notation.ts";
  import { page } from "$app/state";
  import { settings } from "../../../lib/svelte/stores.svelte";

  let { onSubmit }: { onSubmit: (chords: Chord[], endless: boolean) => void } = $props();
  const shortcuts = midiShortcuts.practice;
  const minChordCount = 5;
  const minTimerDuration = 100;
  const clefs = Object.values(Clef);
  const values = Object.values(ChordKind).filter((v) => typeof v === "number");

  let kinds: ReadonlySet<ChordKind> = $derived(new Set(settings.current.practice.chordKinds));
  let kindsValid = $derived(kinds.size > 0);
  let endless = $derived(settings.current.practice.endless);
  let countValid = $derived(settings.current.practice.chordCount >= minChordCount);
  let timerEnabled = $derived(settings.current.practice.timerEnabled);
  let timerValid = $derived(settings.current.practice.timerDuration >= minTimerDuration);
  let valid = $derived((endless || countValid) && kindsValid && (!timerEnabled || timerValid));
  let beginShortcut = $derived(valid ? shortcuts.begin : undefined);
  let allShortcut = $derived(kinds.size < values.length ? shortcuts.all : undefined);
  let noneShortcut = $derived(kindsValid ? shortcuts.none : undefined);
  let countAdjustment = $derived(
    endless
      ? undefined
      : availableMidiAdjustment(shortcuts.count, {
          decrease: settings.current.practice.chordCount > minChordCount,
        }),
  );
  let durationAdjustment = $derived(
    timerEnabled
      ? availableMidiAdjustment(shortcuts.duration, {
          decrease: settings.current.practice.timerDuration > minTimerDuration,
        })
      : undefined,
  );
  let clefIndex = $derived(clefs.indexOf(settings.current.practice.clef));
  let clefAdjustment = $derived(
    availableMidiAdjustment(shortcuts.clef, {
      decrease: clefIndex > 0,
      increase: clefIndex < clefs.length - 1,
    }),
  );
  let signatureIndex = $derived(keySignatures.indexOf(settings.current.practice.keySignature));
  let signatureAdjustment = $derived(
    availableMidiAdjustment(shortcuts.keySignature, {
      decrease: signatureIndex > 0,
      increase: signatureIndex < keySignatures.length - 1,
    }),
  );

  const setChordKind = (kind: ChordKind, checked: boolean) => {
    const practice = settings.current.practice;
    const selected = new Set(practice.chordKinds);
    if (selected.has(kind) === checked) return;

    if (checked) selected.add(kind);
    else selected.delete(kind);
    practice.chordKinds = [...selected];
  };
  const noChords = () => {
    const practice = settings.current.practice;
    if (practice.chordKinds.length > 0) practice.chordKinds = [];
  };
  const allChords = () => {
    const practice = settings.current.practice;
    const selected = new Set(practice.chordKinds);
    if (selected.size === values.length) return;

    practice.chordKinds = [...new Set([...selected, ...values])];
  };
  const randomiseChords = () => {
    const count = Math.floor(Math.random() * values.length) + 1;
    settings.current.practice.chordKinds = shuffle(values).slice(0, count);
  };

  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    if (!valid) return;

    const pool = chordsByKinds(kinds);
    if (endless) {
      onSubmit(pool, true);
      return;
    }

    const count = settings.current.practice.chordCount;
    const chordsToPlay: Chord[] = [];
    while (chordsToPlay.length < count) {
      chordsToPlay.push(...pool);
    }
    onSubmit(shuffle(chordsToPlay).slice(0, count), false);
  };
</script>

<form
  class="m-auto flex w-full max-w-3xl flex-col justify-between gap-10 p-4 sm:p-10"
  onsubmit={submit}
>
  <div class="flex flex-col gap-2">
    <h3 class="font-bold">Chords</h3>

    <div class="flex flex-col gap-1">
      <div class="flex flex-wrap items-center justify-between gap-4">
        <span>Which chords should be included?</span>
        <div class="flex flex-wrap gap-1">
          <button
            type="button"
            class="btn preset-outlined-surface-500"
            {...midiControl(allShortcut)}
            onclick={allChords}
          >
            all <MidiHint shortcut={allShortcut} />
          </button>
          <button
            type="button"
            class="btn preset-outlined-surface-500"
            {...midiControl(shortcuts.random)}
            onclick={randomiseChords}
          >
            random <MidiHint shortcut={shortcuts.random} />
          </button>
          <button
            type="button"
            class="btn preset-outlined-surface-500"
            {...midiControl(noneShortcut)}
            onclick={noChords}
          >
            none <MidiHint shortcut={noneShortcut} />
          </button>
        </div>
      </div>
      <div class="grid grid-cols-2 gap-1">
        {#each Object.entries(ChordNames) as [kind, [name]]}
          {@const k = Number(kind) as ChordKind}
          {@const shortcut = shortcuts.chords[k]}
          <Switch
            class="flex cursor-pointer items-center gap-2 select-none"
            checked={kinds.has(k)}
            onCheckedChange={({ checked }) => setChordKind(k, checked)}
          >
            <Switch.Control><Switch.Thumb /></Switch.Control>
            <Switch.Label class="flex flex-wrap items-center gap-1 text-base">
              {name}
              <MidiHint {shortcut} />
            </Switch.Label>
            <Switch.HiddenInput {...midiControl(shortcut)} />
          </Switch>
        {/each}
      </div>
      {#if !kindsValid}
        <span class="text-error-500 text-xs">Must select at least one chord kind</span>
      {/if}
    </div>

    {#if page.params.kind === "notes"}
      <Switch
        class="flex items-center justify-between gap-4"
        checked={settings.current.practice.randomInversions}
        onCheckedChange={(e) => (settings.current.practice.randomInversions = e.checked)}
      >
        <Switch.Label class="cursor-pointer text-base select-none">
          Randomise chord inversions? <MidiHint shortcut={shortcuts.inversions} />
        </Switch.Label>
        <Switch.Control><Switch.Thumb /></Switch.Control>
        <Switch.HiddenInput {...midiControl(shortcuts.inversions)} />
      </Switch>
      <div class="flex items-center justify-between gap-4">
        <label class="label flex cursor-pointer items-center gap-2 select-none" for="clef">
          Clef <MidiHint shortcut={clefAdjustment} />
        </label>
        <select
          class="select"
          id="clef"
          bind:value={settings.current.practice.clef}
          {...midiControl(clefAdjustment)}
        >
          {#each clefs as clef}
            <option value={clef}>{clef}</option>
          {/each}
        </select>
      </div>
      <div class="flex items-center justify-between gap-4">
        <label class="label flex cursor-pointer items-center gap-2 select-none" for="key-signature">
          Key signature <MidiHint shortcut={signatureAdjustment} />
        </label>
        <select
          class="select"
          id="key-signature"
          bind:value={settings.current.practice.keySignature}
          {...midiControl(signatureAdjustment)}
        >
          {#each keySignatures as key}
            <option value={key}>{keySignatureLabel(key)}</option>
          {/each}
        </select>
      </div>
    {/if}
  </div>

  <div class="flex flex-col gap-2">
    <Switch
      class="flex items-center justify-between gap-4"
      checked={endless}
      onCheckedChange={(e) => (settings.current.practice.endless = e.checked)}
    >
      <Switch.Label class="cursor-pointer text-base select-none">
        Endless practice <MidiHint shortcut={shortcuts.endless} />
      </Switch.Label>
      <Switch.Control><Switch.Thumb /></Switch.Control>
      <Switch.HiddenInput {...midiControl(shortcuts.endless)} />
    </Switch>
    <label class="label">
      <h3 class="font-bold">
        Number of chords to practice <MidiHint shortcut={countAdjustment} />
      </h3>
      <input
        type="number"
        class="input"
        name="count"
        min={minChordCount}
        {...midiControl(countAdjustment)}
        disabled={endless}
        oninput={(e) => (settings.current.practice.chordCount = parseInt(e.currentTarget.value))}
        value={settings.current.practice.chordCount}
      />
      {#if !endless && !countValid}
        <span class="text-error-500 text-xs">Must be at least {minChordCount}</span>
      {/if}
    </label>
  </div>

  <div class="flex flex-col gap-2">
    <h3 class="font-bold">Timer Options</h3>

    <Switch
      class="flex items-center justify-between gap-4"
      checked={timerEnabled}
      onCheckedChange={(e) => (settings.current.practice.timerEnabled = e.checked)}
    >
      <Switch.Label class="cursor-pointer text-base select-none">
        Countdown drill <MidiHint shortcut={shortcuts.timer} />
      </Switch.Label>
      <Switch.Control><Switch.Thumb /></Switch.Control>
      <Switch.HiddenInput {...midiControl(shortcuts.timer)} />
    </Switch>

    <label class="label">
      <span class="label-text">
        Time per chord (milliseconds) <MidiHint shortcut={durationAdjustment} />
      </span>
      <input
        type="number"
        class="input"
        name="timer"
        min={minTimerDuration}
        data-midi-step="500"
        {...midiControl(durationAdjustment)}
        disabled={!timerEnabled}
        oninput={(e) => (settings.current.practice.timerDuration = parseInt(e.currentTarget.value))}
        value={settings.current.practice.timerDuration}
      />
      {#if timerEnabled && !timerValid}
        <span class="text-error-500 text-xs">Must be at least {minTimerDuration}</span>
      {/if}
    </label>
  </div>

  <div class="flex flex-col gap-2">
    <h3 class="font-bold">Other Options</h3>

    <Switch
      class="flex items-center justify-between gap-4"
      checked={settings.current.practice.showPianoRollNotes}
      onCheckedChange={(e) => (settings.current.practice.showPianoRollNotes = e.checked)}
    >
      <Switch.Label class="cursor-pointer text-base select-none">
        Show Notes on Piano Roll <MidiHint shortcut={shortcuts.showNotes} />
      </Switch.Label>
      <Switch.Control><Switch.Thumb /></Switch.Control>
      <Switch.HiddenInput {...midiControl(shortcuts.showNotes)} />
    </Switch>

    <Switch
      class="flex items-center justify-between gap-4"
      checked={settings.current.practice.showPianoRoll}
      onCheckedChange={(e) => (settings.current.practice.showPianoRoll = e.checked)}
    >
      <Switch.Label class="cursor-pointer text-base select-none">
        Always show piano roll <MidiHint shortcut={shortcuts.showPiano} />
      </Switch.Label>
      <Switch.Control><Switch.Thumb /></Switch.Control>
      <Switch.HiddenInput {...midiControl(shortcuts.showPiano)} />
    </Switch>
  </div>

  <div class="flex flex-col">
    <button
      type="submit"
      class="btn preset-filled-primary-500"
      disabled={!valid}
      {...midiControl(beginShortcut)}
    >
      Begin! <MidiHint shortcut={beginShortcut} />
    </button>
  </div>
</form>
