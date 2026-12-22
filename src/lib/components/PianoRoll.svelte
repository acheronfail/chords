<script module lang="ts">
  export type KeyState = "upcoming" | "next" | "played" | "wrong";
</script>

<script lang="ts">
  import { isMidiNumberBlackNote, midiNumberToNoteName } from "../chords";
  import { settings } from "../svelte/stores.svelte";

  interface Key {
    key: number;
    octave: number;
    inOctave: number;
    isBlack: boolean;
    x: number;
    width: number;
  }

  let {
    pressedKeys,
    highlightedKeys = new Set<number>(),
    keyLabels,
    keyStates,
    showNames = $bindable(false),
    showSharps = true,
    minKey,
    maxKey,
    class: classes = "",
  }: {
    pressedKeys: ReadonlySet<number>;
    highlightedKeys?: Set<number>;
    keyStates?: ReadonlyMap<number, KeyState>;
    keyLabels?: ReadonlyMap<number, string>;
    showNames?: boolean | "withNumbers";
    showSharps?: boolean;
    minKey?: number;
    maxKey?: number;
    class?: string;
  } = $props();

  const SVG_WIDTH = 100;
  const KEY_OFFSETS = [0, 0.6, 1, 1.8, 2, 3, 3.6, 4, 4.7, 5, 5.8, 6];
  const KEY_WIDTH_WHITE = 1;
  const KEY_WIDTH_BLACK = 0.6;
  const KEY_HEIGHT_WHITE = 500;
  const KEY_HEIGHT_BLACK = 350;
  const OCTAVE_WIDTH = KEY_WIDTH_WHITE * 7;

  const pianoRollMinKey = $derived(minKey ?? settings.current.pianoRollMinKey);
  const pianoRollMaxKey = $derived(maxKey ?? settings.current.pianoRollMaxKey);

  const keys = $derived.by(() => {
    return [...Array(pianoRollMaxKey - pianoRollMinKey + 1)].map((_, i): Key => {
      const key = pianoRollMinKey + i;
      const octave = Math.floor((i + pianoRollMinKey) / 12);
      const inOctave = (i + pianoRollMinKey) % 12;
      const isBlack = isMidiNumberBlackNote(key);
      const x = octave * OCTAVE_WIDTH + KEY_OFFSETS[inOctave];
      const width = isBlack ? KEY_WIDTH_BLACK : KEY_WIDTH_WHITE;
      return { key, octave, inOctave, isBlack, x, width };
    });
  });

  let minX = $derived(keys[0].x);
  let lastKey = $derived(keys[keys.length - 1]);
  let maxX = $derived(lastKey.x + lastKey.width);
  let totalX = $derived(maxX - minX);
  let svgFactor = $derived(SVG_WIDTH / totalX);
  let svgHeight = $derived(KEY_HEIGHT_WHITE / totalX);

  const keyColors = ({ key, isBlack }: Key) => {
    const light = "fill-surface-50";
    const dark = "fill-surface-950";
    const pressed = pressedKeys.has(key);
    switch (keyStates?.get(key)) {
      case "wrong":
        return ["fill-error-700", light];
      case "next":
        return ["fill-secondary-500", light];
      case "played":
        return pressed ? ["fill-primary-300", dark] : ["fill-primary-500", light];
      case "upcoming":
        return [isBlack ? "fill-secondary-200" : "fill-secondary-100", dark];
    }
    if (highlightedKeys.has(key)) {
      return [pressed ? "fill-primary-300" : "fill-secondary-500", light];
    }
    if (pressed) return ["fill-primary-500", light];
    return isBlack ? [dark, light] : [light, dark];
  };
</script>

{#snippet renderKey(key: Key)}
  {@const x = (key.x - minX) * svgFactor}
  {@const y = 0}
  {@const width = key.width * svgFactor}
  {@const height = (key.isBlack ? KEY_HEIGHT_BLACK : KEY_HEIGHT_WHITE) / totalX}

  {@const [fill, textFill] = keyColors(key)}

  <g>
    <rect {x} {y} {width} {height} class={fill} stroke="black" stroke-width={0.1} />
    {#if showNames}
      {@const textSize = width / 2}
      {@const textY = height - textSize}

      <text x={x + width / 2} y={textY} font-size={textSize} class={textFill} text-anchor="middle">
        {keyLabels?.get(key.key) ??
          midiNumberToNoteName(key.key, {
            sharps: showSharps,
            withNumber: showNames === "withNumbers",
          })}
      </text>
    {/if}
  </g>
{/snippet}

<svg
  version="1.1"
  viewBox="0 0 {SVG_WIDTH} {svgHeight}"
  role="graphics-object"
  preserveAspectRatio="xMidYMid meet"
  class={classes}
>
  <g>
    {#each keys as key}
      {#if !key.isBlack}
        {@render renderKey(key)}
      {/if}
    {/each}
    {#each keys as key}
      {#if key.isBlack}
        {@render renderKey(key)}
      {/if}
    {/each}
  </g>
</svg>
