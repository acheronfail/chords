<script lang="ts">
  import { page } from "$app/state";
  import {
    ArrowLeftIcon,
    PanelRightCloseIcon,
    PanelRightOpenIcon,
    PanelTopCloseIcon,
    PanelTopOpenIcon,
    SettingsIcon,
  } from "@lucide/svelte";
  import { AppBar } from "@skeletonlabs/skeleton-svelte";

  import { routes } from "#lib/routes.ts";
  import MidiHint from "#lib/components/MidiHint.svelte";
  import { midiControl, midiShortcuts } from "#lib/midi-navigation.ts";
  import Settings from "../lib/components/Settings.svelte";

  let {
    classes = "",
    sidebarCollapsed = $bindable(),
  }: {
    classes?: string;
    sidebarCollapsed: boolean;
  } = $props();

  let settingsOpen = $state(false);

  let title = $derived.by(() => {
    switch (page.url.pathname) {
      case routes.home:
        return "Chords";
      case routes.practiceSymbols:
        return "Practice - Chord Symbols";
      case routes.practiceNotes:
        return "Practice - Sheet Music";
      case routes.chordReference:
        return "Chord Reference";
      case routes.midiDebug:
        return "MIDI Debugger";
      default: {
        const parts = page.url.pathname.split("/");
        return parts[parts.length - 1];
      }
    }
  });
</script>

<svelte:head>
  <title>Chords | {title}</title>
</svelte:head>

<Settings bind:open={settingsOpen} />

<AppBar class="sticky top-0 z-40 {classes}">
  <AppBar.Toolbar class="grid-cols-[auto_minmax(0,1fr)_auto] max-sm:gap-2 max-sm:px-2">
    <AppBar.Lead class="flex items-center gap-2">
      <button
        type="button"
        class="btn preset-outlined-surface-500"
        aria-label="Toggle practice calendar"
        aria-expanded={!sidebarCollapsed}
        {...midiControl(midiShortcuts.sidebar)}
        onclick={() => (sidebarCollapsed = !sidebarCollapsed)}
      >
        {#if sidebarCollapsed}
          <PanelTopOpenIcon class="md:hidden" />
          <PanelRightCloseIcon class="hidden md:block" />
        {:else}
          <PanelTopCloseIcon class="md:hidden" />
          <PanelRightOpenIcon class="hidden md:block" />
        {/if}
        <MidiHint shortcut={midiShortcuts.sidebar} />
      </button>
      {#if page.url.pathname !== routes.home}
        <a
          href={routes.home}
          aria-label="Back to home"
          class="btn preset-outlined-surface-500"
          {...midiControl(midiShortcuts.back)}
        >
          <ArrowLeftIcon />
          <span class="hidden sm:inline">back</span>
          <MidiHint shortcut={midiShortcuts.back} />
        </a>
      {/if}
    </AppBar.Lead>
    <AppBar.Headline class="flex items-center justify-center">
      <h1 class="text-center text-sm leading-tight font-bold wrap-anywhere sm:text-lg">{title}</h1>
    </AppBar.Headline>
    <AppBar.Trail>
      <button
        type="button"
        class="btn preset-outlined-surface-500"
        aria-label="Settings"
        {...midiControl(midiShortcuts.settings)}
        onclick={() => (settingsOpen = true)}
      >
        <SettingsIcon />
        <MidiHint shortcut={midiShortcuts.settings} />
      </button>
    </AppBar.Trail>
  </AppBar.Toolbar>
</AppBar>
