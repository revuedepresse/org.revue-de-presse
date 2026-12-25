<script setup lang="ts">
import WeekReviewPage from '@design-system/components/WeekReviewPage.vue';
import { publisherListFromQuery } from '~/utils/publisher-lists';
import { yearReviewFromParam } from '~/utils/year-reviews';
import type { WeekReview } from '~/utils/week-review-artifact';
import { weekReviewViewModel } from '~/utils/week-review-view-model';

const route = useRoute();

const variant = computed(() => {
  const year = yearReviewFromParam(route.params.year);
  if (year === undefined) return undefined;
  return { year, list: publisherListFromQuery(route.query.liste) };
});

const { data: review } = await useAsyncData<WeekReview | null>(
  'week-review',
  () => {
    if (!variant.value) return Promise.resolve(null);
    return $fetch<WeekReview>('/api/revue-de-l-annee/semaines', {
      query: { liste: variant.value.list },
    }).catch(() => null);
  },
  { watch: [variant] },
);

const model = computed(() => {
  const picked = variant.value;
  const data = review.value;
  if (!picked || !data) return undefined;
  return weekReviewViewModel(data, picked);
});
</script>

<template>
  <WeekReviewPage
    v-if="!!model"
    :figureId="model.figureId"
    :heading="model.heading"
    :note="model.note"
    :years="model.years"
    :scrubberLabel="model.scrubberLabel"
    :selected="model.selected"
    :weeks="model.weeks"
    :seasons="model.seasons"
    :butterfly="model.butterfly"
    :sections="model.sections"
    :panels="model.panels"
  />
  <p v-else class="week-review-missing">
    La revue de l’année n’est pas disponible pour cette liste.
  </p>
</template>

<style scoped>
.week-review-missing {
  min-block-size: 100dvh;
  margin: 0;
  padding: 3rem;
  background: #10201f;
  color: #9aa8a5;
  font-family: system-ui, sans-serif;
}
</style>
