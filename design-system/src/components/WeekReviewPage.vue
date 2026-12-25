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
          <table class="rdp-week-review__table" v-else>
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
              <tr :key="row.handle" v-for="row in column.rows" :data-held="String(row.held)">
                <td class="rdp-week-review__rank">{{ row.rank }}</td>
                <th scope="row" class="rdp-week-review__handle">
                  {{ row.handle }}
                  <span class="rdp-week-review__kept" v-if="row.held">
                    (présent les deux années)
                  </span>
                </th>
                <td>{{ row.value }}</td>
              </tr>
            </tbody>
          </table>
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

type WeekRow = { handle: string; rank: string; value: string; held: boolean };

type WeekColumn = {
  year: number;
  heading: string;
  subheading: string;
  rows: WeekRow[];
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

// Every week's panel is already here, so moving the scrubber is a lookup and
// never a request.
const panel = computed(() => props.panels.find((candidate) => candidate.week === shown.value));
</script>
