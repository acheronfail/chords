<script lang="ts">
  import { Tooltip } from "bits-ui";
  import { Toast } from "@skeletonlabs/skeleton-svelte";
  import { initMidiContext } from "#lib/context/midi.svelte.ts";
  import { getToaster, initToasterContext } from "#lib/context/toast.ts";
  import Practice from "./+page.svelte";

  initToasterContext();
  initMidiContext(() => {});
  const { toaster } = getToaster();
</script>

<Tooltip.Provider>
  <Practice />
</Tooltip.Provider>

<Toast.Group {toaster}>
  {#snippet children(toast)}
    <Toast {toast}>
      <Toast.Message>
        <Toast.Title>{toast.title}</Toast.Title>
        <Toast.Description>{toast.description}</Toast.Description>
      </Toast.Message>
    </Toast>
  {/snippet}
</Toast.Group>
