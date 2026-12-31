<script setup lang="ts">
import { twoPressesKey } from '~/utils/kept-review';
import { sameAddressWith } from '~/utils/review-address';
import { yearReviewHtmlPathFor } from '~/utils/addresses';
import TwoPresses from '@design-system/components/TwoPresses.vue';
import type { TwoPressesArtifact } from '~/utils/two-presses-artifact';
import { twoPressesViewModel } from '~/utils/two-presses-view-model';
import { readingFromQuery } from '~/utils/year-readings';
import { periodFromQuery } from '~/utils/timeline-address';
import { YEAR_REVIEW_YEARS, yearReviewFromParam } from '~/utils/year-reviews';

// Served with the figures of every period and the quotes of the one on
// screen: a year of quotes is 440 KB and a reader is looking at one week.
const route = useRoute();

// The review of a year walks that year. The corpus reaches back into the one
// before, which the echo under each period still reads.
const only = computed<number | undefined>(() => yearReviewFromParam(route.params.year));

// Each edition reads its own presses, so the list is part of the key as well
// as the query: without it the US review would be served the French pair the
// first reader of the French review warmed.
const list = computed(() => listOfReviewAt(route.path, route.query.liste));

const { data: presses } = await useAsyncData<TwoPressesArtifact | null>(
  // One key per year: the opening slice differs, and a shared key would
  // hand the next year the payload of the one before it.
  () => twoPressesKey(list.value, only.value),
  () =>
    $fetch<TwoPressesArtifact>('/api/revue-de-l-annee/deux-presses', {
      query: { ouverture: 1, liste: list.value, ...(only.value ? { annee: only.value } : {}) },
    }).catch(() => null),
  { watch: [only, list] },
);

const WHOLE_YEAR = '/api/revue-de-l-annee/deux-presses';

const asked = ref(false);

// Read when the reader moves off the period the page was served with. By then
// the worker has usually kept it already, so it is a read from the cache.
const year = (): void => {
  if (asked.value) return;
  asked.value = true;
  $fetch<TwoPressesArtifact>(WHOLE_YEAR, { query: { liste: list.value } })
    .then((whole) => {
      presses.value = whole;
    })
    .catch(() => {
      asked.value = false;
    });
};

const model = computed(() =>
  presses.value
    ? twoPressesViewModel(presses.value, only.value ? { year: only.value } : {})
    : undefined,
);

const router = useRouter();

const reading = computed(() => readingFromQuery(route.query.onglet));

const read = (onglet: string): void => {
  if (onglet === reading.value) return;
  router.push({ query: { ...route.query, onglet } });
};

// The year is chosen once for the whole review: it lives in the address, so
// the tab and the list a reader is on travel with it.
const years = YEAR_REVIEW_YEARS;

const grain = computed(() => {
  const asked = route.query.par;
  return typeof asked === 'string' ? asked : undefined;
});

const readGrain = (next: string, landed: string | undefined): void => {
  if (next === grain.value) return;
  router.replace(sameAddressWith(route.path, route.query, { par: next, semaine: landed }));
};

// The period a reader is on lives in the address, so a week can be sent to
// somebody and Back walks the weeks. A dragged slider would otherwise leave
// one history entry per step it crossed: the first move of a gesture is
// pushed and the rest replace it, so Back leaves the gesture, not the week.
const period = computed(() => periodFromQuery(route.query.semaine));

let lastMove = 0;

const moved = (key: string): void => {
  year();
  if (key === period.value) return;

  const now = Date.now();
  const dragging = now - lastMove < 500;
  lastMove = now;

  const to = sameAddressWith(route.path, route.query, { semaine: key });
  if (dragging) router.replace(to);
  else router.push(to);
};

const readYear = (year: number): void => {
  if (year === only.value) return;
  // The page is served with the quotes of one period, the first of the year
  // it reads: another year is another opening slice, and another full record
  // to ask for when the reader walks off it.
  asked.value = false;
  // The year is chosen inside a review, so the address keeps the edition the
  // reader is in: written out in French it sent them to the other one.
  // A week of the year being left names nothing in the year being opened.
  const { semaine: _left, ...carried } = route.query;
  router.push({
    path: yearReviewHtmlPathFor({ year, list: list.value }),
    query: carried,
  });
};
</script>

<template>
  <TwoPresses
    v-if="!!model"
    :heading="model.heading"
    :note="model.note"
    :views="model.views"
    :reading="reading"
    :years="years"
    :year="only"
    :grain="grain"
    :period="period"
    @read="read"
    @year="readYear"
    @grain="readGrain"
    @moved="moved"
  >
    <template #map>
      <slot name="map" />
    </template>
    <template #topics>
      <slot name="topics" />
    </template>
  </TwoPresses>
  <p v-else class="two-presses-missing">La revue n’est pas disponible.</p>
</template>

<style scoped>
.two-presses-missing {
  min-block-size: 100dvh;
  margin: 0;
  padding: 3rem;
  background: #10201f;
  color: #9aa8a5;
  font-family: system-ui, sans-serif;
}
</style>
