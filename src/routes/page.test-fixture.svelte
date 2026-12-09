<script lang="ts">
  import { Tooltip } from "bits-ui";
  import MidiNavigation from "#lib/components/MidiNavigation.svelte";
  import { initMidiContext } from "#lib/context/midi.svelte.ts";
  import { initToasterContext } from "#lib/context/toast.ts";
  import Page from "./+page.svelte";

  initToasterContext();
  initMidiContext(() => {});
</script>

<Tooltip.Provider>
  <MidiNavigation />
  <Page />
</Tooltip.Provider>
