<template>
  <article class="rdp-week-review">
    <header class="rdp-week-review__header">
      <h1 class="rdp-week-review__title">{{ heading }}</h1>
      <p class="rdp-week-review__note">{{ note }}</p>
    </header>

    <figure class="rdp-butterfly">
      <figcaption class="rdp-butterfly__caption">{{ butterfly.caption }}</figcaption>
      <table class="rdp-butterfly__table">
        <thead>
          <tr>
            <th scope="col" class="rdp-butterfly__head rdp-butterfly__head--left">
              {{ butterfly.leftYear }}
            </th>
            <th scope="col" class="rdp-butterfly__head">Thème</th>
            <th scope="col" class="rdp-butterfly__head rdp-butterfly__head--right">
              {{ butterfly.rightYear }}
            </th>
            <th scope="col" class="rdp-butterfly__head">Écart</th>
          </tr>
        </thead>
        <tbody>
          <tr :key="row.label" v-for="row in butterfly.rows">
            <td class="rdp-butterfly__cell rdp-butterfly__cell--left">
              <span class="rdp-butterfly__value">{{ row.left.count }}</span>
              <span
                class="rdp-butterfly__bar rdp-butterfly__bar--left"
                :style="`--bar: ${row.left.width}`"
                aria-hidden="true"
              ></span>
            </td>
            <th scope="row" class="rdp-butterfly__label">{{ row.label }}</th>
            <td class="rdp-butterfly__cell rdp-butterfly__cell--right">
              <span
                class="rdp-butterfly__bar rdp-butterfly__bar--right"
                :style="`--bar: ${row.right.width}`"
                aria-hidden="true"
              ></span>
              <span class="rdp-butterfly__value">{{ row.right.count }}</span>
            </td>
            <td class="rdp-butterfly__lean">{{ row.lean }}</td>
          </tr>
        </tbody>
      </table>
    </figure>

    <nav class="rdp-week-review__nav" :aria-label="scrubberLabel">
      <div class="rdp-week-review__nav-season" :key="season.label" v-for="season in seasons">
        <span class="rdp-week-review__nav-season-label" aria-hidden="true">{{
          season.label
        }}</span>
        <span class="rdp-week-review__nav-season-name">{{ seasonName(season.label) }}</span>
        <ul class="rdp-week-review__nav-weeks">
          <li :key="tick.week" v-for="tick in season.weeks">
            <a
              class="rdp-week-review__nav-week"
              :href="`#semaine-${tick.week}`"
              :data-state="tick.state"
              :title="tick.title"
              >{{ tick.week }}</a
            >
          </li>
        </ul>
      </div>
    </nav>

    <p class="rdp-week-review__live" role="status">{{ liveMessage }}</p>

    <section
      class="rdp-week-review__panel"
      :key="panel.week"
      v-for="panel in sections"
      :id="panel.anchor"
    >
      <h2 class="rdp-week-review__panel-title">{{ panel.label }}</h2>
      <p class="rdp-week-review__summary">{{ panel.summary }}</p>

      <div class="rdp-week-review__columns">
        <section
          class="rdp-week-review__column"
          :key="column.year"
          v-for="column in panel.columns"
        >
          <h3 class="rdp-week-review__column-title">{{ column.heading }}</h3>
          <p class="rdp-week-review__absent" v-if="!!column.absent">{{ column.absent }}</p>
          <template v-else>
            <p class="rdp-week-review__tally" v-if="!!column.tally">{{ column.tally }}</p>
            <p class="rdp-week-review__column-sub" v-if="!!column.subheading">
              {{ column.subheading }}
            </p>
            <h4 class="rdp-week-review__topics-title" v-if="column.topics.length > 0">
              Thèmes dominants
            </h4>
            <ul class="rdp-week-review__topics" v-if="column.topics.length > 0">
              <li :key="topic.label" v-for="topic in column.topics">
                <button
                  type="button"
                  class="rdp-week-review__topic"
                  :data-topic-held="String(topic.held)"
                  :data-picked="String(isPicked(panel.week, topic.label))"
                  :aria-pressed="isPicked(panel.week, topic.label)"
                  :style="`--topic-width: ${topic.width}`"
                  @click="pick(panel.week, topic.label)"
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
                :data-covered="coveredBy(panel.week, column, row.handle) ? 'true' : undefined"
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
            <figure class="rdp-week-review__headline" v-if="!!column.headline">
              <blockquote class="rdp-week-review__quote">{{ column.headline.quote }}</blockquote>
              <figcaption class="rdp-week-review__source">
                <a :href="column.headline.href">{{ column.headline.source }}</a>
              </figcaption>
            </figure>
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
import { computed, ref } from 'vue';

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
  tally: string;
  headline?: WeekHeadlineView;
  absent?: string;
};

type WeekHeadlineView = { quote: string; source: string; href: string };

type WeekSeason = { label: string; weeks: WeekTick[] };

type ButterflySide = { count: string; width: number };

type ButterflyRow = {
  label: string;
  left: ButterflySide;
  right: ButterflySide;
  total: number;
  lean: string;
};

type WeekButterfly = {
  leftYear: string;
  rightYear: string;
  rows: ButterflyRow[];
  caption: string;
};

type WeekPanel = {
  week: number;
  label: string;
  anchor: string;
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
  seasons: WeekSeason[];
  butterfly: WeekButterfly;
  sections: WeekPanel[];
  panels: WeekPanel[];
};

const props = defineProps<WeekReviewPageProps>();

// Every week is on the page at once, so a pick belongs to the week it was made
// in: one topic name marked across all 53 sections would be noise.
const picked = ref<{ week: number; label: string } | undefined>(undefined);

// The emoji carries the season at a glance; the name carries it to a reader
// who gets no glance.
const SEASON_NAMES: Record<string, string> = {
  '❄️': 'Hiver',
  '🌸': 'Printemps',
  '☀️': 'Été',
  '🍂': 'Automne',
};

const seasonName = (label: string): string => SEASON_NAMES[label] ?? label;

// A topic picked in one week says nothing about the next, and a mark left
// behind on media that did not cover it would be a lie.
const pick = (week: number, label: string): void => {
  const current = picked.value;
  picked.value =
    current?.week === week && current.label === label ? undefined : { week, label };
};

const isPicked = (week: number, label: string): boolean =>
  picked.value?.week === week && picked.value.label === label;

const liveMessage = computed(() => {
  const current = picked.value;
  if (current === undefined) {
    return 'Choisissez un thème pour voir quels médias l’ont couvert.';
  }
  return `Thème retenu : ${current.label}, semaine ${current.week}. Les médias qui l’ont couvert sont signalés.`;
});

const coveredBy = (week: number, column: WeekColumn, handle: string): boolean => {
  const current = picked.value;
  if (current === undefined || current.week !== week) return false;
  const topic = column.topics.find((candidate) => candidate.label === current.label);
  return topic?.handles.includes(handle) ?? false;
};

// Every week's panel is already here, so moving the scrubber is a lookup and
// never a request.

</script>
