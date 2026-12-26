<script setup lang="ts">
import TwoPresses from '@design-system/components/TwoPresses.vue';
import type { TwoPressesArtifact } from '~/utils/two-presses-artifact';
import { twoPressesViewModel } from '~/utils/two-presses-view-model';
import { readingFromQuery } from '~/utils/year-readings';

const { data: presses } = await useAsyncData<TwoPressesArtifact | null>('two-presses', () =>
  $fetch<TwoPressesArtifact>('/api/revue-de-l-annee/deux-presses').catch(() => null),
);

const model = computed(() => (presses.value ? twoPressesViewModel(presses.value) : undefined));

const route = useRoute();
const router = useRouter();

const reading = computed(() => readingFromQuery(route.query.onglet));

const read = (onglet: string): void => {
  if (onglet === reading.value) return;
  router.push({ query: { ...route.query, onglet } });
};
</script>

<template>
  <TwoPresses
    v-if="!!model"
    :heading="model.heading"
    :note="model.note"
    :views="model.views"
    :reading="reading"
    @read="read"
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
