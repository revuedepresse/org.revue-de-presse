<script setup lang="ts">
import { twoPressesKey } from '~/utils/kept-review';
import type { Grain } from '~/utils/review-path';
import TwoPresses from '@design-system/components/TwoPresses.vue';
import type { TwoPressesArtifact } from '~/utils/two-presses-artifact';
import { twoPressesViewModel } from '~/utils/two-presses-view-model';
import { READINGS, readingFromQuery, type Reading } from '~/utils/year-readings';
import { YEAR_REVIEW_YEARS, yearReviewFromParam } from '~/utils/year-reviews';

// Served with the figures of every period and the quotes of the one on
// screen: a year of quotes weighs hundreds of kilobytes and a reader is looking at one week.
const route = useRoute();

// The review of a year walks that year. The corpus reaches back into the one
// before, which the echo under each period still reads.
const only = computed<number | undefined>(() => yearReviewFromParam(route.params.year));

// Each edition reads its own presses, so the list is part of the key as well
// as the query: without it the US review would be served the French pair the
// first reader of the French review warmed.
const list = computed(() => listOfReviewAt(route.path, route.query.liste));

const { address, go, tidy } = useReviewAddress();
onMounted(tidy);

const { data: presses } = await useAsyncData<TwoPressesArtifact | null>(
  // One key per year: the opening slice differs, and a shared key would
  // hand the next year the payload of the one before it.
  () => twoPressesKey(list.value, only.value),
  () =>
    $fetch<TwoPressesArtifact>('/api/revue-de-l-annee/deux-presses', {
      query: {
        ouverture: 1,
        liste: list.value,
        ...(only.value ? { annee: only.value } : {}),
        // The period the address names is the one on screen, and an opening
        // carries the quotes of one.
        ...(address.value?.period ? { semaine: address.value.period.key } : {}),
      },
    }).catch(() => null),
  { watch: [only, list] },
);

useReviewReading(presses);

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

const illustrationsBase = useRuntimeConfig().public.illustrationsBaseUrl;

const model = computed(() =>
  presses.value
    ? twoPressesViewModel(presses.value, {
        ...(only.value ? { year: only.value } : {}),
        illustrationsBase,
      })
    : undefined,
);

const reading = computed<Reading>(() => address.value?.tab ?? READINGS[0]);

const drawing = useMapDrawing();
const read = (tab: string): void => go({ tab: readingFromQuery(tab), ...drawing.value });

// The year is chosen once for the whole review: it lives in the address, so
// the tab and the list a reader is on travel with it.
const years = YEAR_REVIEW_YEARS;

// The timeline names its groupings in English and the address in one word
// for both editions.
const chosenGrain = computed<Grain>(() => address.value?.period?.grain ?? address.value?.grain ?? 'semaine');
const grain = computed(() => (chosenGrain.value === 'mois' ? 'month' : 'week'));

const readGrain = (next: string, landed: string | undefined): void => {
  const grain: Grain = next === 'month' ? 'mois' : 'semaine';
  if (grain === chosenGrain.value) return;
  go({ grain, period: landed === undefined ? undefined : { grain, key: landed } });
};

// The period a reader is on lives in the address, so a week can be sent to
// somebody and Back walks the weeks. An address naming none is the first of
// the year. A dragged slider would otherwise leave one history entry per step
// it crossed: the first move of a gesture is pushed and the rest replace it,
// so Back leaves the gesture, not the week.
const period = computed(
  () =>
    address.value?.period?.key ??
    model.value?.views.find((view) => view.grain === grain.value)?.periods[0]?.key,
);

// Whichever way the reader left the period the page was served with. Another
// list is another opening.
watch(period, () => year());
watch(list, () => {
  asked.value = false;
});

let lastMove = 0;

const moved = (key: string): void => {
  if (key === period.value) return;

  const now = Date.now();
  const dragging = now - lastMove < 500;
  lastMove = now;

  go({ period: { grain: chosenGrain.value, key } }, { replace: dragging });
};

const readYear = (year: number): void => {
  if (year === only.value) return;
  // The page is served with the quotes of one period, the first of the year
  // it reads: another year is another opening slice, and another full record
  // to ask for when the reader walks off it.
  asked.value = false;
  // A week of the year being left names nothing in the year being opened.
  go({ year, grain: chosenGrain.value, period: undefined });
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
