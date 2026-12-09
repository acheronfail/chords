<script lang="ts">
  import { midiNumberToNoteName } from "#lib/chords.ts";
  import { getMidiContext } from "#lib/context/midi.svelte.ts";
  import {
    isMidiAdjustment,
    type MidiAdjustment,
    type MidiShortcut,
  } from "#lib/midi-navigation.ts";
  import Tooltip from "./Tooltip.svelte";

  let {
    shortcut,
    showTooltip = true,
  }: { shortcut?: MidiShortcut | MidiAdjustment; showTooltip?: boolean } = $props();
  const midi = getMidiContext();

  function noteNames(shortcut: MidiShortcut) {
    const notes = typeof shortcut === "number" ? [shortcut] : shortcut;
    return notes.map((note) => midiNumberToNoteName(note, { sharps: true })).join("+");
  }
</script>

{#snippet key(shortcut: MidiShortcut, sign = "")}
  <kbd
    class="inline-flex shrink-0 items-center rounded border border-current/30 px-1.5 py-0.5 text-xs leading-none font-medium whitespace-nowrap"
  >
    {sign}{noteNames(shortcut)}
  </kbd>
{/snippet}

{#if midi.hasConnectedInput && shortcut !== undefined}
  {#snippet hint(props: Record<string, unknown> = {})}
    <span {...props} class="inline-flex flex-wrap items-center gap-1" data-midi-hint>
      {#if isMidiAdjustment(shortcut)}
        {#if shortcut.decrease !== undefined}
          {@render key(shortcut.decrease, "− ")}
        {/if}
        {#if shortcut.increase !== undefined}
          {@render key(shortcut.increase, "+ ")}
        {/if}
      {:else}
        {@render key(shortcut)}
      {/if}
    </span>
  {/snippet}
  {#if showTooltip}
    <Tooltip trigger={hint} content="Play these MIDI notes in any octave" />
  {:else}
    {@render hint()}
  {/if}
{/if}
