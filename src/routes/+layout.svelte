<script lang="ts">
  import "../app.css";

  import { PauseIcon } from "@lucide/svelte";
  import { Toast } from "@skeletonlabs/skeleton-svelte";
  import { Tooltip } from "bits-ui";

  import MidiNavigation from "#lib/components/MidiNavigation.svelte";
  import { getMidiContext, initMidiContext } from "#lib/context/midi.svelte.ts";
  import { getToaster, initToasterContext } from "#lib/context/toast.ts";
  import { navigateWithMidi } from "#lib/midi-navigation.ts";
  import { cleanUpPreviousSettings, settings } from "#lib/svelte/stores.svelte.ts";

  import Header from "./Header.svelte";
  import Sidebar from "./Sidebar.svelte";

  cleanUpPreviousSettings();
  initToasterContext();
  let app = $state<HTMLDivElement>();
  initMidiContext((notes) => {
    if (app) navigateWithMidi(app, notes);
  });

  let { children } = $props();

  let { toaster } = getToaster();
  const midi = getMidiContext();
</script>

<Tooltip.Provider delayDuration={150}>
  <div
    bind:this={app}
    class="relative flex h-screen w-screen max-w-screen flex-col"
    class:midi-navigation-active={midi.navigationEnabled}
    class:midi-input-captured={!midi.navigationEnabled}
  >
    <Header
      bind:sidebarCollapsed={settings.current.sidebarCollapsed}
      classes="border-b-1 border-b-surface-800"
    />
    <MidiNavigation />

    <div
      class="grid h-full max-h-full min-h-0 max-w-full min-w-0 grid-cols-1 max-md:grid-rows-[auto_minmax(0,1fr)] md:grid-cols-[auto_1fr] md:[--sidebar-slide-axis:x]"
    >
      <div class="h-full" inert={settings.current.sidebarCollapsed}>
        <Sidebar bind:collapsed={settings.current.sidebarCollapsed} />
      </div>

      <main class="relative max-h-full min-h-0 max-w-full min-w-0 grow">
        {@render children()}
      </main>
    </div>
  </div>
</Tooltip.Provider>

<Toast.Group {toaster}>
  {#snippet children(toast)}
    <Toast {toast}>
      <Toast.Message>
        <Toast.Title>{toast.title}</Toast.Title>
        <Toast.Description>{toast.description}</Toast.Description>
      </Toast.Message>
      <Toast.CloseTrigger />
    </Toast>
  {/snippet}
</Toast.Group>

{#if !midi.focused}
  <div class="fixed inset-0 z-70 grid place-items-center bg-black/40 p-4 backdrop-blur-sm">
    <div
      class="border-surface-300-700 bg-surface-100-900 rounded-container flex items-center gap-4 border px-6 py-5 shadow-xl"
      role="status"
    >
      <PauseIcon class="text-primary-400 shrink-0" aria-hidden="true" />
      <div>
        <p class="font-semibold">MIDI input paused</p>
        <p class="text-surface-600-400 text-sm">
          {midi.manuallyPaused
            ? "Use the play button in the header to resume listening."
            : "Return to this tab to resume listening."}
        </p>
      </div>
    </div>
  </div>
{/if}
