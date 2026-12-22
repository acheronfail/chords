<script lang="ts">
  import {
    BookOpenIcon,
    ChartNoAxesColumnIncreasingIcon,
    Music4Icon,
    PianoIcon,
    TriangleAlertIcon,
    type LucideIcon,
  } from "@lucide/svelte";
  import { fade } from "svelte/transition";

  import { routes } from "#lib/routes.ts";
  import MidiHint from "#lib/components/MidiHint.svelte";
  import { midiControl, midiShortcuts, type MidiShortcut } from "#lib/midi-navigation.ts";
  import { settings } from "#lib/svelte/stores.svelte.ts";

  interface CardProps {
    href: string;
    shortcut: MidiShortcut;
    kind: string;
    title: string;
    description: string;
    highestScore?: number;
    lastPlayed?: Date;
    icon: LucideIcon;
  }

  let cards: CardProps[] = [
    {
      href: routes.practiceSymbols,
      shortcut: midiShortcuts.home.symbols,
      icon: PianoIcon,
      kind: "Practise Chords",
      title: "Chord Symbols",
      description:
        "Practise your ability to recognise and play chords from Chord Symbols; things like Cmaj7, Dm7, G7, etc.",
    },
    {
      href: routes.practiceNotes,
      shortcut: midiShortcuts.home.notes,
      icon: Music4Icon,
      kind: "Practise Chords",
      title: "Sheet Music",
      description: "Practise your ability to recognise and play chords when notated on a staff.",
    },
    {
      href: routes.practiceScales,
      shortcut: midiShortcuts.home.scales,
      icon: ChartNoAxesColumnIncreasingIcon,
      kind: "Practise Scales",
      title: "Scales",
      description:
        "Choose your scales and play each one from the root up one octave and back down.",
    },
    {
      href: routes.chordReference,
      shortcut: midiShortcuts.home.chordReference,
      icon: BookOpenIcon,
      kind: "Learn Chords",
      title: "Chord Reference",
      description: "Look up chord symbols, see which keys to play, and learn what the names mean.",
    },
  ];
</script>

{#snippet card({
  kind,
  title,
  icon,
  href,
  shortcut,
  description,
  highestScore,
  lastPlayed,
}: CardProps)}
  <a
    {href}
    {...midiControl(shortcut)}
    class="card preset-filled-surface-100-900 border-surface-200-800 divide-surface-200-800 block divide-y overflow-hidden border"
  >
    <header>
      <div class="flex w-full items-center justify-center p-4">
        <svelte:component this={icon} size={48} />
      </div>
    </header>

    <article class="space-y-4 p-4">
      <div>
        <h2 class="h6">{kind}</h2>
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h3 class="h3">{title}</h3>
          <MidiHint {shortcut} />
        </div>
      </div>
      <p class="text-surface-300">{description}</p>
    </article>

    {#if highestScore || lastPlayed}
      <footer class="flex items-center justify-between gap-4 p-4">
        {#if highestScore}
          <small class="text-surface-300">High Score: {highestScore}</small>
        {/if}
        {#if lastPlayed}
          <small class="text-surface-300">Last Played: {lastPlayed?.toLocaleDateString()}</small>
        {/if}
      </footer>
    {/if}
  </a>
{/snippet}

{#if settings.current.midiDeviceId === null}
  <div transition:fade class="p-4">
    <div
      class="card preset-outlined-warning-500 grid grid-cols-1 items-center gap-4 p-4 lg:grid-cols-[auto_1fr_auto]"
    >
      <TriangleAlertIcon />
      <div>
        <p class="font-bold">No MIDI Device configured!</p>
        <p class="text-xs opacity-60">Please open the settings and choose a MIDI device</p>
      </div>
    </div>
  </div>
{/if}

<div class="grid w-full grid-cols-1 gap-4 p-4 sm:grid-cols-2 2xl:grid-cols-4">
  {#each cards as props}
    {@render card(props)}
  {/each}
</div>
