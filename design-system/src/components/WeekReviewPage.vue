<template>
  <article class="rdp-week-review">
    <header class="rdp-week-review__header">
      <h1 class="rdp-week-review__title">{{ heading }}</h1>
      <p class="rdp-week-review__note">{{ note }}</p>
    </header>

    <fieldset class="rdp-week-review__scrubber">
      <legend class="rdp-week-review__scrubber-legend">{{ scrubberLabel }}</legend>
      <div class="rdp-week-review__ticks">
        <label
          class="rdp-week-review__tick"
          :key="tick.week"
          v-for="tick in weeks"
          :data-state="tick.state"
          :data-current="String(tick.week === shown)"
          :title="tick.title"
        >
          <input
            type="radio"
            class="rdp-week-review__tick-input"
            :name="`${figureId}-week`"
            :value="tick.week"
            :checked="tick.week === shown"
            :disabled="tick.state === 'none'"
            @change="shown = tick.week"
          />
          <span class="rdp-week-review__tick-bar" aria-hidden="true"></span>
          <span class="rdp-week-review__tick-label">{{ tick.label }}</span>
        </label>
      </div>
    </fieldset>

    <section class="rdp-week-review__panel" v-if="!!panel">
      <h2 class="rdp-week-review__panel-title">{{ panel.label }}</h2>
      <p class="rdp-week-review__summary">{{ panel.summary }}</p>
      <p class="rdp-week-review__live" role="status">{{ liveMessage }}</p>

      <div class="rdp-week-review__columns">
        <section
          class="rdp-week-review__column"
          :key="column.year"
          v-for="column in panel.columns"
        >
          <h3 class="rdp-week-review__column-title">{{ column.heading }}</h3>
          <p class="rdp-week-review__column-sub" v-if="!!column.subheading">
            {{ column.subheading }}
          </p>
          <p class="rdp-week-review__absent" v-if="!!column.absent">{{ column.absent }}</p>
          <template v-else>
            <ul class="rdp-week-review__topics" v-if="column.topics.length > 0">
              <li :key="topic.label" v-for="topic in column.topics">
                <button
                  type="button"
                  class="rdp-week-review__topic"
                  :data-topic-held="String(topic.held)"
                  :data-picked="String(topic.label === picked)"
                  :aria-pressed="topic.label === picked"
                  :style="`--topic-width: ${topic.width}`"
                  @click="pick(topic.label)"
                >
                  <span class="rdp-week-review__topic-name">{{ topic.label }}</span>
                  <span class="rdp-week-review__topic-count">
                    {{ topic.count }}
                    <span class="rdp-week-review__topic-versus">{{ topic.comparison }}</span>
                  </span>
                  <span class="rdp-week-review__topic-bar" aria-hidden="true"></span>
                </button>
              </li>
            </ul>
            <table class="rdp-week-review__table">
            <caption class="rdp-week-review__table-caption">
              {{ panel.label }} — {{ column.heading }}
            </caption>
            <thead>
              <tr>
                <th scope="col">Rang</th>
                <th scope="col">{{ panel.rowHeading }}</th>
                <th scope="col">{{ panel.valueHeading }}</th>
              </tr>
            </thead>
            <tbody>
              <tr
                :key="row.handle"
                v-for="row in column.rows"
                :data-held="String(row.held)"
                :data-covered="coveredBy(column, row.handle) ? 'true' : undefined"
              >
                <td class="rdp-week-review__rank">{{ row.rank }}</td>
                <th scope="row" class="rdp-week-review__handle">
                  {{ row.handle }}
                  <span class="rdp-week-review__kept" v-if="row.held">
                    (présent les deux années)
                  </span>
                </th>
                <td>
                  {{ row.value }}
                  <span class="rdp-week-review__row-days" v-if="row.days.length > 0">
                    <a
                      class="rdp-week-review__day"
                      :key="day.day"
                      v-for="day in row.days"
                      :href="day.href"
                      >{{ day.label }}</a
                    >
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
          </template>
          <p class="rdp-week-review__week-days" v-if="column.days.length > 0">
            Lire la semaine&nbsp;:
            <a
              class="rdp-week-review__day"
              :key="day.day"
              v-for="day in column.days"
              :href="day.href"
              >{{ day.label }}</a
            >
          </p>
        </section>
      </div>
    </section>
  </article>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';

type WeekTick = {
  week: number;
  label: string;
  state: 'both' | 'one' | 'none';
  title: string;
};

type WeekDayLink = { day: string; label: string; href: string };

type WeekRow = {
  handle: string;
  rank: string;
  value: string;
  held: boolean;
  days: WeekDayLink[];
};

type WeekTopicBar = {
  label: string;
  count: string;
  width: number;
  handles: string[];
  held: boolean;
  otherCount: string;
  comparison: string;
};

type WeekColumn = {
  year: number;
  heading: string;
  subheading: string;
  rows: WeekRow[];
  topics: WeekTopicBar[];
  days: WeekDayLink[];
  absent?: string;
};

type WeekPanel = {
  week: number;
  label: string;
  columns: WeekColumn[];
  summary: string;
  rowHeading: string;
  valueHeading: string;
};

export type WeekReviewPageProps = {
  figureId: string;
  heading: string;
  note: string;
  years: string[];
  scrubberLabel: string;
  selected: number;
  weeks: WeekTick[];
  panels: WeekPanel[];
};

const props = defineProps<WeekReviewPageProps>();

const shown = ref(props.selected);
const picked = ref<string | undefined>(undefined);

// A topic picked in one week says nothing about the next, and a mark left
// behind on media that did not cover it would be a lie.
const pick = (label: string): void => {
  picked.value = picked.value === label ? undefined : label;
};

const liveMessage = computed(() =>
  picked.value === undefined
    ? 'Choisissez un sujet pour voir quels médias l’ont couvert.'
    : `Sujet retenu : ${picked.value}. Les médias qui l’ont couvert sont signalés.`,
);

const coveredBy = (column: WeekColumn, handle: string): boolean => {
  if (picked.value === undefined) return false;
  const topic = column.topics.find((candidate) => candidate.label === picked.value);
  return topic?.handles.includes(handle) ?? false;
};

// Every week's panel is already here, so moving the scrubber is a lookup and
// never a request.
const panel = computed(() => props.panels.find((candidate) => candidate.week === shown.value));

watch(shown, () => {
  picked.value = undefined;
});
</script>
