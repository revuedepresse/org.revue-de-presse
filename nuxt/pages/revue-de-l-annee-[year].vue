<script setup lang="ts">
import { yearReviewFromParam } from '~/utils/year-reviews';

definePageMeta({ view: 'year-review', layout: 'review' });

// A year nobody collected is not an address with nothing in it: it is not an
// address. yearReviewFromParam already narrows a parameter to a year the
// review carries; this is the page acting on its answer.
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
