<script lang="ts">
  import { Switch } from "@skeletonlabs/skeleton-svelte";
  import { onMount } from "svelte";

  import { chordsByNotes, createChordMapKey, midiNumberToNoteName } from "#lib/chords.ts";
  import PianoRoll from "#lib/components/PianoRoll.svelte";
  import MidiHint from "#lib/components/MidiHint.svelte";
  import { getMidiContext } from "#lib/context/midi.svelte.ts";
  import { availableMidiAdjustment, midiControl, midiShortcuts } from "#lib/midi-navigation.ts";
  import { settings } from "#lib/svelte/stores.svelte.ts";

  const availableKeys = new Array(128).fill(0).map((_, i) => i);
  const minimumRange = 12;
  const shortcuts = midiShortcuts.tester;

  const { pressedKeys, captureInput } = getMidiContext();
  onMount(() => captureInput("tester"));
  let showNames = $state(true);
  let showSharps = $state(true);
  let pianoRollShowNames = $derived<boolean | "withNumbers">(showNames ? "withNumbers" : false);
  let sharpsShortcut = $derived(showNames ? shortcuts.showSharps : undefined);
  let firstKey = $derived(settings.current.pianoRollMinKey);
  let lastKey = $derived(settings.current.pianoRollMaxKey);
  let firstKeyAdjustment = $derived(
    availableMidiAdjustment(shortcuts.firstKey, {
      decrease: firstKey > 0,
      increase: firstKey < lastKey - minimumRange,
    }),
  );
  let lastKeyAdjustment = $derived(
    availableMidiAdjustment(shortcuts.lastKey, {
      decrease: lastKey > firstKey + minimumRange,
      increase: lastKey < availableKeys.length - 1,
    }),
  );

  let chordKey = $derived(createChordMapKey(pressedKeys));
  let possibleChords = $derived(chordsByNotes.get(chordKey));
  let nameOptions = $derived({ sharps: showSharps });

  let possibleChordShortNames = $derived(
    possibleChords?.map((chord) => `${chord.shortName(nameOptions)}`).join(", "),
  );
  let possibleChordLongNames = $derived(
    possibleChords?.map((chord) => `${chord.name(nameOptions)}`).join(", "),
  );
  let pressedKeyNames = $derived(
    Array.from(pressedKeys)
      .map((key) => midiNumberToNoteName(key, { sharps: showSharps }))
      .join(", "),
  );
</script>

<main>
  <PianoRoll {pressedKeys} {showSharps} showNames={pianoRollShowNames} />

  <div class="table-wrap">
    <table class="table">
      <tbody>
        <tr>
          <th scope="row" class="text-surface-300 bg-surface-900" colspan="2">
            <span class="text-md font-bold underline">Options</span>
          </th>
        </tr>

        <tr>
          <th scope="row">
            <label for="pianoRollMinKey" class="label cursor-pointer">
              First key on Piano Roll <MidiHint shortcut={firstKeyAdjustment} />
            </label>
          </th>
          <td class="w-1/2">
            <select
              id="pianoRollMinKey"
              class="select bg-primary-950"
              bind:value={settings.current.pianoRollMinKey}
              {...midiControl(firstKeyAdjustment)}
            >
              {#each availableKeys.slice(0, lastKey - minimumRange + 1) as key}
                <option value={key}>
                  {midiNumberToNoteName(key, { sharps: showSharps, withNumber: true })}
                </option>
              {/each}
            </select>
          </td>
        </tr>

        <tr>
          <th scope="row">
            <label for="pianoRollMaxKey" class="label cursor-pointer">
              Last key on Piano Roll <MidiHint shortcut={lastKeyAdjustment} />
            </label>
          </th>
          <td>
            <select
              id="pianoRollMaxKey"
              class="select bg-primary-950"
              bind:value={settings.current.pianoRollMaxKey}
              {...midiControl(lastKeyAdjustment)}
            >
              {#each availableKeys.slice(firstKey + minimumRange) as key}
                <option value={key}>
                  {midiNumberToNoteName(key, { sharps: showSharps, withNumber: true })}
                </option>
              {/each}
            </select>
          </td>
        </tr>

        <tr>
          <th scope="row">
            <label for="showNoteNames" class="label cursor-pointer">
              Show Note Names? <MidiHint shortcut={shortcuts.showNames} />
            </label>
          </th>
          <td class="text-right">
            <Switch
              ids={{ hiddenInput: "showNoteNames" }}
              checked={showNames}
              onCheckedChange={() => (showNames = !showNames)}
            >
              <Switch.Control><Switch.Thumb /></Switch.Control>
              <Switch.HiddenInput {...midiControl(shortcuts.showNames)} />
            </Switch>
          </td>
        </tr>

        <tr>
          <th scope="row">
            <label
              for="chordNotationUsesSharps"
              class="label cursor-pointer"
              class:text-surface-300={!showNames}
              class:line-through={!showNames}
            >
              Sharps instead of flats? <MidiHint shortcut={sharpsShortcut} />
            </label>
          </th>
          <td class="text-right">
            <Switch
              ids={{ hiddenInput: "chordNotationUsesSharps" }}
              disabled={!showNames}
              checked={showSharps}
              onCheckedChange={(e) => (showSharps = e.checked)}
            >
              <Switch.Control><Switch.Thumb /></Switch.Control>
              <Switch.HiddenInput {...midiControl(sharpsShortcut)} />
            </Switch>
          </td>
        </tr>

        <tr>
          <th scope="row" class="text-surface-300 bg-surface-900" colspan="2">
            <span class="text-md font-bold underline">Info</span>
          </th>
        </tr>
        <tr class="font-mono">
          <th scope="row" class="text-surface-300">Pressed Keys</th>
          <td class="text-right">{pressedKeyNames}</td>
        </tr>
        <tr class="font-mono">
          <th scope="row" class="text-surface-300">Possible Chords (short)</th>
          <td class="text-right">{possibleChordShortNames}</td>
        </tr>
        <tr class="font-mono">
          <th scope="row" class="text-surface-300">Possible Chords (long)</th>
          <td class="text-right">{possibleChordLongNames}</td>
        </tr>
      </tbody>
    </table>
  </div>
</main>
