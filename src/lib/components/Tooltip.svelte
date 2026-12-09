<script lang="ts">
  import { Tooltip } from "bits-ui";
  import type { Snippet } from "svelte";
  import type { MouseEventHandler } from "svelte/elements";

  let {
    trigger,
    content,
    contentClass = "",
    disabled = false,
    openOnClick = false,
    onclick,
  }: {
    trigger: Snippet<[Record<string, unknown>]>;
    content: string | Snippet;
    contentClass?: string;
    disabled?: boolean;
    openOnClick?: boolean;
    onclick?: MouseEventHandler<HTMLButtonElement>;
  } = $props();

  let open = $state(false);

  const handleClick: MouseEventHandler<HTMLButtonElement> = (event) => {
    onclick?.(event);
    if (openOnClick && !disabled) open = true;
  };
</script>

<Tooltip.Root {disabled} bind:open disableCloseOnTriggerClick={openOnClick}>
  <Tooltip.Trigger onclick={handleClick}>
    {#snippet child({ props })}
      {@const { type, tabindex, disabled, ...attributes } = props}
      {@render trigger(attributes)}
    {/snippet}
  </Tooltip.Trigger>
  <Tooltip.Portal>
    <Tooltip.Content
      role="tooltip"
      side="bottom"
      sideOffset={6}
      collisionPadding={8}
      class={[
        "card bg-surface-50-950 border-surface-300-700 z-60 max-w-[calc(100vw-1rem)] border p-3 text-xs shadow-lg",
        contentClass,
      ]}
    >
      {#if typeof content === "string"}
        {content}
      {:else}
        {@render content()}
      {/if}
    </Tooltip.Content>
  </Tooltip.Portal>
</Tooltip.Root>
