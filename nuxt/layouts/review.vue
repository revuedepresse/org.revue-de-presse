<script setup lang="ts">
// The year review is a page of its own, not a panel inside the app. It carries
// no calendar, no sidebar and none of the site navigation: the week scrubber
// is its navigation. Only the head text is shared with the default layout,
// because the six addresses the sitemap advertises each state their own year
// and list.
import {
  canonicalForYearReview,
  parseYearReviewPath,
  yearReviewMarkdownUrlFor,
  type YearReviewVariant,
} from '~/utils/addresses';
import { yearReviewTitleFor } from '~/utils/page-meta-text';
import { reviewAddressDescription, reviewAddressTitle } from '~/utils/review-address-meta';
import { canonicalForReviewAddress, heldBy, reviewAddressFrom } from '~/utils/review-addresses';
import { publisherListFromQuery } from '~/utils/publisher-lists';
import { listOfReviewAt } from '~/utils/year-review-read';
import { yearReviewFromParam } from '~/utils/year-reviews';
import { otherEditionReview } from '~/utils/year-review-editions';
import { readingFromQuery } from '~/utils/year-readings';
import { editionHome, localeForList, pathForPage } from '@revue-de-presse/addresses';
import ReviewFrame from '@design-system/components/ReviewFrame.vue';

const route = useRoute();
const held = useReviewHeld();

const variant = computed<YearReviewVariant | undefined>(() => {
  const year = yearReviewFromParam(route.params.year) ?? parseYearReviewPath(route.path)?.year;
  if (year === undefined) return undefined;
  return { year, list: listOfReviewAt(route.path, route.query.liste) };
});

// Everything the frame says is said in the edition the reader is in, and the
// list it reads is what names that edition.
const locale = computed(() => localeForList(variant.value?.list ?? 'presse-francaise'));
const otherEdition = computed(() =>
  variant.value
    ? otherEditionReview(
        variant.value.year,
        variant.value.list,
        readingFromQuery(route.query.onglet),
      )
    : undefined,
);

const shareUrl = computed(() =>
  variant.value ? canonicalForYearReview(variant.value) : undefined,
);

const shareText = computed(() => (variant.value ? yearReviewTitleFor(variant.value) : undefined));

useHead(() => {
  const review = variant.value;
  if (!review) return {};
  // The view the reader is on, not the review it belongs to: each advertised
  // address answers for itself, and the bare one answers as it always did.
  const address = reviewAddressFrom(review, route.query, heldBy(held.value));
  const canonical = canonicalForReviewAddress(address);
  const title = reviewAddressTitle(address);
  const description = reviewAddressDescription(address);
  return {
    title,
    meta: [
      { name: 'description', content: description },
      { property: 'og:title', content: title },
      { property: 'og:description', content: description },
      { property: 'og:url', content: canonical },
      { name: 'twitter:title', content: title },
      { name: 'twitter:description', content: description },
    ],
    link: [
      { rel: 'canonical', href: canonical },
      {
        rel: 'alternate',
        type: 'text/markdown',
        href: yearReviewMarkdownUrlFor(review),
        title: 'Revue de presse — source Markdown',
      },
    ],
  };
});
</script>

<template>
  <ReviewFrame
    :locale="locale"
    :share-url="shareUrl"
    :share-text="shareText"
    :share-year="variant?.year"
    :other-edition="otherEdition"
    :home-href="editionHome(locale)"
    :accessibility-href="pathForPage('accessibility', locale)"
  >
    <slot />
  </ReviewFrame>
</template>

<style>
@import '@year-review-css';
</style>
