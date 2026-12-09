<script lang="ts">
  import type { Snippet } from "svelte";
  import { slide } from "svelte/transition";
  import { AppBar } from "@skeletonlabs/skeleton-svelte";
  import { X } from "@lucide/svelte";
  import { midiControl, midiShortcuts } from "#lib/midi-navigation.ts";
  import MidiHint from "./MidiHint.svelte";
  import MidiNavigation from "./MidiNavigation.svelte";

  let {
    open = $bindable(),
    title,
    classes = "",
    children,
    onClose = () => (open = false),
  }: {
    open: boolean;
    onClose?: () => void;
    title: string;
    classes?: string;
    children: Snippet;
  } = $props();
  const titleId = $props.id();
</script>

<div data-midi-scope={open ? "modal" : undefined} inert={!open}>
  {#if open}
    <div
      transition:slide={{ axis: "x" }}
      class="bg-surface-900 fixed inset-0 z-50 overflow-y-auto p-4 sm:p-10"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <div class="m-auto max-w-3xl">
        <AppBar>
          <AppBar.Toolbar class="grid-cols-[1fr_auto]">
            <AppBar.Lead>
              <h1 id={titleId} class="text-xl font-bold underline">{title}</h1>
            </AppBar.Lead>
            <AppBar.Trail>
              <button
                type="button"
                class="btn preset-outlined-surface-500"
                aria-label="Close settings"
                {...midiControl(midiShortcuts.back)}
                onclick={onClose}
              >
                <X size={24} />
                <MidiHint shortcut={midiShortcuts.back} />
              </button>
            </AppBar.Trail>
          </AppBar.Toolbar>
        </AppBar>
        <MidiNavigation />
        <div class={classes}>
          {@render children()}
        </div>
      </div>
    </div>
  {/if}
</div>
