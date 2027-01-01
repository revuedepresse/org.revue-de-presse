<script setup lang="ts">
import { t, type Locale } from "../utils/i18n";
import type { SitemapDay } from "./SitemapPage.vue";

// The days either side of the one being read, and the month it belongs to, as
// plain links: on a phone the calendar sits behind a sheet a script opens.
export type DayNavigationProps = {
  previous?: SitemapDay;
  next?: SitemapDay;
  archive?: SitemapDay;
  locale?: Locale;
  // The app may route there itself; the href serves every other click.
  onNavigate?: (href: string) => void;
};

const props = defineProps<DayNavigationProps>();

const navigate = (event: MouseEvent, href: string): void => {
  if (props.onNavigate === undefined) return;
  if (event.defaultPrevented || event.button !== 0) return;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

  event.preventDefault();
  props.onNavigate(href);
};
</script>

<template>
  <nav class="rdp-day-navigation" :aria-label="t('day-navigation.aria-label', undefined, locale)">
    <a
      v-if="previous"
      class="rdp-day-navigation__link rdp-day-navigation__link--previous"
      :href="previous.href"
      @click="navigate($event, previous.href)"
      ><span aria-hidden="true">← </span>{{ previous.label }}</a
    >
    <a
      v-if="archive"
      class="rdp-day-navigation__link rdp-day-navigation__link--archive"
      :href="archive.href"
      @click="navigate($event, archive.href)"
      >{{ archive.label }}</a
    >
    <a
      v-if="next"
      class="rdp-day-navigation__link rdp-day-navigation__link--next"
      :href="next.href"
      @click="navigate($event, next.href)"
      >{{ next.label }}<span aria-hidden="true"> →</span></a
    >
  </nav>
</template>
