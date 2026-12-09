<script lang="ts">
  import { Tooltip } from "bits-ui";
  import { Toast } from "@skeletonlabs/skeleton-svelte";
  import Calendar from "#lib/components/Calendar.svelte";
  import { initMidiContext } from "#lib/context/midi.svelte.ts";
  import { getToaster, initToasterContext } from "#lib/context/toast.ts";
  import Practice from "./+page.svelte";

  let { showCalendar = false }: { showCalendar?: boolean } = $props();

  initToasterContext();
  initMidiContext(() => {});
  const { toaster } = getToaster();
</script>

<Tooltip.Provider>
  {#if showCalendar}
    <Calendar />
  {/if}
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
