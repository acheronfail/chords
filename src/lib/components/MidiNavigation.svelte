<script lang="ts">
  import { CircleQuestionMarkIcon, PauseIcon } from "@lucide/svelte";
  import { getMidiContext, midiMashKeyCount } from "#lib/context/midi.svelte.ts";
  import PianoRoll from "./PianoRoll.svelte";
  import Tooltip from "./Tooltip.svelte";

  const midi = getMidiContext();
  const exampleKeys = new Set([65, 67, 69, 71, 72, 74, 76]);
</script>

{#if midi.manuallyPaused}
  <div
    class="preset-tonal-warning flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium"
    role="status"
  >
    <PauseIcon size={16} aria-hidden="true" />
    MIDI input paused
    <button type="button" class="underline underline-offset-2" onclick={midi.togglePause}>
      Resume
    </button>
  </div>
{:else if midi.hasConnectedInput}
  <div
    class="border-surface-800 flex flex-wrap items-center gap-x-4 gap-y-2 border-b px-4 py-2 text-xs"
  >
    <span class="font-medium">MIDI navigation</span>
    <span class="text-surface-600-400" aria-live="polite">
      {#if midi.captureMode === "tester"}
        {#if midi.navigationEnabled}
          Play the notes shown on a control in any octave. Hold {midiMashKeyCount}+ adjacent white
          keys to return to testing.
        {:else}
          Play freely to test your MIDI input. Hold {midiMashKeyCount}+ adjacent white keys to
          enable navigation.
        {/if}
      {:else if midi.captureMode === "practice"}
        Hold {midiMashKeyCount}+ adjacent white keys to end practice and return to setup.
      {:else}
        Play the notes shown on a control in any octave. Play pairs together, then release.
      {/if}
    </span>
    {#if midi.captureMode}
      <Tooltip contentClass="w-64 space-y-2" openOnClick>
        {#snippet trigger(props)}
          <button
            {...props}
            type="button"
            aria-label="Show the adjacent white key gesture"
            class="text-surface-600-400 hover:text-surface-950-50 inline-flex size-6 items-center justify-center rounded-full focus-visible:outline-2"
          >
            <CircleQuestionMarkIcon size={16} aria-hidden="true" />
          </button>
        {/snippet}
        {#snippet content()}
          <div aria-hidden="true">
            <PianoRoll pressedKeys={exampleKeys} minKey={62} maxKey={79} class="w-full" />
          </div>
          <p>
            Hold {midiMashKeyCount} or more neighboring white keys together, then release. You can start
            on any white key, in any octave.
          </p>
        {/snippet}
      </Tooltip>
    {/if}
  </div>
{/if}
