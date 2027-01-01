<template>
  <aside class="rdp-sidebar" :aria-label="t('sidebar.aria-label')">
    <Calendar
      :selectedDate="selectedDate"
      :locale="locale"
      :yearRange="yearRange"
      :minDate="minDate"
      :today="today"
      :unavailableDate="unavailableDate"
      :unavailableLabel="unavailableLabel"
      :hrefFor="hrefFor"
      :onSelect="(d) => onDateSelect?.(d)"
    ></Calendar>
    <template v-if="(lists ?? []).length > 1">
      <SnapshotsList
        :locale="locale"
        :items="lists ?? []"
        :disabled="listsDisabled"
        :selectedId="selectedListId"
        :hrefFor="hrefForList"
        :onSelect="(id) => onListSelect?.(id)"
      ></SnapshotsList>
    </template>

    <template v-if="(rankings ?? []).length > 1">
      <SnapshotsList
        :locale="locale"
        headingKey="ranking-list.heading"
        :items="rankings ?? []"
        :selectedId="selectedRankingId"
        :hrefFor="hrefForRanking"
        :disabled="rankingsDisabled"
        :onSelect="(id) => onRankingSelect?.(id)"
      ></SnapshotsList>
    </template>

    <BannerAbout
      :year="yearRange.max"
      :onLegalNoticeClick="(event) => onLegalNoticeClick?.()"
      :onTermsOfServiceClick="(event) => onTermsOfServiceClick?.()"
      :onContactClick="(event) => onContactClick?.()"
      :onSupportClick="(event) => onSupportClick?.()"
      :onSourcesClick="(event) => onSourcesClick?.()"
      :onAccessibilityClick="(event) => onAccessibilityClick?.()"
      :onSitemapClick="(event) => onSitemapClick?.()"
      :onNewsletterClick="(event) => onNewsletterClick?.()"
      :showNewsletter="showNewsletter"
      :singleNewsletter="locale === 'en-US'"
      :legalNoticeHref="pageLinks?.legal"
      :termsOfServiceHref="pageLinks?.terms"
      :contactHref="pageLinks?.contact"
      :supportHref="pageLinks?.support"
      :sourcesHref="pageLinks?.sources"
      :accessibilityHref="pageLinks?.accessibility"
      :sitemapHref="pageLinks?.sitemap"
      :newsletterHref="pageLinks?.newsletter ?? undefined"
      :yearReviewHref="yearReviewHref"
      :yearReviewLabel="yearReviewLabel"
    ></BannerAbout
    >
  </aside>
</template>

<script setup lang="ts">
import Calendar from "./Calendar.vue";
import BannerAbout from "./BannerAbout.vue";
import SnapshotsList from "./SnapshotsList.vue";
import { t } from "../utils/i18n";
import type { Locale } from "../utils/i18n";

type ListItem = {
  id: string;
  label: string;
};
type SidebarProps = {
  lists?: ListItem[];
  selectedListId?: string;
  rankings?: ListItem[];
  rankingsDisabled?: boolean;
  listsDisabled?: boolean;
  selectedRankingId?: string;
  selectedDate: Date;
  yearRange: {
    min: number;
    max: number;
  };
  minDate?: Date;
  locale?: Locale;
  hrefForList?: (id: string) => string;
  hrefForRanking?: (id: string) => string;
  onListSelect?: (id: string) => void;
  onRankingSelect?: (id: string) => void;
  onDateSelect?: (date: Date) => void;
  onLegalNoticeClick?: (event?: Event) => void;
  onTermsOfServiceClick?: (event?: Event) => void;
  onContactClick?: (event?: Event) => void;
  onSupportClick?: (event?: Event) => void;
  onSourcesClick?: (event?: Event) => void;
  onAccessibilityClick?: (event?: Event) => void;
  onSitemapClick?: (event?: Event) => void;
  onNewsletterClick?: (event?: Event) => void;
  showNewsletter?: boolean;
  // The addresses this edition keeps its own pages at. Without them the
  // banner below falls back to the French ones, which is how the US edition
  // came to send every reader of its footer into the French site.
  pageLinks?: {
    home?: string;
    sources?: string;
    newsletter?: string | null;
    support?: string;
    contact?: string;
    legal?: string;
    terms?: string;
    accessibility?: string;
    sitemap?: string;
  };
  yearReviewHref?: string;
  yearReviewLabel?: string;
  // The day the site considers current. The calendar gates which days can be
  // chosen, and judging that by the browser's clock is wrong: the server and
  // the visitor do not share a timezone, so a visitor far enough west saw the
  // latest published day drawn as unavailable, and one far enough east could
  // reach a day that had not been published. Falls back to the ambient clock,
  // so standalone use is unchanged.
  today?: Date;
  unavailableDate?: Date;
  unavailableLabel?: string;
  // The address each selectable day points at, passed down to the date grid so
  // the calendar renders real links rather than click targets alone.
  hrefFor?: (date: Date) => string;
};

const props = defineProps<SidebarProps>();
</script>