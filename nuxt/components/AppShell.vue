<script setup lang="ts">
import App from '@design-system/components/App.vue';
import { t } from '@design-system/utils/i18n';
import {
  DEFAULT_CADENCE,
  nextFeedDelay,
  type FeedCadence,
  type FeedConditions,
} from '@design-system/utils/feed-resumption';
import {
  LIVE_PATH,
  parseDatedPath,
  parseSourcesPath,
  sourcesPath,
  variantPath,
} from '~/utils/addresses';
import { applyConnectivity } from '~/utils/connectivity';
import { editionHomePath } from '~/utils/edition-home';
import { emptyMessageKeyFor, UNREADABLE_DAY_KEY } from '~/utils/empty-state';
import { archiveDays, archiveMonths, archivePath, counterpartPath, dateFromYmd, datedPath, parseArchivePath, readableMonth, listForEdition, listsForLocale, localeForList, pathForPage, splitEdition, usEditionEnabled } from '@revue-de-presse/addresses';
import {
  PUBLISHER_LISTS,
  slugForList,
  firstDayOf,
  publisherListFromQuery,
  withinList,
  type PublisherListId, isDefaultList } from '~/utils/publisher-lists';
import {
  DEFAULT_RANKING,
  RANKING_CHOICES,
  rankingFromQuery,
  requestedRanking,
  selectedRankingChoice,
} from '~/utils/rankings';

import type { ViewKey } from '~/types/page-meta';
import { dayLeads, headlineOf } from '~/utils/day-excerpt';
import { readableDate } from '~/utils/markdown-digest';
import { liveTitleWithHeadline } from '~/utils/live-head';
import { titleWithHeadline } from '~/utils/page-meta-text';
import { yearReviewFromParam, LATEST_YEAR_REVIEW, isYearReviewAvailable } from '~/utils/year-reviews';
import { viewFollowsList, viewHasRanking, viewKeepsItsPath } from '~/utils/view-addresses';
import { yearReviewViewModel, yearReviewSitemapEntries } from '~/utils/year-review-view-model';
import { yearReviewGridViewModel } from '~/utils/year-review-grid-view-model';
import type { ComparisonGrid } from '~/utils/year-review-grid';
import type { YearReviewBundle } from '~/utils/year-review-bundle';

const props = defineProps<{
  initialView?: ViewKey;
  initialDate?: Date;
  emptyMessageKey?: string;
  noticeMessageKey?: string;
  // The day the site considers current, resolved on the server. Never read
  // from the browser's clock: the two disagree for part of every day, and the
  // calendar would then gate which days can be chosen by the visitor's
  // midnight rather than the site's.
  siteToday?: Date;
  // The day in progress, which is ranked from counts that are still moving.
  // Only that view asks for the ranking again, and only it animates a change.
  live?: boolean;
}>();

const router = useRouter();
const route = useCurrentRoute();

// A dated page and the sources page name their list in a path segment; the
// home page and the live view still name it in ?liste=. Without either, the
// French media.
// An edition offers its own lists only: a reader in one edition is never
// shown another's, which could not be linked to from here anyway.
// The picker names each reading in the edition's language; the ids are the
// addresses and never change.
const RANKING_WORDS: Record<string, Record<string, string>> = {
  'fr-FR': { 'fin-de-journee': 'Fin de journée', 'premiere-mesure': 'Première mesure' },
  'en-US': { 'fin-de-journee': 'End of day', 'premiere-mesure': 'First measure' },
};
// An empty list, not the two choices: the sidebar hides a picker with fewer
// than two entries, so this is how a one-ranking view declines to offer one.
const rankingChoices = computed(() =>
  viewHasRanking(props.initialView ?? 'main')
    ? RANKING_CHOICES.map((choice) => ({
        ...choice,
        label: RANKING_WORDS[editionLocale.value]?.[choice.id] ?? choice.label,
      }))
    : [],
);

const editionLocale = computed(() => splitEdition(route.path).locale);

// Only while the US edition is published: with the toggle off there is one
// edition, and a control offering to switch to a dark one is worse than none.
// Through the runtime config, not process.env: the browser has no process.env
// to read, so asking it there turns the flag off at hydration and the control
// vanishes from a page that had just rendered it.
const usEditionIsPublished = computed(() => useRuntimeConfig().public.usEditionEnabled === true);

const editionSwitchTarget = computed(() =>
  usEditionIsPublished.value ? (editionLocale.value === 'fr-FR' ? 'en-US' : 'fr-FR') : undefined,
);
const editionSwitchHref = computed(() =>
  editionSwitchTarget.value === undefined
    ? undefined
    : counterpartPath(route.path, editionSwitchTarget.value),
);

// The switch is a real link, so without this the browser fetches the whole
// document again and the reader waits through a cold render for a page the
// app could have drawn itself. The locale plugin already follows every route
// change, so the new edition's language arrives with the route.
const goTo = (href: string): void => {
  void router.push(href);
};

// The addresses this edition keeps its own pages at, for the documents that
// link to one another. Each edition points at its own letter: the French one
// to the French and Coop-médias letters, the US edition to the US list's.
const pageLinks = computed(() => ({
  home: editionHomePath(editionLocale.value),
  sources: sourcesPath(selectedListId.value),
  newsletter:
    editionLocale.value === 'fr-FR' ? '/fr-FR/lettre-quotidienne' : '/en-US/daily-newsletter',
  support: pathForPage('support', editionLocale.value),
  contact: pathForPage('contact', editionLocale.value),
  legal: pathForPage('legal', editionLocale.value),
  terms: pathForPage('terms', editionLocale.value),
  accessibility: pathForPage('accessibility', editionLocale.value),
  sitemap: pathForPage('sitemap', editionLocale.value),
}));
const lists = computed(() =>
  listsForLocale(editionLocale.value, usEditionIsPublished.value).map(({ id, label }) => ({ id, label })),
);
const datedHere = computed(() => parseDatedPath(route.path));
const sourcesHere = computed(() => parseSourcesPath(route.path));
const liveHere = computed(() => parseLivePath(route.path));
const archiveHere = computed(() => parseArchivePath(route.path));
const selectedListId = computed<PublisherListId>(() => {
  if (archiveHere.value) return archiveHere.value.list;
  if (datedHere.value) return datedHere.value.list;
  if (sourcesHere.value) return sourcesHere.value.list;
  if (liveHere.value) return liveHere.value.list;
  return listForEdition(editionLocale.value, route.query.liste);
});
// The ranking follows the same split, and follows the reader from day to day.
const defaultRanking = String(useRuntimeConfig().public.defaultRanking || DEFAULT_RANKING);
const rankingSpelling = computed(() =>
  datedHere.value ? datedHere.value.ranking : (route.query.classement as string | undefined),
);
// Spelling out the default ranking in the address asks the API nothing more.
const ranking = computed(() => requestedRanking(rankingSpelling.value, defaultRanking));
const rankingQuery = computed(() =>
  ranking.value ? { classement: rankingSpelling.value as string } : {},
);
const selectedRankingId = computed(() => selectedRankingChoice(rankingSpelling.value, defaultRanking));
// The query spelling the home page and the live view keep. By slug, as a path
// names it, so the site has one public vocabulary.
const listQuery = computed(() => ({
  ...(isDefaultList(selectedListId.value) ? {} : { liste: slugForList(selectedListId.value) }),
  ...rankingQuery.value,
}));
const newsletterSubscribeUrl = useRuntimeConfig().public.newsletterSubscribeUrl || undefined;

// Server-side guess from the client hint alone, so that a page kept at the edge
// needs one copy per hint. Without one the phone layout is sent; the
// stylesheet holds the desktop column's room until syncLayout() corrects it.
const requestHeaders = useRequestHeaders(['sec-ch-ua-mobile']);
const layout = useState<'desktop' | 'mobile'>('rdp-layout', () =>
  requestHeaders['sec-ch-ua-mobile'] === '?0' ? 'desktop' : 'mobile',
);

function yesterday(): Date {
  const d = new Date(props.siteToday ?? Date.now());
  d.setDate(d.getDate() - 1);
  d.setHours(0, 0, 0, 0);
  return d;
}

// The site map carries the recent editions as plain links, because the
// calendar it used to point at is behind a script on mobile. Fourteen days
// is a fortnight of walking-back room without turning the map into the
// archive; it stops at the list's first collected day.
const RECENT_DAYS_ON_SITEMAP = 14;

// The same lists the switcher offers, as plain links. On a phone the switcher
// is behind a sheet a script opens, so without this there was no way to reach
// another list at all.
const sitemapLists = computed(() =>
  lists.value.map((list) => ({ href: hrefForList(list.id), label: list.label }))
);

const recentDays = computed(() => {
  const out: { href: string; label: string }[] = [];
  const start = props.initialDate ?? yesterday();
  for (let i = 0; i < RECENT_DAYS_ON_SITEMAP; i += 1) {
    const d = new Date(start);
    d.setDate(d.getDate() - i);
    if (d < minDate.value) break;
    out.push(dayLink(d));
  }
  return out;
});

const dayLink = (d: Date): { href: string; label: string } => ({
  href: datedUrlFor(d),
  label: readableDate(ymd(d), editionLocale.value),
});

const monthLink = (month: string): { href: string; label: string } => ({
  href: archivePath({ month, list: selectedListId.value }),
  label: readableMonth(month, editionLocale.value),
});

const lastSettledDay = computed(() => {
  const day = new Date(siteTodayRef.value);
  day.setDate(day.getDate() - 1);
  return day;
});

const settledMonths = computed(() => archiveMonths(selectedListId.value, lastSettledDay.value));
const sitemapMonths = computed(() => [...settledMonths.value].reverse().map(monthLink));

const archive = computed(() => {
  const named = archiveHere.value;
  if (!named) return undefined;
  const at = settledMonths.value.indexOf(named.month);
  const before = settledMonths.value[at - 1];
  const after = settledMonths.value[at + 1];
  return {
    month: readableMonth(named.month, editionLocale.value),
    listLabel: lists.value.length > 1 ? liveListLabel.value : undefined,
    days: archiveDays(named, lastSettledDay.value).flatMap((day) => {
      const date = dateFromYmd(day);
      return date ? [dayLink(date)] : [];
    }),
    previous: before ? monthLink(before) : undefined,
    next: after ? monthLink(after) : undefined,
  };
});

const dayNavigation = computed(() => {
  if ((props.initialView ?? 'main') !== 'main' || props.live === true || props.noticeMessageKey) {
    return undefined;
  }
  const around = (offset: number): Date => {
    const d = new Date(pickedDate.value);
    d.setDate(d.getDate() + offset);
    return d;
  };
  const settled = (d: Date): boolean => d >= minDate.value && ymd(d) <= ymd(lastSettledDay.value);
  const month = ymd(pickedDate.value).slice(0, 7);
  return {
    previous: settled(around(-1)) ? dayLink(around(-1)) : undefined,
    next: settled(around(1)) ? dayLink(around(1)) : undefined,
    archive: settledMonths.value.includes(month)
      ? {
          href: archivePath({ month, list: selectedListId.value }),
          label: t(
            'archive.link',
            { month: readableMonth(month, editionLocale.value) },
            editionLocale.value,
          ),
        }
      : undefined,
  };
});

// The calendar starts on the selected list's first collected day.
const minDate = computed(() => firstDayOf(selectedListId.value));
const yearRange = computed(() => ({
  min: minDate.value.getFullYear(),
  max: siteTodayRef.value.getFullYear(),
}));

// The year review, when this is one of its pages. The bundle comes from a
// server route rather than an import: importing it would put every year's
// aggregates into the JavaScript of every page on the site.
const yearReviewVariant = computed(() => {
  if ((props.initialView ?? 'main') !== 'year-review') return undefined;
  const year = yearReviewFromParam(route.params.year);
  if (year === undefined) return undefined;
  const list = selectedListId.value;
  return isYearReviewAvailable(year, list) ? { year, list } : undefined;
});

// A year the collection never covered is not an address with nothing in it;
// it is not an address. Without this the page answered 200 with an empty
// panel, which tells a reader the site is broken and tells a crawler to index
// an empty document under the address it asked for. error.vue renders the
// site's own shell for it, keeps the 404, and refuses indexing.
if ((props.initialView ?? 'main') === 'year-review' && !yearReviewVariant.value) {
  throw createError({
    statusCode: 404,
    statusMessage: 'No year review at this address',
    fatal: true,
  });
}

const { data: yearReviewBundle } = await useAsyncData<YearReviewBundle | null>(
  () => `year-review-${yearReviewVariant.value?.year ?? 'none'}-${yearReviewVariant.value?.list ?? 'none'}`,
  () => {
    const variant = yearReviewVariant.value;
    if (!variant) return Promise.resolve(null);
    return $fetch<YearReviewBundle>(
      `/api/revue-de-l-annee/${variant.year}/${variant.list}`,
    ).catch(() => null);
  },
  { watch: [yearReviewVariant] },
);

// One asset for every year-review page, so the key carries no variant: the
// grid is the same figure wherever it is shown, and only the cell it marks as
// the reader's own differs.
const { data: comparisonGrid } = await useAsyncData<ComparisonGrid | null>(
  'year-review-comparison-grid',
  () => {
    if (!yearReviewVariant.value) return Promise.resolve(null);
    return $fetch<ComparisonGrid>('/api/revue-de-l-annee/comparaison').catch(() => null);
  },
  { watch: [yearReviewVariant] },
);

const yearReview = computed(() => {
  const variant = yearReviewVariant.value;
  const bundle = yearReviewBundle.value;
  if (!variant || !bundle) return undefined;
  const model = yearReviewViewModel(variant, bundle);
  const grid = comparisonGrid.value;
  // A missing grid leaves the page without its comparison rather than without
  // its review: the aggregates it is about are in the bundle, and the grid is
  // a separate asset that a half-finished generator run can lack.
  // The grid is folded in only if it is there. A generator run that wrote the
  // bundle but not the grid leaves the page without the figure, never without
  // the review.
  return grid ? { ...model, grid: yearReviewGridViewModel(grid, variant) } : model;
});

// The footer link points at the most recent year the registry carries, on the
// list the reader is already on, so it never names a year that does not exist.
const yearReviewHref = computed(() => {
  const list = selectedListId.value;
  return yearReviewHtmlPathFor({ year: LATEST_YEAR_REVIEW, list });
});
const yearReviewLabel = computed(() =>
  t('year-review.nav.label', { year: String(LATEST_YEAR_REVIEW) }, editionLocale.value),
);
const sitemapYearReviews = yearReviewSitemapEntries();

const pickedDate = ref<Date>(props.initialDate ?? yesterday());
// The calendar blanks this day and every later one: it is the first day
// with no ranking to show, not the last day with one.
const siteTodayRef = computed(() => props.siteToday ?? new Date());
const { ready: liveReady, publishers: livePublishers } = useLiveReadiness(siteTodayRef);

const isLiveDay = (d: Date): boolean =>
  props.siteToday !== undefined &&
  d.getFullYear() === props.siteToday.getFullYear() &&
  d.getMonth() === props.siteToday.getMonth() &&
  d.getDate() === props.siteToday.getDate();

const unavailableDate = computed(() =>
  props.live !== true && !liveReady.value ? props.siteToday : undefined,
);

const unavailableLabel = computed(() =>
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

const calendarToday = computed(() => {
  if (props.siteToday === undefined) return props.siteToday;
  if (props.live !== true && !liveReady.value) return props.siteToday;

  const dayAfter = new Date(props.siteToday);
  dayAfter.setDate(dayAfter.getDate() + 1);

  return dayAfter;
});

const { posts, loading, error: highlightsError, refresh, fetchQuietly } = useHighlights(pickedDate, selectedListId, ranking);

// Tells server/plugins/page-hold.ts what this page ended up showing.
if (import.meta.server) {
  const event = useRequestEvent();
  useNuxtApp().hook('app:rendered', () => {
    const view = props.initialView ?? 'main';
    if (!event || (view !== 'main' && view !== 'year-review')) return;
    event.context.rdpReading =
      view === 'main'
        ? { day: ymd(pickedDate.value), complete: posts.value.length > 0 && !highlightsError.value }
        : { day: `${yearReviewVariant.value?.year}-12-31`, complete: Boolean(yearReviewBundle.value) };
  });
}

// Without this the shell shows the same line whether the day held nothing or
// the API refused: the reader is told there was no news.
const emptyStateKey = computed(() => props.emptyMessageKey ?? emptyMessageKeyFor(highlightsError.value));

// Only a day that could not be read is worth asking for again; a day that
// held nothing would answer the same however often it is asked.
const emptyRetryKey = computed(() =>
  emptyStateKey.value === UNREADABLE_DAY_KEY ? 'alert.retry' : undefined,
);

// View transitions are a progressive enhancement, and TypeScript's DOM library
// does not describe them yet.
type ViewTransitionDocument = Document & {
  startViewTransition?: (update: () => Promise<void> | void) => { finished: Promise<void> };
};

// A new measurement lands somewhere in the list about every 43 seconds, which
// is the floor: asking more often than that returns a ranking nothing has
// moved. A poll on a hidden tab is skipped rather than queued.
const LIVE_REFRESH_MS = 60_000;
const WAKE_REFRESH_MS = 20_000;
const liveRefreshMs = (): number => {
  const configured = Number(useRuntimeConfig().public.liveRefreshMs);

  return Number.isFinite(configured) && configured > 0 ? configured : LIVE_REFRESH_MS;
};

const cadence = (): FeedCadence => ({
  steadyMs: liveRefreshMs(),
  resumeMs: WAKE_REFRESH_MS,
  ceilingMs: DEFAULT_CADENCE.ceilingMs,
});

const conditions = (): FeedConditions => ({
  online: navigator.onLine,
  visible: document.visibilityState === 'visible',
  installed: window.matchMedia('(display-mode: standalone)').matches,
  saveData: Boolean((navigator as { connection?: { saveData?: boolean } }).connection?.saveData),
  consecutiveFailures: failures,
});

const offline = ref(import.meta.client ? !navigator.onLine : false);
const lastFetchedAt = ref<Date | null>(null);
let liveTimer: ReturnType<typeof setTimeout> | undefined;
let failures = 0;
let interrupted = false;

const stopLive = (): void => {
  if (liveTimer === undefined) return;

  clearTimeout(liveTimer);
  liveTimer = undefined;
};

const scheduleLive = (): void => {
  stopLive();
  const delay = nextFeedDelay(conditions(), cadence(), interrupted);
  if (delay === null) return;

  liveTimer = setTimeout(() => {
    liveTimer = undefined;
    interrupted = false;
    void refreshRanking().then((fetched) => {
      failures = fetched ? 0 : failures + 1;
      if (fetched) lastFetchedAt.value = new Date();
      scheduleLive();
    });
  }, delay);
};

const startLive = (): void => {
  interrupted = false;
  failures = 0;
  scheduleLive();
};

const resumeLive = (): void => {
  interrupted = true;
  scheduleLive();
};

const onVisibilityChange = (): void => {
  if (props.live !== true) return;

  if (document.visibilityState === 'visible') resumeLive();
  else stopLive();
};

const onConnectivityChange = (): void => {
  offline.value = applyConnectivity(document, navigator.onLine);
  if (props.live !== true) return;

  if (navigator.onLine) {
    failures = 0;
    resumeLive();
  } else {
    stopLive();
  }
};

// A second transition started while one is running aborts the first, so a
// poll that lands mid-animation is dropped rather than cutting it short.
let refreshing = false;

const refreshRanking = async (): Promise<boolean> => {
  if (document.visibilityState === 'hidden' || refreshing) return true;
  refreshing = true;

  const doc = document as ViewTransitionDocument;
  if (typeof doc.startViewTransition !== 'function') {
    try {
      await refresh();

      return true;
    } catch {
      return false;
    } finally {
      refreshing = false;
    }
  }

  let next: { changed: boolean; apply: () => void };
  try {
    next = await fetchQuietly();
  } catch {
    refreshing = false;

    return false;
  }

  if (!next.changed) {
    next.apply();
    refreshing = false;

    return true;
  }

  const root = document.documentElement;
  // The root has a transition of its own, which would cross-fade the whole
  // page over the posts as they move. Only the posts should animate, and the
  // name is cleared again so an ordinary navigation still transitions.
  root.style.viewTransitionName = 'none';
  try {
    await doc.startViewTransition(() => {
      next.apply();

      return nextTick();
    }).finished;
  } finally {
    root.style.removeProperty('view-transition-name');
    refreshing = false;
  }

  return true;
};

// The day's leading publications, in their own words. The first feeds the
// title, the ones after it feed the description: the title says what the day
// was about, the description says what else it held, without saying the
// title's sentence over again.
const leads = computed(() =>
  (props.initialView ?? 'main') === 'main'
    ? dayLeads(posts.value)
    : { title: undefined, digest: [] },
);

// Only a dated page. The home page's title names the site, and a title that
// changed every morning would leave it with no stable name at all.
const headlineTitle = computed(() => {
  const dated = props.initialDate;
  const sentence = leads.value.title;
  if (!dated || sentence === undefined) return undefined;
  return titleWithHeadline(
    { day: ymd(dated), list: selectedListId.value, ranking: selectedRankingId.value },
    headlineOf(sentence),
  );
});

const liveListLabel = computed(
  () =>
    PUBLISHER_LISTS.find((list) => list.id === selectedListId.value)?.label ??
    PUBLISHER_LISTS[0].label,
);

useHead(() => {
  if (props.live === true) {
    const sentence = leads.value.title;
    if (sentence === undefined) return {};

    const title = liveTitleWithHeadline(selectedListId.value, headlineOf(sentence));

    return {
      title,
      meta: [
        { property: 'og:title', content: title },
        { name: 'twitter:title', content: title },
      ],
    };
  }

  const description = leads.value.digest.length > 0 ? leads.value.digest.join(' · ') : undefined;
  const title = headlineTitle.value;
  const head: Record<string, unknown> = {};
  if (title) {
    head.title = title;
    head.meta = [
      { property: 'og:title', content: title },
      { name: 'twitter:title', content: title },
    ];
  }
  if (description) {
    head.meta = [
      ...((head.meta as unknown[] | undefined) ?? []),
      { name: 'description', content: description },
      { property: 'og:description', content: description },
      { name: 'twitter:description', content: description },
    ];
  }
  return head;
});

// Sync pickedDate when the dynamic-route page reuses this component and
// only swaps the initialDate prop (e.g. /2025-05-08 → /2025-05-09).
watch(
  () => props.initialDate?.getTime(),
  (next) => {
    if (next != null && next !== pickedDate.value.getTime()) {
      pickedDate.value = new Date(next);
    }
  },
);

function ymd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function urlForDate(d: Date, list: PublisherListId = selectedListId.value): string {
  return datedPath(ymd(d), list);
}

// A dated address carrying the reading the visitor is on. Every internal link
// to a day goes through this, so none of them lands on a redirect.
function datedUrlFor(d: Date): string {
  return `${urlForDate(d)}${variantPath({
    day: ymd(d),
    list: selectedListId.value,
    ranking: selectedRankingId.value,
  })}`;
}

function urlForView(view: ViewKey): string {
  switch (view) {
    case 'legal':
    case 'terms':
    case 'contact':
    case 'support':
    case 'accessibility':
    case 'sitemap':
      return pathForPage(view, editionLocale.value);
    case 'sources': return sourcesPath(selectedListId.value);
    // One letter per edition: the French page offers the French lists, the
    // US page the one list that edition follows.
    case 'newsletter': return '/fr-FR/lettre-quotidienne';
    case 'newsletter-us': return '/en-US/daily-newsletter';
    case 'newsletter-coop-medias': return '/fr-FR/lettre-quotidienne-coop-medias';
    case 'year-review':
      return yearReviewHtmlPathFor({
        year: LATEST_YEAR_REVIEW,
        list: listForEdition(editionLocale.value, selectedListId.value),
      });
    case 'main':
    default:
      return urlForDate(pickedDate.value);
  }
}

function syncLayout() {
  if (typeof window === 'undefined') return;
  layout.value = window.matchMedia('(max-width: 600px)').matches ? 'mobile' : 'desktop';
}

onMounted(() => {
  syncLayout();
  window.addEventListener('resize', syncLayout);
  document.addEventListener('visibilitychange', onVisibilityChange);
  window.addEventListener('online', onConnectivityChange);
  window.addEventListener('offline', onConnectivityChange);
  offline.value = applyConnectivity(document, navigator.onLine);
  if (props.live === true) startLive();
});

watch(
  () => props.live === true,
  (live) => (live ? startLive() : stopLive()),
);
onBeforeUnmount(() => {
  if (typeof window !== 'undefined') window.removeEventListener('resize', syncLayout);
  if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisibilityChange);
  if (typeof window !== 'undefined') {
    window.removeEventListener('online', onConnectivityChange);
    window.removeEventListener('offline', onConnectivityChange);
  }
  stopLive();
});

// The address a calendar day points at, so each selectable cell is a real
// <a href> and not a click target alone. Nothing on the site linked to a dated
// page before this: all 648 days times three lists were orphans that only the
// sitemap named, and a sitemap reports that a page exists while a link is what
// says it is worth reading. The path and query are the ones onDateSelect
// pushes, so following the link and clicking the cell land on the same page —
// the click handler cancels the navigation, so for a reader nothing changes.
function hrefForDate(d: Date): string {
  // The day in progress has no dated address.
  if (isLiveDay(d)) return livePath(selectedListId.value);

  return datedUrlFor(d);
}

function onDateSelect(d: Date) {
  if (isLiveDay(d)) {
    if (import.meta.client) router.push(livePath(selectedListId.value));

    return;
  }

  pickedDate.value = d;
  if (import.meta.client) router.push(datedUrlFor(d));
}

function onViewChange(view: ViewKey) {
  const target = urlForView(view);
  if (import.meta.client && route.path !== target) {
    if (view === 'main') router.push(datedUrlFor(pickedDate.value));
    else router.push(target);
    if (!viewFollowsList(view)) {
      router.push(target);
      return;
    }
    const query = viewHasRanking(view)
      ? listQuery.value
      : { ...(selectedListId.value === 'presse-francaise' ? {} : { liste: selectedListId.value }) };
    router.push({ path: target, query });
  }
}

// The address selecting a list leads to. The click handler routes to the same
// place when there is a script to do it, so the two cannot drift: switching
// list is navigation, and without this the control was a button that did
// nothing at all with JavaScript off.
function hrefForList(id: string): string {
  const listId = publisherListFromQuery(id);
  // The sources page names its roster in the path, and carries no ranking.
  if (sourcesHere.value) return sourcesPath(listId);
  if (archiveHere.value) return archivePath({ month: archiveHere.value.month, list: listId });

  // The live view has no date in its address and no ranking to carry: picking
  // a list there changes which list is live, and must not send the reader to
  // a dated page.
  if (props.live === true) return livePath(listId);

  const day = withinList(pickedDate.value, listId);
  return `${urlForDate(day, listId)}${variantPath({ day: ymd(day), list: listId, ranking: selectedRankingId.value })}`;
  const view = props.initialView ?? 'main';
  const query = {
    ...(listId === 'presse-francaise' ? {} : { liste: listId }),
    ...(viewHasRanking(view) ? rankingQuery.value : {}),
  };
  const path = viewKeepsItsPath(view)
    ? route.path
    : urlForDate(withinList(pickedDate.value, listId));
}

function onListSelect(id: string) {
  if (!import.meta.client) return;
  router.push(hrefForList(id));
}

function hrefForRanking(id: string): string {
  // The default ranking is spelled by absence, in a segment as in a query.
  const dated = datedHere.value;
  if (dated) {
    return `${urlForDate(pickedDate.value)}${variantPath({
      day: dated.day,
      list: dated.list,
      ranking: rankingFromQuery(id) ? (id as 'fin-de-journee' | 'premiere-mesure') : undefined,
    })}`;
  }

  const { classement: _previous, ...query } = route.query;
  return router.resolve({
    path: route.path,
    query: requestedRanking(id, defaultRanking) ? { ...query, classement: id } : query,
  }).fullPath;
}

function onRankingSelect(id: string) {
  if (!import.meta.client || !rankingFromQuery(id)) return;
  router.push(hrefForRanking(id));
}

function onLogoClick() {
  pickedDate.value = withinList(yesterday(), selectedListId.value);
  if (import.meta.client && route.path !== '/') {
    router.push({ path: '/', query: listQuery.value });
  }
}

// A day the selected list has not reached yet (an old link, or the home page
// before the list's first day) moves to that list's first day, on the server
// as in the browser.
function dayOutsideList(listId: PublisherListId): Date | null {
  const day = withinList(pickedDate.value, listId);
  return day.getTime() === pickedDate.value.getTime() ? null : day;
}

// Other pages (legal notice, sources…) keep their own address.
const firstAvailableDay = (props.initialView ?? 'main') === 'main'
  ? dayOutsideList(selectedListId.value)
  : null;
if (firstAvailableDay) {
  await navigateTo(datedUrlFor(firstAvailableDay), { replace: true });
}

watch([selectedListId, () => pickedDate.value.getTime()], () => {
  const day = dayOutsideList(selectedListId.value);
  if (day && import.meta.client) {
    router.replace(datedUrlFor(day));
  }
});
</script>

<template>
  <App
    :locale="editionLocale"
    :edition-switch-href="editionSwitchHref"
    :edition-switch-target="editionSwitchTarget"
    :on-edition-switch="goTo"
    :on-navigate="goTo"
    :page-links="pageLinks"
    :layout="layout"
    :offline="offline"
    :offline-at="lastFetchedAt"
    :posts="posts"
    :picked-date="pickedDate"
    :lists="lists"
    :selected-list-id="selectedListId"
    :year-range="yearRange"
    :min-date="minDate"
    :today="calendarToday"
    :unavailable-date="unavailableDate"
    :unavailable-label="unavailableLabel"
    :href-for="hrefForDate"
    :loading="loading"
    :href-for-list="hrefForList"
    :href-for-ranking="hrefForRanking"
    :recent-days="recentDays"
    :sitemap-months="sitemapMonths"
    :day-navigation="dayNavigation"
    :archive="archive"
    :sitemap-lists="sitemapLists"
    :animate-reorder="props.live === true"
    :rankings-disabled="props.live === true"
    :sitemap-year-reviews="sitemapYearReviews"
    :year-review="yearReview"
    :year-review-href="yearReviewHref"
    :year-review-label="yearReviewLabel"
    :initial-view="props.initialView ?? 'main'"
    :empty-message-key="emptyStateKey"
    :empty-retry-key="emptyRetryKey"
    @retry="() => { void refresh(); }"
    :notice-message-key="props.noticeMessageKey"
    :newsletter-subscribe-url="newsletterSubscribeUrl"
    :show-newsletter="true"
    :on-date-select="onDateSelect"
    :on-list-select="onListSelect"
    :rankings="rankingChoices"
    :selected-ranking-id="selectedRankingId"
    :on-ranking-select="onRankingSelect"
    :on-view-change="onViewChange"
    :on-logo-click="onLogoClick"
  >
    <template v-if="$slots['header-action']" #header-action>
      <slot name="header-action" />
    </template>
  </App>
</template>
