<template>
  <div
    data-testid="app-shell"
    :class="`rdp-app rdp-app--${layout ?? 'desktop'}`"
  >
    <a class="rdp-app__skip-link" href="#contenu-principal">{{
      t("app.skip-to-content")
    }}</a>
    <div class="rdp-app__header-ribbon">
      <div class="rdp-app__header-inner">
        <AppHeader
          :layout="layout ?? 'desktop'"
          :authenticated="false"
          :onLogoClick="(event) => goHome()"
        ></AppHeader>
        <div v-if="$slots['header-action']" class="rdp-app__header-action">
          <slot name="header-action"></slot>
        </div>
        <EditionSwitch
          v-if="editionSwitchHref !== undefined && editionSwitchTarget !== undefined"
          :locale="locale"
          :href="editionSwitchHref"
          :target="editionSwitchTarget"
          :onNavigate="onEditionSwitch"
        ></EditionSwitch>
      </div>
    </div>
    <template v-if="showPopularNews === true">
      <p class="rdp-app__popular-news">{{ popularNewsLine }}</p>
    </template>

    <div class="rdp-app__content">
      <div v-if="desktop" class="rdp-app__column">
        <Sidebar
          :lists="lists"
          :selectedListId="selectedListId"
          :selectedDate="pickedDate"
          :yearRange="yearRange"
          :minDate="minDate"
          :today="today"
          :hrefFor="hrefFor"
          :hrefForList="hrefForList"
          :hrefForRanking="hrefForRanking"
          :locale="locale"
          :onListSelect="(id) => selectList(id)"
          :rankings="rankings"
          :rankingsDisabled="rankingsDisabled"
          :unavailableDate="unavailableDate"
          :unavailableLabel="unavailableLabel"
          :listsDisabled="listsDisabled"
          :selectedRankingId="selectedRankingId"
          :onRankingSelect="(id) => selectRanking(id)"
          :onDateSelect="(d) => selectFromSidebar(d)"
          :onLegalNoticeClick="(event) => goTo('legal')"
          :onTermsOfServiceClick="(event) => goTo('terms')"
          :onContactClick="(event) => goTo('contact')"
          :onSupportClick="(event) => goTo('support')"
          :onSourcesClick="(event) => goTo('sources')"
          :onAccessibilityClick="(event) => goTo('accessibility')"
          :onSitemapClick="(event) => goTo('sitemap')"
          :onNewsletterClick="
            (event) => goTo(locale === 'en-US' ? 'newsletter-us' : 'newsletter')
          "
          :showNewsletter="showNewsletter"
          :pageLinks="pageLinks"
          :yearReviewHref="yearReviewHref"
          :yearReviewLabel="yearReviewLabel"
        ></Sidebar>
      </div>
      <main
        id="contenu-principal"
        tabindex="-1"
        class="rdp-app__main"
        :aria-busy="loading ? 'true' : undefined"
      >
        <OfflineNotice :hidden="!offline" :at="offlineAt" :locale="locale" />

        <template v-if="currentView !== 'main'">
          <button
            type="button"
            class="rdp-app__back"
            @click="async (event) => goTo('main')"
          >
            {{ t("nav.back-to-publications") }}
          </button>
        </template>

        <template v-if="currentView === 'main'">
          <IntroCard :locale="locale"></IntroCard>
        </template>

        <template v-if="currentView === 'main' && !!noticeMessageKey">
          <Alert variant="empty" :messageKey="noticeMessageKey"></Alert>
        </template>

        <template
          v-if="
            currentView === 'main' &&
            !noticeMessageKey &&
            loading === true &&
            posts.length === 0
          "
        >
          <Spinner></Spinner>
        </template>

        <template
          v-if="
            currentView === 'main' &&
            !noticeMessageKey &&
            !loading &&
            posts.length === 0
          "
        >
          <Alert
            variant="empty"
            :messageKey="emptyMessageKey ?? 'alert.empty.no-content-for-date'"
            :retryKey="emptyRetryKey"
            @retry="emit('retry')"
          ></Alert>
        </template>

        <template
          v-if="
            currentView === 'main' && !noticeMessageKey && posts.length > 0
          "
        >
          <ol
            :class="
              loading
                ? 'rdp-app__post-list rdp-app__post-list--stale'
                : 'rdp-app__post-list'
            "
          >
            <template :key="index" v-for="(post, index) in posts">
              <li class="rdp-app__post-item" v-bind="postTransitionAttrs(post)">
                <BlueskyPostCard
                  :post="post"
                  :leading="index === 0"
                  :locale="locale"
                  :metricsTransitionKey="transitionKeyFor(post)"
                >
                  <template v-if="animateReorder === true" #rank>
                    <p
                      :class="`rdp-app__rank-move rdp-app__rank-move--${rankMoveOf(post)}`"
                      :title="rankMoveText(post, index)"
                    >
                      <span class="rdp-app__rank-move-glyph" aria-hidden="true"
                        ><span class="rdp-app__rank-move-place">{{ index + 1 }}</span
                        ><RankMoveIcon :move="rankMoveOf(post)"
                      /></span>
                      <span class="rdp-app__rank-move-label">{{ rankMoveText(post, index) }}</span>
                    </p>
                  </template>
                </BlueskyPostCard>
              </li>
            </template>
          </ol>
        </template>

        <DayNavigation
          v-if="currentView === 'main' && !noticeMessageKey && dayNavigation"
          :previous="dayNavigation.previous"
          :next="dayNavigation.next"
          :archive="dayNavigation.archive"
          :locale="locale"
          :onNavigate="onNavigate"
        />

        <template v-if="currentView === 'archive' && !!archive">
          <ArchivePage v-bind="archive" :locale="locale" :onNavigate="onNavigate"></ArchivePage>
        </template>

        <template v-if="currentView === 'legal'">
          <LegalNoticePage></LegalNoticePage>
        </template>

        <template v-if="currentView === 'terms'">
          <TermsOfServicePage :legalHref="pageLinks?.legal"></TermsOfServicePage>
        </template>

        <template v-if="currentView === 'contact'">
          <ContactPage></ContactPage>
        </template>

        <template v-if="currentView === 'support'">
          <SupportPage></SupportPage>
        </template>

        <template v-if="currentView === 'sources'">
          <SourcesPage :listId="selectedListId"></SourcesPage>
        </template>

        <template v-if="currentView === 'accessibility'">
          <AccessibilityPage></AccessibilityPage>
        </template>

        <template v-if="currentView === 'sitemap'">
          <SitemapPage
            :recentDays="recentDays"
            :months="sitemapMonths"
            :lists="sitemapLists"
            :links="pageLinks"
            :yearReviews="sitemapYearReviews"
          ></SitemapPage>
        </template>

        <template v-if="currentView === 'year-review' && !!yearReview">
          <YearReviewPage
            :year="yearReview?.year ?? 0"
            :listLabel="yearReview?.listLabel ?? ''"
            :intro="yearReview?.intro ?? ''"
            :coverage="yearReview?.coverage ?? []"
            :standings="yearReview.standings"
            :charts="yearReview?.charts ?? []"
            :grid="yearReview?.grid"
          ></YearReviewPage>
        </template>

        <template v-if="currentView === 'newsletter'">
          <NewsletterPage
            edition="both"
            :action="newsletterSubscribeUrl"
            :frenchMediaOnly="!showNewsletter"
          ></NewsletterPage>
        </template>

        <template v-if="currentView === 'newsletter-us'">
          <NewsletterPage
            soleEdition="us"
            :action="newsletterSubscribeUrl"
            :privacyPolicyHref="pageLinks?.legal"
          ></NewsletterPage>
        </template>

        <template v-if="currentView === 'newsletter-coop-medias'">
          <NewsletterPage
            edition="coop-medias"
            :action="newsletterSubscribeUrl"
          ></NewsletterPage>
        </template>
        <BannerAbout
          :year="yearRange.max"
          v-if="!desktop"
          :onLegalNoticeClick="(event) => goTo('legal')"
          :onTermsOfServiceClick="(event) => goTo('terms')"
          :onContactClick="(event) => goTo('contact')"
          :onSupportClick="(event) => goTo('support')"
          :onSourcesClick="(event) => goTo('sources')"
          :onAccessibilityClick="(event) => goTo('accessibility')"
          :yearReviewHref="yearReviewHref"
          :yearReviewLabel="yearReviewLabel"
          :onSitemapClick="(event) => goTo('sitemap')"
          :onNewsletterClick="
            (event) => goTo(locale === 'en-US' ? 'newsletter-us' : 'newsletter')
          "
          :showNewsletter="showNewsletter"
          :singleNewsletter="locale === 'en-US'"
          :newsletterHref="pageLinks?.newsletter ?? undefined"
          :legalNoticeHref="pageLinks?.legal"
          :termsOfServiceHref="pageLinks?.terms"
          :contactHref="pageLinks?.contact"
          :supportHref="pageLinks?.support"
          :sourcesHref="pageLinks?.sources"
          :accessibilityHref="pageLinks?.accessibility"
          :sitemapHref="pageLinks?.sitemap"
        ></BannerAbout>
      </main>
    </div>

    <template v-if="!desktop">
        <template v-if="isFiltersOpen">
        <FiltersSheet
          :lists="lists"
          :selectedListId="selectedListId"
          :rankings="rankings ?? []"
          :rankingsDisabled="rankingsDisabled"
          :listsDisabled="listsDisabled"
          :selectedRankingId="selectedRankingId"
          :hrefForList="hrefForList"
          :hrefForRanking="hrefForRanking"
          :onListSelect="
            (id) => {
              closeFilters();
              selectList(id);
            }
          "
          :onRankingSelect="
            (id) => {
              closeFilters();
              selectRanking(id);
            }
          "
          :onDismiss="(event) => closeFilters()"
        ></FiltersSheet>
      </template>

      <template v-if="isCalendarOpen">
        <Calendar
          presentation="sheet"
          :selectedDate="focusedDate"
          :locale="locale"
          :yearRange="yearRange"
          :minDate="minDate"
          :today="today"
          :unavailableDate="unavailableDate"
          :unavailableLabel="unavailableLabel"
          :hrefFor="hrefFor"
          :onSelect="(d) => pickFromCalendar(d)"
          :onDismiss="(event) => closeCalendar()"
        ></Calendar>
      </template>

      <div class="rdp-app__mobile-dock">
        <CalendarActionBar
          position="bottom"
          :date="focusedDate"
          :locale="locale"
          :onPillClick="(event) => openCalendar()"
          :showFilters="hasFilters"
          :onFiltersClick="(event) => openFilters()"
          :onPrev="(event) => prevDay()"
          :onNext="(event) => nextDay()"
          :prevDisabled="prevDayDisabled"
          :nextDisabled="nextDayDisabled"
        ></CalendarActionBar>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, onMounted, ref, watch } from "vue";

import OfflineNotice from "./OfflineNotice.vue";
import RankMoveIcon from "./RankMoveIcon.vue";

import { ordinal, t, getLocale } from "../utils/i18n";
import { formatLegacyShortDay } from "../utils/intl";
import AppHeader from "./AppHeader.vue";
import BlueskyPostCard from "./BlueskyPostCard.vue";
import Alert from "./Alert.vue";
import Sidebar from "./Sidebar.vue";
import BannerAbout from "./BannerAbout.vue";
import Calendar from "./Calendar.vue";
import CalendarActionBar from "./CalendarActionBar.vue";
import type { SitemapDay, SitemapList } from "./SitemapPage.vue";
import type { YearReviewPageProps } from "./YearReviewPage.vue";
import FiltersSheet from "./FiltersSheet.vue";
import IntroCard from "./IntroCard.vue";
import Spinner from "./Spinner.vue";
import DayNavigation from "./DayNavigation.vue";
import type { DayNavigationProps } from "./DayNavigation.vue";
import type { ArchivePageProps } from "./ArchivePage.vue";
import EditionSwitch from "./EditionSwitch.vue";
import type { SitemapLinks } from "./SitemapPage.vue";
import type { BlueskyPost } from "./BlueskyPostCard.vue";
import type { Locale } from "../utils/i18n";

// Fetched when opened: most readers never leave the day's posts.
const LegalNoticePage = defineAsyncComponent(() => import("./LegalNoticePage.vue"));
const TermsOfServicePage = defineAsyncComponent(() => import("./TermsOfServicePage.vue"));
const ContactPage = defineAsyncComponent(() => import("./ContactPage.vue"));
const SupportPage = defineAsyncComponent(() => import("./SupportPage.vue"));
const SourcesPage = defineAsyncComponent(() => import("./SourcesPage.vue"));
const AccessibilityPage = defineAsyncComponent(() => import("./AccessibilityPage.vue"));
const SitemapPage = defineAsyncComponent(() => import("./SitemapPage.vue"));
const ArchivePage = defineAsyncComponent(() => import("./ArchivePage.vue"));
const YearReviewPage = defineAsyncComponent(() => import("./YearReviewPage.vue"));
const NewsletterPage = defineAsyncComponent(() => import("./NewsletterPage.vue"));

type SnapshotItem = {
  id: string;
  label: string;
};
type ViewKey =
  | "main"
  | "archive"
  | "legal"
  | "terms"
  | "contact"
  | "support"
  | "sources"
  | "accessibility"
  | "sitemap"
  | "newsletter"
  | "newsletter-coop-medias"
  | "newsletter-us"
  | "year-review";
type AppProps = {
  // Passed through to the site map, which lists them as plain links: the
  // calendar it used to point at needs a script on the mobile layout.
  // The year review, already shaped: headings, prose, chart geometry and
  // table rows. Typed loosely here on purpose — the shape is pinned by
  // YearReviewPage's own props, and repeating it would be a second copy to
  // keep in step.
  yearReview?: YearReviewPageProps;
  yearReviewHref?: string;
  yearReviewLabel?: string;
  recentDays?: SitemapDay[];
  sitemapMonths?: SitemapDay[];
  // The days around the one shown, and its month.
  dayNavigation?: Pick<DayNavigationProps, "previous" | "next" | "archive">;
  archive?: Omit<ArchivePageProps, "locale" | "onNavigate">;
  onNavigate?: (href: string) => void;
  sitemapLists?: SitemapList[];
  sitemapYearReviews?: SitemapList[];
  layout?: "mobile" | "desktop";
  // Give each post a view-transition name so a change of ranking animates
  // from the old order to the new one instead of cutting to it.
  animateReorder?: boolean;
  posts: BlueskyPost[];
  pickedDate: Date;
  lists: SnapshotItem[];
  selectedListId?: string;
  rankings?: SnapshotItem[];
  rankingsDisabled?: boolean;
  unavailableDate?: Date;
  unavailableLabel?: string;
  listsDisabled?: boolean;
  selectedRankingId?: string;
  yearRange: {
    min: number;
    max: number;
  };
  minDate?: Date;
  loading?: boolean;
  emptyMessageKey?: string;
  // Set only where asking again can help: a day that held nothing is not a
  // day to ask for again.
  emptyRetryKey?: string;
  // A message shown in the main panel instead of any post (e.g. an unknown
  // address), inside the usual header, calendar and sidebar.
  noticeMessageKey?: string;
  showPopularNews?: boolean;
  locale?: Locale;
  // Where the same page lives in the other edition, and which edition that is.
  // Absent means there is nothing to switch to, and no control is rendered.
  editionSwitchHref?: string;
  editionSwitchTarget?: Locale;
  onEditionSwitch?: (href: string) => void;
  // Where this edition keeps the pages its documents link to. This package
  // knows no addresses, so the edition that renders it supplies them.
  pageLinks?: SitemapLinks;
  initialView?: ViewKey;
  newsletterSubscribeUrl?: string;
  /** The invitation to the newsletter in the footer, only shown when true (until its release). */
  showNewsletter?: boolean;
  hrefForList?: (id: string) => string;
  hrefForRanking?: (id: string) => string;
  onListSelect?: (id: string) => void;
  onRankingSelect?: (id: string) => void;
  onDateSelect?: (date: Date) => void;
  onLogoClick?: (event?: Event) => void;
  onViewChange?: (view: ViewKey) => void;
  // The day the site considers current. The calendar gates which days can be
  // chosen, and judging that by the browser's clock is wrong: the server and
  // the visitor do not share a timezone, so a visitor far enough west saw the
  // latest published day drawn as unavailable, and one far enough east could
  // reach a day that had not been published. Falls back to the ambient clock,
  // so standalone use is unchanged.
  today?: Date;
  // The address each selectable day points at, passed down to the date grid so
  // the calendar renders real links rather than click targets alone.
  hrefFor?: (date: Date) => string;
  offline?: boolean;
  offlineAt?: Date | null;
};

const props = defineProps<AppProps>();
const emit = defineEmits<{ retry: [] }>();

// Which chrome is present follows the request's guess, so that only one set of
// landmarks is ever in the document; its geometry follows the viewport.
const desktop = computed(() => (props.layout ?? "desktop") === "desktop");


// A view-transition-name must be a CSS custom-ident, so the post's own
// identifier is reduced to the characters one may contain.
// Must compare before the render it describes: hence flush "sync".
type RankMove = "up" | "down" | "same" | "new";
const rankMoves = ref<Record<string, RankMove>>({});
let previousOrder: string[] | null = null;

watch(
  () => (props.posts ?? []).map((post) => post.id),
  (ids) => {
    const moves: Record<string, RankMove> = {};
    ids.forEach((id, index) => {
      const was = previousOrder === null ? index : previousOrder.indexOf(id);
      moves[id] =
        was === -1 ? "new" : was > index ? "up" : was < index ? "down" : "same";
    });
    rankMoves.value = moves;
    previousOrder = ids;
  },
  { immediate: true, flush: "sync" },
);

const rankMoveOf = (post: { id: string }): RankMove => rankMoves.value[post.id] ?? "same";

const rankMoveText = (post: { id: string }, index: number): string =>
  t("rank.place", {
    ordinal: ordinal(index + 1),
    move: t(`rank.move.${rankMoveOf(post)}`),
  });

const transitionKeyFor = (post: { id: string }) =>
  props.animateReorder === true
    ? post.id.replace(/[^a-zA-Z0-9]+/g, "-")
    : undefined;

// A view transition is a client-only affair, so its names are attached once the
// browser has the page, and never travel in the served markup.
const hydrated = ref(false);
onMounted(() => {
  hydrated.value = true;
});

// Bound as attributes rather than :style, because a :style that resolves to
// nothing still renders style="" — an inline style as far as a validator is
// concerned. An empty object adds no attribute at all.
const postTransitionAttrs = (post: { id: string }) => {
  const key = hydrated.value ? transitionKeyFor(post) : undefined;

  return key === undefined ? {} : { style: { viewTransitionName: `rdp-post-${key}` } };
};
const focusedDate = ref(new Date());
const isCalendarOpen = ref(false);
const isFiltersOpen = ref(false);
const currentView = ref(props.initialView ?? "main");
const initialised = ref(false);

onMounted(() => {
  focusedDate.value = props.pickedDate;
  if (props.initialView) {
    currentView.value = props.initialView;
  }
  initialised.value = true;
});

const popularNewsLine = computed(() => {
  return t(
    "header.popular-news",
    {
      date: formatLegacyShortDay(props.pickedDate, props.locale ?? getLocale()),
    },
    props.locale ?? getLocale()
  );
});
const hasFilters = computed(() => {
  return props.lists.length > 1 || (props.rankings ?? []).length > 1;
});
const prevDayDisabled = computed(() => {
  if (!props.minDate) return false;
  const cur = new Date(
    focusedDate.value.getFullYear(),
    focusedDate.value.getMonth(),
    focusedDate.value.getDate()
  );
  const min = new Date(
    props.minDate.getFullYear(),
    props.minDate.getMonth(),
    props.minDate.getDate()
  );
  return cur.getTime() <= min.getTime();
});
const nextDayDisabled = computed(() => {
  const yesterday = props.today ? new Date(props.today) : new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  yesterday.setHours(0, 0, 0, 0);
  const cur = new Date(
    focusedDate.value.getFullYear(),
    focusedDate.value.getMonth(),
    focusedDate.value.getDate()
  );
  return cur.getTime() >= yesterday.getTime();
});

watch(
  () => [props.initialView],
  () => {
    if (props.initialView) {
      currentView.value = props.initialView;
    }
  },
  { immediate: true }
);
watch(
  () => [props.pickedDate],
  () => {
    focusedDate.value = props.pickedDate;
  },
  { immediate: true }
);
function prevDay() {
  const next = new Date(focusedDate.value);
  next.setDate(next.getDate() - 1);
  focusedDate.value = next;
  currentView.value = "main";
  props.onViewChange?.("main");
  props.onDateSelect?.(next);
}
function nextDay() {
  const next = new Date(focusedDate.value);
  next.setDate(next.getDate() + 1);
  focusedDate.value = next;
  currentView.value = "main";
  props.onViewChange?.("main");
  props.onDateSelect?.(next);
}
function openCalendar() {
  isCalendarOpen.value = true;
}
function closeCalendar() {
  isCalendarOpen.value = false;
}
function openFilters() {
  isFiltersOpen.value = true;
}
function closeFilters() {
  isFiltersOpen.value = false;
}
function pickFromCalendar(d: Date) {
  focusedDate.value = d;
  isCalendarOpen.value = false;
  currentView.value = "main";
  props.onViewChange?.("main");
  props.onDateSelect?.(d);
}
function selectFromSidebar(d: Date) {
  focusedDate.value = d;
  currentView.value = "main";
  props.onViewChange?.("main");
  props.onDateSelect?.(d);
}
function goTo(view: ViewKey) {
  currentView.value = view;
  props.onViewChange?.(view);
}
function selectList(id: string) {
  // The sources page follows the selected list; every other page goes
  // back to the posts of that list.
  if (currentView.value !== "sources") {
    currentView.value = "main";
    props.onViewChange?.("main");
  }
  props.onListSelect?.(id);
}
function selectRanking(id: string) {
  if (currentView.value !== "sources") {
    currentView.value = "main";
    props.onViewChange?.("main");
  }
  props.onRankingSelect?.(id);
}
function goHome() {
  const yesterday = props.today ? new Date(props.today) : new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  yesterday.setHours(0, 0, 0, 0);
  focusedDate.value = yesterday;
  currentView.value = "main";
  props.onViewChange?.("main");
  props.onDateSelect?.(yesterday);
  props.onLogoClick?.();
}
</script>