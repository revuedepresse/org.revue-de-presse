<script setup lang="ts">
import { parseReviewPath } from '~/utils/review-path';
import { reviewPageKey } from '~/utils/review-page';
import { yearReviewFromParam } from '~/utils/year-reviews';

// One page for the review and every view of it, so that moving between them
// neither rebuilds the page nor waits for another script.
definePageMeta({
  view: 'year-review',
  layout: 'review',
  key: (route) => reviewPageKey(route.path) ?? route.path,
  scrollToTop: (to, from) => reviewPageKey(to.path) !== reviewPageKey(from.path),
  // Anything the sitemap would not advertise is a 404, not a fallback.
  validate: (route) =>
    parseReviewPath(route.path) !== undefined &&
    useRequestEvent()?.context.rdpReviewMissing !== true,
});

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
