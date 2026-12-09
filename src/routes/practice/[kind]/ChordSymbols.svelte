<script lang="ts">
  import autoAnimate from "@formkit/auto-animate";
  import type { Chord } from "#lib/chords.ts";
  import type { ChordOptions, Result } from "./common";

  let {
    currentChordIndex,
    chordOffset,
    chordsToPlay,
    chordResults,
    chordOptions,
  }: {
    currentChordIndex: number;
    chordOffset: number;
    chordsToPlay: Chord[];
    chordResults: Result[];
    chordOptions: ChordOptions[];
  } = $props();

  let carouselItems = $derived<number[]>([
    currentChordIndex - 1,
    currentChordIndex,
    currentChordIndex + 1,
  ]);

  // used to make sure we don't transition too quickly...
  let transitionCounter = $state(0);
</script>

<div
  use:autoAnimate={{ duration: 100 }}
  ontransitionstart={() => transitionCounter++}
  ontransitionend={() => transitionCounter--}
  class="m-auto grid h-[200px] w-full grid-cols-[1fr_2fr_1fr] items-center gap-2 px-2 sm:w-5/6 sm:gap-4"
>
  {#each carouselItems as index (index + chordOffset)}
    <div class="min-w-0 text-center">
      <div
        class="font-bold wrap-anywhere transition-all duration-100"
        class:text-error-500={chordResults[index] !== undefined &&
          chordResults[index] !== "correct"}
        class:text-success-500={chordResults[index] === "correct"}
        class:text-surface-500={index > currentChordIndex}
        class:text-4xl={index === currentChordIndex}
        class:max-sm:text-2xl={index === currentChordIndex}
      >
        {#if chordsToPlay[index]}
          {chordsToPlay[index].shortName({ sharps: chordOptions[index].sharps })}
        {:else if index === chordsToPlay.length}
          🎉
        {/if}
      </div>
    </div>
  {/each}
</div>
