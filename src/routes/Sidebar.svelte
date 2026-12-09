<script lang="ts">
  import { slide } from "svelte/transition";
  import { CalendarDate, getLocalTimeZone, parseDate, today } from "@internationalized/date";

  import Calendar from "#lib/components/Calendar.svelte";
  import MidiHint from "#lib/components/MidiHint.svelte";
  import Tooltip from "#lib/components/Tooltip.svelte";
  import { midiControl, midiShortcuts, type MidiShortcut } from "#lib/midi-navigation.ts";
  import { user } from "#lib/svelte/stores.svelte.ts";

  let {
    collapsed = $bindable(false),
  }: {
    collapsed?: boolean;
  } = $props();

  let selectedDate = $state(today(getLocalTimeZone()));

  let totalDays = $derived(user.current.daysPracticed.length);
  let { longestStreak, longestStreakDate, daysSinceLastPractice, lastPracticeDate } = $derived.by(
    () => {
      let maxCount = 0;
      let maxStart: CalendarDate | undefined;
      let currentCount = 0;
      let currentStart: CalendarDate | undefined;
      let mostRecent: CalendarDate | undefined;

      const update = () => {
        if (currentCount > maxCount) {
          maxCount = currentCount;
          maxStart = currentStart;
        }
      };

      const dates = user.current.daysPracticed.map((d) => parseDate(d));
      for (let i = 0; i < dates.length; ++i) {
        const curr = dates[i];
        const next = dates[i + 1];

        if (!currentStart) currentStart = curr;

        if (!next || curr.add({ days: 1 }).compare(next) === 0) {
          currentCount++;
        } else {
          update();
          currentCount = 0;
          currentStart = undefined;
        }

        if (!mostRecent || curr.compare(mostRecent) > 0) {
          mostRecent = curr;
        }
      }

      update();
      return {
        longestStreak: maxCount,
        longestStreakDate: maxStart,
        daysSinceLastPractice: mostRecent ? today(getLocalTimeZone()).compare(mostRecent) : 0,
        lastPracticeDate: mostRecent,
      };
    },
  );

  function slideSidebar(node: HTMLElement) {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return { duration: 0 };
    }

    const axis = getComputedStyle(node).getPropertyValue("--sidebar-slide-axis").trim();
    return slide(node, { axis: axis === "x" ? "x" : "y" });
  }
</script>

{#snippet stat(
  title: string,
  value: number,
  shortcut: MidiShortcut,
  content: string,
  date?: CalendarDate,
)}
  <Tooltip
    {content}
    openOnClick
    onclick={() => {
      if (date) selectedDate = date.copy();
    }}
  >
    {#snippet trigger(props)}
      <button
        {...props}
        {...midiControl(shortcut)}
        type="button"
        class="flex cursor-pointer flex-col items-center gap-2 rounded px-2"
      >
        <span class="text-sm font-bold whitespace-nowrap">{title}</span>
        <span class="flex items-center gap-2 text-sm">
          {value}
          <MidiHint {shortcut} showTooltip={false} />
        </span>
      </button>
    {/snippet}
  </Tooltip>
{/snippet}

{#if !collapsed}
  <aside
    transition:slideSidebar
    class="bg-surface-900 border-r-surface-800 flex h-full flex-col justify-between border-r-1 p-2"
  >
    <div class="flex flex-col items-center justify-center gap-2">
      <Calendar bind:selectedDate />
      {@render stat(
        "Total Days Practised",
        totalDays,
        midiShortcuts.stats.totalDays,
        "Each day counts once, even if you practise more than once.",
      )}
      {@render stat(
        "Longest Streak",
        longestStreak,
        midiShortcuts.stats.longestStreak,
        longestStreakDate?.toString() ?? "No practice recorded yet.",
        longestStreakDate,
      )}
      {@render stat(
        "Days Since Last Practice",
        daysSinceLastPractice,
        midiShortcuts.stats.lastPractice,
        lastPracticeDate?.toString() ?? "No practice recorded yet.",
        lastPracticeDate,
      )}
    </div>

    <div class="text-surface-700-300 text-center text-xs whitespace-nowrap">
      all data stored locally in your browser
    </div>
  </aside>
{/if}
