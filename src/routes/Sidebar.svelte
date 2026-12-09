<script lang="ts">
  import { slide } from "svelte/transition";
  import { CalendarDate, getLocalTimeZone, parseDate, today } from "@internationalized/date";

  import Calendar from "#lib/components/Calendar.svelte";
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

  // TODO: when parent grid breakpoint is hit the X axis transition doesn't make sense
  const axis = "x";
</script>

{#snippet statInfo(title: string, info: string)}
  <span class="text-sm font-bold whitespace-nowrap">{title}</span>
  <span class="text-sm">{info}</span>
{/snippet}

{#snippet titleAndInfo(title: string, info: string, date?: CalendarDate)}
  {#if date}
    <button
      type="button"
      class="flex flex-col items-center gap-2 rounded px-2"
      title={date.toString()}
      onclick={() => (selectedDate = date.copy())}
    >
      {@render statInfo(title, info)}
    </button>
  {:else}
    <div class="flex flex-col items-center gap-2">
      {@render statInfo(title, info)}
    </div>
  {/if}
{/snippet}

{#if !collapsed}
  <aside
    transition:slide={{ axis }}
    class="bg-surface-900 border-r-surface-800 flex h-full flex-col justify-between border-r-1 p-2"
  >
    <div class="flex flex-col items-center justify-center gap-2">
      <Calendar bind:selectedDate />
      {@render titleAndInfo("Total Days Practised", totalDays.toString())}
      {@render titleAndInfo("Longest Streak", `${longestStreak}`, longestStreakDate)}
      {@render titleAndInfo(
        "Days Since Last Practice",
        `${daysSinceLastPractice}`,
        lastPracticeDate,
      )}
    </div>

    <div class="text-surface-700-300 text-center text-xs whitespace-nowrap">
      all data stored locally in your browser
    </div>
  </aside>
{/if}
