<script setup lang="ts">
import ThemeCards from '@design-system/components/ThemeCards.vue';
import { publisherListFromQuery } from '~/utils/publisher-lists';
import { listOfReviewAt } from '~/utils/year-review-read';
import { yearReviewFromParam } from '~/utils/year-reviews';
import type { YearThemes } from '~/utils/year-themes-artifact';
import { yearThemesViewModel } from '~/utils/year-themes-view-model';

const route = useRoute();

const variant = computed(() => {
  const year = yearReviewFromParam(route.params.year);
  if (year === undefined) return undefined;
  return { year, list: listOfReviewAt(route.path, route.query.liste) };
});

const { data: themes } = await useAsyncData<YearThemes | null>(
  'year-themes',
  () => {
    if (!variant.value) return Promise.resolve(null);
    return $fetch<YearThemes>('/api/revue-de-l-annee/themes', {
      query: { liste: variant.value.list },
    }).catch(() => null);
  },
  { watch: [variant] },
);

const model = computed(() => {
  const picked = variant.value;
  const data = themes.value;
  if (!picked || !data) return undefined;
  return yearThemesViewModel(data, picked);
});
</script>

<template>
  <ThemeCards
    v-if="!!model"
    :heading="model.heading"
    :note="model.note"
    :cards="model.cards"
  />
  <p v-else class="year-themes-missing">
    La revue de l’année n’est pas disponible pour cette liste.
  </p>
</template>

<style scoped>
.year-themes-missing {
  min-block-size: 100dvh;
  margin: 0;
  padding: 3rem;
  background: #10201f;
  color: #9aa8a5;
  font-family: system-ui, sans-serif;
}
</style>
