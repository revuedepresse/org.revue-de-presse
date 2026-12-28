<script setup lang="ts">
import Tabs from './Tabs.vue';
import MetricsBar from './MetricsBar.vue';
import BlueskyPostCard, { type BlueskyPost } from './BlueskyPostCard.vue';
import ChoiceBar from './ChoiceBar.vue';
import { t } from '../utils/i18n';
import { computed, ref, watch } from 'vue';

type Article = {
  handle: string;
  quote: string;
  href: string;
  day: string;
  avatar?: string;
  reposts: number;
  likes: number;
  card: BlueskyPost;
};
type Side = { label: string; tally: string; width: number; articles: Article[] };
type Period = {
  index: number;
  label: string;
  height: number;
  leader?: 0 | 1;
  title: string;
  sides: [Side, Side];
  verdict: string;
};

type View = { grain: string; label: string; periods: Period[] };

const props = defineProps<{
  heading: string;
  note: string;
  views: View[];
  // The reading the page wants open. Given one, the page owns it and keeps
  // it in the address; left out, the tabs keep it to themselves.
  reading?: string;
  // The years the review was collected for, and the one on screen: the
  // choice holds over every tab, since the whole review reads one year.
  years?: number[];
  year?: number;
  // How the periods are grouped. Given one, the page owns it and keeps it in
  // the address, so it survives a change of year; left out, the component
  // keeps it to itself.
  grain?: string;
}>();

const emit = defineEmits<{ read: [string]; moved: []; year: [number]; grain: [string] }>();

// The room the drawing is given. Only the map can use the whole screen — a
// column of text read across a desktop is a worse read, not a better one —
// so leaving the map hands the room back.
const spread = ref(false);

watch(
  () => props.reading,
  (now) => {
    if (now !== 'carte') spread.value = false;
  },
);

const switchable = computed(() => (props.years ?? []).length > 1);

const yearChoices = computed(() =>
  (props.years ?? []).map((year) => ({ key: String(year), label: String(year) })),
);

const chooseYear = (id: string): void => {
  const year = Number(id);
  if (Number.isNaN(year) || year === props.year) return;
  emit('year', year);
};

const known = (which: string | undefined): string | undefined =>
  props.views.some((view) => view.grain === which) ? which : undefined;

const grain = ref(known(props.grain) ?? props.views[0]?.grain ?? 'week');

watch(
  () => props.grain,
  (asked) => {
    const next = known(asked);
    if (next !== undefined && next !== grain.value) grain.value = next;
  },
);
const view = computed(() => props.views.find((v) => v.grain === grain.value) ?? props.views[0]);
const periods = computed(() => view.value?.periods ?? []);

const at = ref(0);
const current = computed(() => periods.value[at.value]);

const go = (to: number): void => {
  const next = Math.min(Math.max(to, 0), periods.value.length - 1);
  if (next === at.value) return;
  at.value = next;
  emit('moved');
};

// Changing grain keeps the reader near the same date rather than sending them
// back to the start of the collection.
const chooseGrain = (next: string): void => {
  const was = current.value?.label;
  grain.value = next;
  const moved = periods.value.findIndex((period) => period.label === was);
  at.value = moved >= 0 ? moved : Math.min(at.value, periods.value.length - 1);
  emit('grain', next);
};

const onKey = (event: KeyboardEvent): void => {
  if (event.key === 'ArrowRight') go(at.value + 1);
  if (event.key === 'ArrowLeft') go(at.value - 1);
};
</script>

<template>
  <main
    id="contenu-principal"
    class="rdp-presses"
    :class="spread ? 'rdp-presses--spread' : ''"
    data-test="weeks"
    tabindex="-1"
    @keydown="onKey"
  >
    <header class="rdp-presses__head">
      <h1 class="rdp-presses__title">{{ heading }}</h1>
      <p class="rdp-presses__note">{{ note }}</p>
      <ChoiceBar
        v-if="switchable"
        data-test="year-switch"
        class="rdp-presses__years"
        :legend="t('year-review.year')"
        :chosen="String(year ?? '')"
        :choices="yearChoices"
        @choose="chooseYear"
      />
    </header>

    <Tabs
      :label="t('year-review.readings')"
      :tabs="[
        { id: 'chronologie', label: t('year-review.timeline') },
        { id: 'carte', label: t('year-review.map') },
        { id: 'sujets', label: t('year-review.topics') },
      ]"
      id-prefix="revue"
      :chosen="reading"
      @choose="(id: string) => emit('read', id)"
    >
      <template #chronologie>
        <p class="rdp-presses__position">{{ at + 1 }} / {{ periods.length }}</p>
        <fieldset class="rdp-presses__grains">
          <legend class="rdp-presses__grains-legend">Regrouper par</legend>
          <label v-for="option in views" :key="option.grain" class="rdp-presses__grain">
            <input
              type="radio"
              name="rdp-presses-grain"
              :value="option.grain"
              :checked="option.grain === grain"
              @change="chooseGrain(option.grain)"
            />
            <span>{{ option.label }}</span>
          </label>
        </fieldset>
      <p class="rdp-presses__live" role="status">{{ current?.label }}</p>

      <div class="rdp-presses__strip">
        <ol class="rdp-presses__sparks" :style="{ '--weeks': periods.length }">
          <li v-for="(period, index) in periods" :key="period.title" class="rdp-presses__spark-slot">
            <button
              type="button"
              data-test="spark"
              tabindex="-1"
              class="rdp-presses__spark"
              :class="[
                period.leader === undefined ? '' : `rdp-presses__spark--${period.leader}`,
                index === at ? 'rdp-presses__spark--at' : '',
              ]"
              :style="{ '--spark-height': `${Math.max(period.height, 2)}%` }"
              :aria-current="index === at ? 'true' : undefined"
              :title="period.title"
              @click="go(index)"
            >
              <span class="rdp-presses__spark-name">{{ period.title }}</span>
            </button>
          </li>
        </ol>
        <input
          class="rdp-presses__slider"
          type="range"
          min="0"
          :max="periods.length - 1"
          :value="at"
          :aria-label="`${view?.label ?? ''} : ${current?.label ?? ''}`"
          @input="go(Number(($event.target as HTMLInputElement).value))"
        />
      </div>

      <section v-if="current" class="rdp-presses__week">
        <h2 class="rdp-presses__week-label">{{ current.label }}</h2>
        <p class="rdp-presses__verdict">{{ current.verdict }}</p>

        <div class="rdp-presses__columns">
          <article
            v-for="(side, index) in current.sides"
            :key="side.label"
            class="rdp-presses__side"
            :class="`rdp-presses__side--${index}`"
          >
            <h3 class="rdp-presses__side-label">{{ side.label }}</h3>
            <p class="rdp-presses__tally">{{ side.tally }}</p>
            <div class="rdp-presses__track">
              <div class="rdp-presses__bar" data-test="bar" :style="{ '--bar-width': `${side.width}%` }" />
            </div>
            <ol class="rdp-presses__articles">
              <li v-for="article in side.articles" :key="article.href + article.quote">
                <BlueskyPostCard :post="article.card" />
              </li>
            </ol>
          </article>
        </div>

      </section>

      <nav class="rdp-presses__nav" :aria-label="t('year-review.steps')">
        <button
          type="button"
          class="rdp-presses__step"
          data-test="previous"
          :disabled="at === 0"
          @click="go(at - 1)"
        >
          {{ view?.grain === 'month' ? 'Mois précédent' : 'Semaine précédente' }}
        </button>
        <button
          type="button"
          class="rdp-presses__step"
          data-test="next"
          :disabled="at === periods.length - 1"
          @click="go(at + 1)"
        >
          {{ view?.grain === 'month' ? 'Mois suivant' : 'Semaine suivante' }}
        </button>
      </nav>
      </template>

      <template #carte>
        <button
          v-if="reading === 'carte'"
          type="button"
          data-test="spread"
          class="rdp-presses__spread"
          :aria-pressed="spread ? 'true' : 'false'"
          @click="spread = !spread"
        >
          <svg
            class="rdp-presses__spread-mark"
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
            focusable="false"
          >
            <path
              v-if="spread"
              d="M10 4H8v4H4v2h6V4Zm4 0h2v4h4v2h-6V4Zm-4 16H8v-4H4v-2h6v6Zm4 0h2v-4h4v-2h-6v6Z"
            />
            <path v-else d="M4 4h6v2H6v4H4V4Zm10 0h6v6h-2V6h-4V4ZM4 14h2v4h4v2H4v-6Zm14 0h2v6h-6v-2h4v-4Z" />
          </svg>
          <span>{{ spread ? t('year-review.narrow') : t('year-review.spread') }}</span>
        </button>
        <slot name="map" />
      </template>

      <template #sujets>
        <slot name="topics" />
      </template>
    </Tabs>

    <section class="rdp-presses__about" data-test="about" aria-labelledby="revue-a-propos">
      <h2 id="revue-a-propos" class="rdp-presses__about-title">{{ t('year-review.about') }}</h2>
      <p>{{ t('year-review.about.source') }}</p>
      <p>{{ t('year-review.about.limit') }}</p>
      <p>{{ t('year-review.about.clusters') }}</p>
    </section>

    <slot name="after" />
  </main>
</template>
