<template>
  <figure class="rdp-topic-map" role="group" :aria-labelledby="`${figureId}-caption`">
    <figcaption class="rdp-topic-map__caption" :id="`${figureId}-caption`">
      {{ caption }}
    </figcaption>

    <p class="rdp-topic-map__ground">
      {{ t('topic-map.ground', { articles: exact(articles), regions }) }}
    </p>

    <svg
      v-if="dots.length > 0"
      class="rdp-topic-map__plot"
      viewBox="0 0 100 100"
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
      focusable="false"
    >
      <line
        v-for="link in links"
        :key="`${link.from}-${link.to}`"
        class="rdp-topic-map__link"
        :x1="link.x1"
        :y1="link.y1"
        :x2="link.x2"
        :y2="link.y2"
      ></line>
      <circle
        v-for="dot in dots"
        :key="dot.id"
        class="rdp-topic-map__dot"
        :cx="dot.cx"
        :cy="dot.cy"
        :r="dot.r"
      ></circle>
    </svg>

    <p class="rdp-topic-map__note">{{ t('topic-map.note') }}</p>

    <table class="rdp-topic-map__table">
      <caption class="rdp-topic-map__table-caption">
        {{ caption }}
      </caption>
      <thead>
        <tr>
          <th scope="col">{{ t('topic-map.heading.subject') }}</th>
          <th scope="col">{{ years[0] }}</th>
          <th scope="col">{{ years[1] }}</th>
          <th scope="col">{{ t('topic-map.heading.total') }}</th>
          <th scope="col">{{ t('topic-map.heading.move') }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in rows" :key="row.id">
          <th scope="row" class="rdp-topic-map__subject">
            {{ row.label }}
            <span v-if="row.entities.length > 0" class="rdp-topic-map__entities">
              {{ row.entities.slice(0, 3).join(', ') }}
            </span>
          </th>
          <td>{{ count(row.years[0]?.articles ?? 0) }}</td>
          <td>{{ count(row.years[1]?.articles ?? 0) }}</td>
          <td>{{ count(row.articles) }}</td>
          <td :class="`rdp-topic-map__move rdp-topic-map__move--${row.direction}`">
            <span aria-hidden="true">{{ glyph(row.direction) }}</span>
            <span class="rdp-topic-map__move-word">{{ t(`topic-map.move.${row.direction}`) }}</span>
          </td>
        </tr>
      </tbody>
    </table>
  </figure>
</template>

<script setup lang="ts">
import { t, type Locale } from '../utils/i18n';
import { formatCount, formatExactCount } from '../utils/intl';

type RegionYear = { year: number; articles: number; engagement: number };

type Dot = { id: number; label: string; cx: number; cy: number; r: number; articles: number };

type Link = { from: number; to: number; x1: number; y1: number; x2: number; y2: number };

type Row = {
  id: number;
  label: string;
  entities: string[];
  articles: number;
  years: RegionYear[];
  direction: 'up' | 'down' | 'steady';
};

const props = defineProps<{
  figureId: string;
  caption: string;
  years: [number, number] | number[];
  articles: number;
  regions: number;
  dots: Dot[];
  links: Link[];
  rows: Row[];
  locale?: Locale;
}>();

const count = (n: number): string => formatCount(n, props.locale ?? 'fr-FR');
const exact = (n: number): string => formatExactCount(n, props.locale ?? 'fr-FR');

// The glyph repeats what the word beside it says; it is marked decorative so a
// screen reader hears the word once.
const glyph = (direction: Row['direction']): string =>
  direction === 'up' ? '↑' : direction === 'down' ? '↓' : '→';
</script>
