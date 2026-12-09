<script lang="ts">
  import { Tooltip } from "bits-ui";
  import { initMidiContext } from "#lib/context/midi.svelte.ts";
  import { initToasterContext } from "#lib/context/toast.ts";
  import Practice from "./+page.svelte";

  initToasterContext();
  initMidiContext(() => {});
</script>

<Tooltip.Provider>
  <Practice />
</Tooltip.Provider>
