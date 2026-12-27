<script setup lang="ts">
import { yearReviewFromParam } from '~/utils/year-reviews';

definePageMeta({ view: 'year-review', layout: 'review' });

// A year the review does not carry is not an address.
const route = useRoute();

if (yearReviewFromParam(route.params.year) === undefined) {
  throw createError({
    statusCode: 404,
    statusMessage: 'La revue de cette année n’a pas été rassemblée',
    fatal: true,
  });
}
</script>

<template>
  <TwoPressesShell>
    <template #map>
      <TopicMapShell part="plot" />
    </template>
    <template #topics>
      <TopicMapShell part="table" />
    </template>
  </TwoPressesShell>
</template>
