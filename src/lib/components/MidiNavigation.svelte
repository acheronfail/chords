<script lang="ts">
  import { CircleQuestionMarkIcon } from "@lucide/svelte";
  import { Tooltip } from "bits-ui";
  import { getMidiContext, midiMashKeyCount } from "#lib/context/midi.svelte.ts";
  import PianoRoll from "./PianoRoll.svelte";

  const midi = getMidiContext();
  const exampleKeys = new Set([65, 67, 69, 71, 72, 74, 76]);
</script>

<div
  class="border-surface-800 flex flex-wrap items-center gap-x-4 gap-y-2 border-b px-4 py-2 text-xs"
>
  <span class="font-medium">MIDI navigation</span>
  <span class="text-surface-600-400" aria-live="polite">
    {#if midi.captureMode === "tester"}
      {#if midi.navigationEnabled}
        Play the notes shown on a control. Hold {midiMashKeyCount}+ adjacent white keys to return to
        testing.
      {:else}
        Play freely to test your MIDI input. Hold {midiMashKeyCount}+ adjacent white keys to enable
        navigation.
      {/if}
    {:else if midi.captureMode === "practice"}
      Hold {midiMashKeyCount}+ adjacent white keys to end practice and return to setup.
    {:else}
      Play the notes shown on a control in any octave. Play pairs together, then release.
    {/if}
  </span>
  {#if midi.captureMode}
    <Tooltip.Provider delayDuration={150}>
      <Tooltip.Root>
        <Tooltip.Trigger
          aria-label="Show the adjacent white key gesture"
          class="text-surface-600-400 hover:text-surface-950-50 inline-flex size-6 items-center justify-center rounded-full focus-visible:outline-2"
        >
          <CircleQuestionMarkIcon size={16} aria-hidden="true" />
        </Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Content
            role="tooltip"
            side="bottom"
            sideOffset={6}
            class="card bg-surface-50-950 border-surface-300-700 z-60 w-64 max-w-[calc(100vw-1rem)] space-y-2 border p-3 text-xs shadow-lg"
          >
            <div aria-hidden="true">
              <PianoRoll pressedKeys={exampleKeys} minKey={62} maxKey={79} class="w-full" />
            </div>
            <p>
              Hold {midiMashKeyCount} or more neighboring white keys together, then release. You can start
              on any white key, in any octave.
            </p>
          </Tooltip.Content>
        </Tooltip.Portal>
      </Tooltip.Root>
    </Tooltip.Provider>
  {/if}
</div>
