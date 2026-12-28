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
import { yearReviewDescriptionFor, yearReviewTitleFor } from '~/utils/page-meta-text';
import { publisherListFromQuery } from '~/utils/publisher-lists';
import { listOfReviewAt } from '~/utils/year-review-read';
import { yearReviewFromParam } from '~/utils/year-reviews';
import { otherEditionReview } from '~/utils/year-review-editions';
import { readingFromQuery } from '~/utils/year-readings';
import { editionHome, localeForList, pathForPage } from '@revue-de-presse/addresses';
import ReviewFrame from '@design-system/components/ReviewFrame.vue';

const route = useRoute();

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
  const canonical = canonicalForYearReview(review);
  return {
    title: yearReviewTitleFor(review),
    meta: [
      { name: 'description', content: yearReviewDescriptionFor(review) },
      { property: 'og:title', content: yearReviewTitleFor(review) },
      { property: 'og:description', content: yearReviewDescriptionFor(review) },
      { property: 'og:url', content: canonical },
      { name: 'twitter:title', content: yearReviewTitleFor(review) },
      { name: 'twitter:description', content: yearReviewDescriptionFor(review) },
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
