<script setup lang="ts">
// The year review is a page of its own, not a panel inside the app. It carries
// no calendar, no sidebar and none of the site navigation: the week scrubber
// is its navigation. Only the head text is shared with the default layout,
// because the six addresses the sitemap advertises each state their own year
// and list.
import {
  canonicalForYearReview,
  yearReviewMarkdownUrlFor,
  type YearReviewVariant,
} from '~/utils/addresses';
import { yearReviewTitleFor } from '~/utils/page-meta-text';
import { reviewAddressDescription, reviewAddressTitle } from '~/utils/review-address-meta';
import { canonicalForReviewAddress, heldBy, statedAddress, urlForReviewAddress } from '~/utils/review-addresses';
import { yearReviewFromParam } from '~/utils/year-reviews';
import { otherEditionReview } from '~/utils/year-review-editions';
import { editionHome, localeForList, pathForPage } from '@revue-de-presse/addresses';
import ReviewFrame from '@design-system/components/ReviewFrame.vue';

const route = useRoute();
const held = useReviewHeld();
const { address } = useReviewAddress();

const variant = computed<YearReviewVariant | undefined>(() => {
  if (address.value === undefined) return undefined;
  const { list } = address.value;
  return { year: yearReviewFromParam(route.params.year) ?? address.value.year, list };
});

// Everything the frame says is said in the edition the reader is in, and the
// list it reads is what names that edition.
const locale = computed(() => localeForList(variant.value?.list ?? 'presse-francaise'));
const otherEdition = computed(() =>
  address.value ? otherEditionReview(address.value) : undefined,
);

const shareUrl = computed(() =>
  variant.value ? canonicalForYearReview(variant.value) : undefined,
);

const shareText = computed(() => (variant.value ? yearReviewTitleFor(variant.value) : undefined));

useHead(() => {
  const review = variant.value;
  if (!review || !address.value) return {};
  // The title and the share name the view the reader is on; the canonical
  // names the document a crawler should keep.
  const stated = statedAddress(address.value, heldBy(held.value));
  const canonical = canonicalForReviewAddress(stated);
  const title = reviewAddressTitle(stated);
  const description = reviewAddressDescription(stated);
  return {
    title,
    meta: [
      { name: 'description', content: description },
      { property: 'og:title', content: title },
      { property: 'og:description', content: description },
      { property: 'og:url', content: urlForReviewAddress(stated) },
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
