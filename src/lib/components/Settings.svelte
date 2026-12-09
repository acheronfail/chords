<script lang="ts">
  import { settings } from "../svelte/stores.svelte";

  import Blanket from "./Blanket.svelte";
  import MidiHint from "./MidiHint.svelte";
  import { getMidiContext } from "#lib/context/midi.svelte.ts";
  import { availableMidiAdjustment, midiControl, midiShortcuts } from "#lib/midi-navigation.ts";
  import { routes } from "../routes";
  import { PianoIcon } from "@lucide/svelte";

  let { open = $bindable() }: { open: boolean } = $props();
  const midi = getMidiContext();
  const shortcuts = midiShortcuts.devices;
  const selectedIndex = $derived(
    midi.devices.findIndex(({ id }) => id === settings.current.midiDeviceId),
  );
  const deviceAdjustment = $derived(
    availableMidiAdjustment(shortcuts.select, {
      decrease: selectedIndex > 0,
      increase: selectedIndex >= 0 && selectedIndex < midi.devices.length - 1,
    }),
  );
</script>

<Blanket bind:open title="Settings" classes="flex flex-col w-full justify-between p-4 gap-10">
  <div class="flex flex-col gap-2">
    <h3 class="font-bold">MIDI</h3>
    <label for="midiDeviceId" class="label flex flex-wrap items-center gap-2">
      Selected Device <MidiHint shortcut={deviceAdjustment} />
    </label>
    <div class="flex flex-wrap items-center gap-2 sm:flex-nowrap">
      <select
        id="midiDeviceId"
        class="select"
        bind:value={settings.current.midiDeviceId}
        disabled={!midi.devices.length}
        {...midiControl(deviceAdjustment)}
      >
        <option disabled value={null}>- please choose a device -</option>
        {#each midi.devices as device (device.id)}
          <option value={device.id}>{device.name}</option>
        {/each}
      </select>
      <button
        type="button"
        class="btn preset-outlined-surface-500"
        {...midiControl(shortcuts.refresh)}
        onclick={midi.refreshDevices}
      >
        Refresh devices <MidiHint shortcut={shortcuts.refresh} />
      </button>
    </div>
    {#if midi.deviceError}
      <p class="text-error-500 text-sm" role="status">{midi.deviceError}</p>
    {/if}
    <a
      href={routes.midiDebug}
      class="btn btn-sm preset-outlined-surface-500 self-end"
      {...midiControl(shortcuts.tester)}
      onclick={() => (open = false)}
    >
      Open MIDI tester <PianoIcon size={16} />
      <MidiHint shortcut={shortcuts.tester} />
    </a>
  </div>

  <div class="flex flex-col">
    <button
      type="button"
      class="btn preset-outlined-surface-500 mt-10"
      {...midiControl(shortcuts.reset)}
      onclick={() => settings.reset()}
    >
      Reset all settings and caches <MidiHint shortcut={shortcuts.reset} />
    </button>
    <div class="text-surface-500 flex items-center justify-center">
      {import.meta.env.VITE_BUILD_VERSION
        ? `Version: ${import.meta.env.VITE_BUILD_VERSION}`
        : "Version: development"}
    </div>
  </div>
</Blanket>
