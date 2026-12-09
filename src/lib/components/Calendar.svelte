<script lang="ts">
  import { Calendar } from "bits-ui";
  import { CalendarDate, getLocalTimeZone, isSameMonth, today } from "@internationalized/date";

  import { user } from "#lib/svelte/stores.svelte.ts";
  import { onMount } from "svelte";
  import { TrophyIcon, MedalIcon } from "@lucide/svelte";
  import MidiHint from "./MidiHint.svelte";
  import Tooltip from "./Tooltip.svelte";
  import { midiControl, midiShortcuts } from "#lib/midi-navigation.ts";

  const tz = getLocalTimeZone();
  const shortcuts = midiShortcuts.calendar;

  let {
    selectedDate = $bindable(today(tz)),
  }: {
    selectedDate?: CalendarDate;
  } = $props();

  let { daysPracticed, dailyScores } = $derived(user.current);
  let practiceSet = $derived(new Set(daysPracticed));
  let currentDate = $state(today(tz));

  let timer = (function dayTimer() {
    const nowMs = Date.now();
    const tomorrow = today(tz).add({ days: 1 });
    const tomorrowMs = tomorrow.toDate(tz).getTime();
    return setTimeout(
      () => {
        currentDate = today(tz);
        selectedDate = currentDate;
        timer = dayTimer();
      },
      tomorrowMs - nowMs + 1_000,
    );
  })();

  onMount(() => () => clearTimeout(timer));
</script>

<Calendar.Root
  class="card border-surface-200-800 bg-surface-50-950 inline-block border p-2 shadow-xl"
  weekdayFormat="short"
  fixedWeeks={true}
  readonly
  type="single"
  bind:value={selectedDate}
>
  {#snippet children({ months, weekdays })}
    {@const canReturnToToday =
      selectedDate.compare(currentDate) !== 0 || !isSameMonth(months[0].value, currentDate)}
    {@const todayShortcut = canReturnToToday ? shortcuts.today : undefined}
    <Calendar.Header class="flex items-center justify-between gap-1">
      <Calendar.PrevButton
        aria-label="Previous month"
        class="btn btn-sm preset-outlined-surface-200-800"
        {...midiControl(shortcuts.previousMonth)}
      >
        <span aria-hidden="true">&larr;</span>
        <MidiHint shortcut={shortcuts.previousMonth} />
      </Calendar.PrevButton>
      <Calendar.Heading>
        {#snippet child({ props: headingProps, headingValue })}
          <div {...headingProps} aria-hidden={undefined}>
            <Tooltip
              content="Return to today"
              disabled={!canReturnToToday}
              onclick={() => (selectedDate = currentDate.copy())}
            >
              {#snippet trigger(props)}
                <button
                  {...props}
                  type="button"
                  class="flex items-center gap-1 rounded px-1 text-sm font-bold"
                  disabled={!canReturnToToday}
                  {...midiControl(todayShortcut)}
                >
                  {headingValue}
                  <MidiHint shortcut={todayShortcut} showTooltip={false} />
                </button>
              {/snippet}
            </Tooltip>
          </div>
        {/snippet}
      </Calendar.Heading>
      <Calendar.NextButton
        aria-label="Next month"
        class="btn btn-sm preset-outlined-surface-200-800"
        {...midiControl(shortcuts.nextMonth)}
      >
        <span aria-hidden="true">&rarr;</span>
        <MidiHint shortcut={shortcuts.nextMonth} />
      </Calendar.NextButton>
    </Calendar.Header>
    <div class="flex flex-col space-y-4 pt-4 sm:flex-row sm:space-y-0 sm:space-x-4">
      {#each months as month, i (i)}
        <Calendar.Grid class="w-full border-collapse space-y-1 select-none">
          <Calendar.GridHead>
            <Calendar.GridRow class="mb-1 flex w-full justify-between">
              {#each weekdays as day}
                <Calendar.HeadCell
                  class="text-surface-600-400 w-10 rounded-md text-xs font-normal!"
                >
                  <div>{day.slice(0, 2)}</div>
                </Calendar.HeadCell>
              {/each}
            </Calendar.GridRow>
          </Calendar.GridHead>
          <Calendar.GridBody>
            {#each month.weeks as weekDates}
              <Calendar.GridRow class="flex w-full">
                {#each weekDates as date}
                  {@const dateKey = date.toString()}
                  {@const hasPracticed = practiceSet.has(dateKey)}
                  {@const dailyScore = dailyScores[dateKey]}
                  <Calendar.Cell
                    {date}
                    month={month.value}
                    class="relative size-10 p-0! text-center text-sm"
                  >
                    {#snippet children()}
                      {#snippet day(props: Record<string, unknown> = {})}
                        <Calendar.Day
                          {...props}
                          class="data-selected:border-primary-300 data-today:border-surface-300 data-unavailable:text-surface-600-400 group relative inline-flex size-10 items-center justify-center rounded border border-transparent bg-transparent p-0 text-sm font-normal whitespace-nowrap data-disabled:pointer-events-none data-disabled:opacity-50 data-outside-month:pointer-events-none data-selected:font-bold data-unavailable:cursor-auto data-unavailable:border-none data-unavailable:line-through"
                        >
                          {#if hasPracticed}
                            <div
                              class="bg-success-900 absolute flex size-9 flex-col items-center justify-center rounded"
                            >
                              <div class="mt-1 flex flex-row items-center justify-center gap-1">
                                <TrophyIcon class="text-amber-300" size={10} />
                                <MedalIcon class="text-amber-500" size={10} />
                              </div>
                              {date.day}
                            </div>
                          {:else}
                            {date.day}
                          {/if}
                        </Calendar.Day>
                      {/snippet}
                      {#if hasPracticed}
                        <Tooltip
                          trigger={day}
                          content={dailyScore === undefined
                            ? "Practised on this day"
                            : `${dailyScore.toLocaleString()} points earned`}
                        />
                      {:else}
                        {@render day()}
                      {/if}
                    {/snippet}
                  </Calendar.Cell>
                {/each}
              </Calendar.GridRow>
            {/each}
          </Calendar.GridBody>
        </Calendar.Grid>
      {/each}
    </div>
  {/snippet}
</Calendar.Root>
