<script setup lang="ts">
import { isYearReviewAvailable } from '~/utils/year-reviews';
import { listsForLocale } from '@revue-de-presse/addresses';

definePageMeta({ view: 'year-review', layout: 'review' });

// The US edition reads one list, so its review names none: the year alone is
// the address, and a year that list has no review of is not one.
const route = useRoute();
const year = Number(route.params.year);
const list = listsForLocale('en-US')[0]?.id;

if (!Number.isInteger(year) || list === undefined || !isYearReviewAvailable(year, list)) {
  throw createError({
    statusCode: 404,
    statusMessage: 'There is no year in review for that year',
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
