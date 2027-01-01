<script setup lang="ts">
import { t, type Locale } from "../utils/i18n";
import DayNavigation from "./DayNavigation.vue";
import type { SitemapDay } from "./SitemapPage.vue";

// One month of the archive: every settled day of it, and the months around it.
export type ArchivePageProps = {
  month: string;
  listLabel?: string;
  days: SitemapDay[];
  previous?: SitemapDay;
  next?: SitemapDay;
  locale?: Locale;
  onNavigate?: (href: string) => void;
};

defineProps<ArchivePageProps>();
</script>

<template>
  <article class="rdp-document rdp-document--prose rdp-archive-page">
    <h1>{{ t("archive.heading", { month }, locale) }}</h1>
    <p>{{ t("archive.intro", undefined, locale) }}</p>
    <p v-if="listLabel">{{ t("archive.list", { list: listLabel }, locale) }}</p>
    <ul class="rdp-sitemap-page__days">
      <li v-for="day in days" :key="day.href">
        <a :href="day.href">{{ day.label }}</a>
      </li>
    </ul>
    <DayNavigation
      v-if="previous || next"
      :previous="previous"
      :next="next"
      :locale="locale"
      :onNavigate="onNavigate"
    />
  </article>
</template>
