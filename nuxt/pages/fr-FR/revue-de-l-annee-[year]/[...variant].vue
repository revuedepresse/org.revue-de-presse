<script setup lang="ts">
import { parseYearReviewPath } from '~/utils/addresses';

definePageMeta({
  view: 'year-review',
  layout: 'review',
  // Anything the sitemap would not advertise is a 404, not a fallback.
  validate: (route) => parseYearReviewPath(route.path) !== undefined,
});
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
