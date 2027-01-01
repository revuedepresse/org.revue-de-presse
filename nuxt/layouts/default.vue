<script setup lang="ts">
import type { ViewKey } from '~/types/page-meta';
import {
  SITE_ORIGIN,
  canonicalForHome,
  canonicalForHtml,
  markdownUrlFor,
  parseDatedPath,
  parseSourcesPath,
  type DayVariant,
  LIVE_PATH,
  livePath,
  liveUrlFor,
  parseLivePath,
} from '~/utils/addresses';
import { dateFromYmd, yesterdayYmd } from '~/utils/dates';
import { publishedFeedSourcesFor } from '~/utils/feeds';
import { archivePath, listForEdition, localeForList, parseArchivePath, splitEdition } from '@revue-de-presse/addresses';
import { editionHomePath, isEditionHome } from '~/utils/edition-home';
import { languageAlternatesFor } from '~/utils/language-alternates';
import { t } from '@design-system/utils/i18n';
import { PUBLISHER_LISTS, publisherListFromQuery } from '~/utils/publisher-lists';
import {
  archiveDescriptionFor,
  archiveTitleFor,
  descriptionFor,
  markdownAlternateTitle,
  staticPageMeta,
  titleFor,
  yearReviewDescriptionFor,
  yearReviewTitleFor,
} from '~/utils/page-meta-text';
import { yearReviewFromParam } from '~/utils/year-reviews';
import {
  canonicalForYearReview,
  yearReviewMarkdownUrlFor,
  type YearReviewVariant,
} from '~/utils/addresses';
import { selectedRankingChoice } from '~/utils/rankings';

// One AppShell for every page. Pages only declare which view they show
// (definePageMeta({ view })), so navigating between them swaps the main
// panel instead of unmounting and rebuilding the header, calendar and sidebar.
const route = useCurrentRoute();
const editionLocale = computed(() => splitEdition(route.path ?? '/').locale);
const editionHome = computed(() => editionHomePath(editionLocale.value));
const config = useRuntimeConfig();

const view = computed<ViewKey>(() => route.meta.view ?? 'main');
const emptyMessageKey = computed(() => route.meta.emptyMessageKey);
// Which day `/` means. Resolved once on the server and carried in the payload,
// never recomputed in the browser.
//
// `new Date()` here would run twice — once rendering, once hydrating — and the
// server's timezone is not the visitor's. For part of every day the two land on
// different dates, and then SSR marks one cell selected while the hydrated
// client believes another: Vue keeps the server's class, and the next
// navigation clears only the cell the client thought was selected, leaving two
// days highlighted at once. It is also the day the site published, which is a
// property of the site rather than of where the reader happens to be, so the
// server's answer is the right one — and the one the sitemap, the feeds and
// llms.txt already use.
const homeDay = useState('home-day', () => yesterdayYmd());

// A page kept at the edge may have been rendered some days ago. Its own day is
// still right; the calendar's today is not. Once the page is ready, since the
// first render has to match and a reading asked for before then is answered
// from the page itself; never on a page that shows that day.
onNuxtReady(() => {
  const latest = yesterdayYmd('UTC');
  if (latest > homeDay.value && !isEditionHome(route.path) && !isLive.value) homeDay.value = latest;
});

// The site's current day, derived from the same pinned value as the day `/`
// shows, so the two can never drift apart across a midnight.
const siteToday = computed(() => {
  const date = dateFromYmd(homeDay.value);
  if (!date) return undefined;
  date.setDate(date.getDate() + 1);
  return date;
});

// The day in progress, as opposed to the settled day `/` shows.
const isLive = computed(() => parseLivePath(route.path) !== undefined);

const liveHref = computed(() =>
  livePath(sourcesList.value ?? listForEdition(editionLocale.value, route.query.liste)),
);

const liveListLabel = computed(() => {
  const id = parseLivePath(route.path)?.list ?? publisherListFromQuery(route.query.liste);

  return PUBLISHER_LISTS.find((list) => list.id === id)?.label ?? PUBLISHER_LISTS[0].label;
});

const initialDate = computed(() => {
  // The live view is the day that has not finished yet: the one after the day
  // `/` shows, taken from the same pinned value so the two cannot disagree.
  if (isLive.value) return siteToday.value;
  // `/` always means yesterday's top 10, even when arriving from another day.
  if (isEditionHome(route.path)) return dateFromYmd(homeDay.value);
  const day = route.params.day;
  if (typeof day !== 'string') return undefined;
  return dateFromYmd(day);
});

// Which of the six readings of a dated page this is, or undefined when the
// route is not a dated page. Read from the path's own segments, which name a
// dimension only when it is not the default.
//
// This lives in the layout rather than in the dated page component because
// pages/[day].vue is the parent route and renders no <NuxtPage />: the child
// at pages/[day]/actualites-du-[localizedDate].vue never mounts, so a
// useHead() there would never run. The layout does render, on every route.
// The year review's own variant, when this is one of its pages. Six addresses
// the sitemap advertises separately, so each states its own year and list
// rather than inheriting the site-wide title.
const yearReviewVariant = computed<YearReviewVariant | undefined>(() => {
  if (view.value !== 'year-review') return undefined;
  const year = yearReviewFromParam(route.params.year);
  if (year === undefined) return undefined;
  return { year, list: publisherListFromQuery(route.query.liste) };
});

const datedVariant = computed<DayVariant | undefined>(() => {
  const parsed = parseDatedPath(route.path);
  if (!parsed || parsed.markdown) return undefined;
  return { day: parsed.day, list: parsed.list, ranking: parsed.ranking };
});

// Offered on every view of a ranking — the home page, a dated day and the
// live day — so a reader is never on a ranking without a way to the one that
// is still moving. Not on the sources or the legal pages, which rank nothing.
const { publishers: livePublishers, ready: liveReady } = useLiveReadiness(siteToday);

const liveNotReadyLabel = computed(() =>
  t(
    'live.unavailable',
    {
      count: livePublishers.value,
      plural: livePublishers.value > 1 ? 's' : '',
      minimum: LIVE_MINIMUM_PUBLISHERS,
    },
    editionLocale.value,
  ),
);

const showsLiveSwitch = computed(
  () => isLive.value || isEditionHome(route.path) || datedVariant.value !== undefined,
);

const homeVariant = computed<DayVariant | undefined>(() => {
  if (!isEditionHome(route.path)) return undefined;
  return {
    day: homeDay.value,
    list: listForEdition(editionLocale.value, route.query.liste),
    ranking: selectedRankingChoice(
      route.query.classement,
      config.public.defaultRanking as string,
    ),
  };
});

// Which roster this is decides its title and its description as well as its address.
const sourcesList = computed(() => parseSourcesPath(route.path)?.list);

// Title, description and the social-card tags that mirror them, for whichever
// of the three kinds of page this is. nuxt.config.ts supplies the same four
// strings as a site-wide default, and Unhead replaces a meta tag of the same
// name or property, so naming them here is what stops every address sharing
// one title and one snippet.
const headTextFor = (title: string, description: string, canonical: string) => ({
  title,
  meta: [
    { name: 'description', content: description },
    { property: 'og:title', content: title },
    { property: 'og:description', content: description },
    { property: 'og:url', content: canonical },
    { name: 'twitter:title', content: title },
    { name: 'twitter:description', content: description },
  ],
});

// The document's language is the edition's: a screen reader and a search
// engine both take this at its word.
useHead(() => ({ htmlAttrs: { lang: editionLocale.value === 'en-US' ? 'en' : 'fr' } }));

// A feed reader looks for these, and finds whichever edition's address it was
// handed: each page offers its own edition's feeds and no other's.
useHead(() => ({
  link: publishedFeedSourcesFor(editionLocale.value).map(({ path, title }) => ({
    rel: 'alternate',
    type: 'application/rss+xml',
    title,
    href: path,
  })),
}));

useHead(() => ({ link: languageAlternatesFor(route.path) }));

useHead(() => {
  const archive = parseArchivePath(route.path);
  if (archive) {
    const canonical = `${SITE_ORIGIN}${archivePath(archive)}`;
    return {
      ...headTextFor(archiveTitleFor(archive), archiveDescriptionFor(archive), canonical),
      link: [{ rel: 'canonical', href: canonical }],
    };
  }

  if (isLive.value) {
    const canonical = liveUrlFor(parseLivePath(route.path)?.list ?? 'presse-francaise');

    return {
      ...headTextFor(
        t('live.title', { list: liveListLabel.value }, editionLocale.value),
        t('live.description', undefined, editionLocale.value),
        canonical,
      ),
      link: [{ rel: 'canonical', href: canonical }],
      // A page whose content changes under the reader has nothing stable to
      // offer an index, and would compete with the dated page that settles the
      // same day. It is excluded from the sitemap for the same reason.
      meta: [{ name: 'robots', content: 'noindex, follow' }],
    };
  }

  const variant = datedVariant.value;
  if (!variant) {
    const home = homeVariant.value;
    if (!home) {
      // The year review, whose text varies by year and list and so cannot
      // come from the fixed table.
      const review = yearReviewVariant.value;
      if (review) {
        const canonical = canonicalForYearReview(review);
        return {
          ...headTextFor(
            yearReviewTitleFor(review),
            yearReviewDescriptionFor(review),
            canonical,
          ),
          link: [
            { rel: 'canonical', href: canonical },
            {
              rel: 'alternate',
              type: 'text/markdown',
              href: yearReviewMarkdownUrlFor(review),
              title: markdownAlternateTitle(localeForList(review.list)),
            },
          ],
        };
      }

      // Neither a day nor the home page: the legal pages, the sources, the
      // newsletter. Fixed text, keyed by the view the page declares.
      const fixed = staticPageMeta(view.value, sourcesList.value, editionLocale.value);
      if (!fixed) return {};
      // The path is the whole canonical: no static view borrows a query.
      const staticCanonical = `${SITE_ORIGIN}${route.path}`;
      return {
        ...headTextFor(fixed.title, fixed.description, staticCanonical),
        link: [{ rel: 'canonical', href: staticCanonical }],
      };
    }
    const canonical = canonicalForHome(home);
    return {
      ...headTextFor(
        titleFor(home, { home: true }),
        descriptionFor(home, { home: true }),
        canonical,
      ),
      link: [
        { rel: 'canonical', href: canonical },
        // The home page's Markdown is the dated Markdown of the day it is
        // showing, not a `/index.md` of its own. A Markdown `/` would be a
        // document whose content changed every morning and whose frontmatter
        // `url:` named an address that would be showing something else by the
        // time anyone followed it — worthless to quote. The dated variant is
        // immutable and citable, and it is the same ten publications. This is
        // how `/` already advertises its RSS feeds: a related representation
        // elsewhere, not a second rendering of this address.
        {
          rel: 'alternate',
          type: 'text/markdown',
          href: markdownUrlFor(home),
          title: markdownAlternateTitle(editionLocale.value),
        },
      ],
    };
  }
  const canonical = canonicalForHtml(variant);
  return {
    ...headTextFor(titleFor(variant), descriptionFor(variant), canonical),
    link: [
      // Self-referential, with a default-valued ?classement= normalised away,
      // so the bare address and ?classement=fin-de-journee are not two pages.
      { rel: 'canonical', href: canonical },
      // The Markdown variant of this exact reading — same day, same list, same
      // ranking. One alternate, not six: the other five are alternates of
      // other pages, not of this one.
      {
        rel: 'alternate',
        type: 'text/markdown',
        href: markdownUrlFor(variant),
        title: markdownAlternateTitle(editionLocale.value),
      },
    ],
  };
});
</script>

<template>
  <AppShell
    :initial-view="view"
    :initial-date="initialDate"
    :empty-message-key="emptyMessageKey"
    :site-today="siteToday"
    :live="isLive"
  >
    <!-- Handed to the shell's header so it is laid out inside the header
         band, beside the title, rather than floating over the thread. -->
    <template v-if="showsLiveSwitch" #header-action>
      <nav class="live-switch" :aria-label="t('live.nav.aria-label', undefined, editionLocale)">
        <template v-if="isLive">
          <p class="live-switch__state" role="status">
            <span class="live-switch__dot" aria-hidden="true" />{{ t('live.label', undefined, editionLocale) }}
          </p>
          <NuxtLink :to="editionHome" class="live-switch__link">
            {{ t('live.see-yesterday', undefined, editionLocale) }}
          </NuxtLink>
        </template>
        <NuxtLink
          v-else-if="liveReady"
          :to="liveHref"
          class="live-switch__link live-switch__link--cta"
        >
          {{ t('live.label', undefined, editionLocale) }}<span class="live-switch__arrow" aria-hidden="true">→</span>
        </NuxtLink>
        <span
          v-else
          class="live-switch__link live-switch__link--cta live-switch__link--unavailable"
          role="link"
          aria-disabled="true"
          :title="liveNotReadyLabel"
        >
          {{ t('live.label', undefined, editionLocale) }}<span class="live-switch__arrow" aria-hidden="true">→</span>
        </span>
      </nav>
    </template>
  </AppShell>
  <slot />
</template>

<style scoped>
.live-switch {
  display: flex;
  gap: 0.4rem;
  align-items: center;
  justify-content: flex-end;
  min-inline-size: 10.625rem;
}

.live-switch__link {
  display: inline-flex;
  gap: 0.35rem;
  align-items: center;
  padding: 0.4rem 0.7rem;
  border-radius: 999px;
  background: #006663;
  color: #fff;
  font: 600 0.78rem/1 system-ui, sans-serif;
  text-decoration: none;
  white-space: nowrap;
}

.live-switch__link:hover,
.live-switch__link:focus-visible {
  background: #00807c;
}

.live-switch__link--unavailable {
  background: #6b7b79;
  cursor: not-allowed;
}

.live-switch__link--unavailable:hover {
  background: #6b7b79;
}

.live-switch__arrow {
  font-size: 1.05em;
}

/* Shown only on the live view, where it reports a state rather than offering
   one: a green pill with a pulsing dot on the settled day read as a badge
   saying the reader was already watching the day in progress. */
.live-switch__state {
  display: inline-flex;
  gap: 0.35rem;
  align-items: center;
  margin: 0;
  padding: 0.4rem 0.6rem;
  border: 1px solid #d3d7d6;
  border-radius: 999px;
  background: #fff;
  color: #1d2321;
  font: 600 0.78rem/1 system-ui, sans-serif;
  white-space: nowrap;
}

.live-switch__dot {
  inline-size: 0.5rem;
  block-size: 0.5rem;
  border-radius: 50%;
  background: #e02424;
}

@media (prefers-reduced-motion: no-preference) {
  .live-switch__dot {
    animation: live-switch-pulse 2s ease-in-out infinite;
  }
}

@keyframes live-switch-pulse {
  50% {
    opacity: 0.3;
  }
}
</style>
