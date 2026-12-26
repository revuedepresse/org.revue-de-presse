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
        v-for="(dot, order) in dots"
        :key="dot.id"
        data-test="dot"
        class="rdp-topic-map__dot"
        :class="named !== undefined && named !== dot.id ? 'rdp-topic-map__dot--aside' : ''"
        :cx="dot.cx"
        :cy="dot.cy"
        :r="dot.r"
        :style="{ animationDelay: `${(order % 12) * 60}ms` }"
        @mouseenter="named = dot.id"
        @mouseleave="named = undefined"
      >
        <title>{{ dot.label }} — {{ count(dot.articles) }}</title>
      </circle>

      <g v-if="!!pointed" data-test="dot-label" class="rdp-topic-map__dot-label">
        <text
          :x="labelAt.x"
          :y="labelAt.y"
          :text-anchor="labelAt.anchor"
          class="rdp-topic-map__dot-name"
        >{{ pointed.label }}</text>
        <text
          :x="labelAt.x"
          :y="labelAt.y + 4"
          :text-anchor="labelAt.anchor"
          class="rdp-topic-map__dot-tally"
        >{{ t('topic-map.dot-tally', { articles: count(pointed.articles) }) }}</text>
      </g>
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
        <template v-for="row in rows" :key="row.id">
          <tr>
            <th scope="row" class="rdp-topic-map__subject">
              {{ row.label }}
              <span v-if="row.entities.length > 0" class="rdp-topic-map__entities">
                {{ row.entities.slice(0, 3).join(', ') }}
              </span>
            </th>
            <td v-for="cell in countsOf(row)" :key="cell.key">
              <button
                v-if="cell.publications.length > 0"
                type="button"
                data-test="open-publications"
                class="rdp-topic-map__count"
                :aria-expanded="isOpen(row.id, cell.key) ? 'true' : 'false'"
                :aria-controls="`${figureId}-${row.id}-${cell.key}`"
                @click="toggle(row.id, cell.key)"
              >
                {{ count(cell.articles) }}
              </button>
              <template v-else>{{ count(cell.articles) }}</template>
            </td>
            <td :class="`rdp-topic-map__move rdp-topic-map__move--${row.direction}`">
              <span aria-hidden="true">{{ glyph(row.direction) }}</span>
              <span class="rdp-topic-map__move-word">{{ t(`topic-map.move.${row.direction}`) }}</span>
            </td>
          </tr>
          <tr v-if="openOf(row) !== undefined" class="rdp-topic-map__publications-row">
            <td colspan="5">
              <ol
                data-test="publications"
                class="rdp-topic-map__publications"
                :id="`${figureId}-${row.id}-${open?.cell}`"
              >
                <li
                  v-for="publication in openOf(row)"
                  :key="publication.href + publication.quote"
                  class="rdp-topic-map__publication"
                >
                  <blockquote class="rdp-topic-map__quote">« {{ publication.quote }} »</blockquote>
                  <a class="rdp-topic-map__source" :href="publication.href">
                    — {{ publication.handle }}
                  </a>
                </li>
              </ol>
            </td>
          </tr>
        </template>
      </tbody>
    </table>
  </figure>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { t, type Locale } from '../utils/i18n';
import { formatCount, formatExactCount } from '../utils/intl';

type Publication = { quote: string; handle: string; day: string; href: string };

type RegionYear = {
  year: number;
  articles: number;
  engagement: number;
  publications?: Publication[];
};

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

// Which count a reader opened: one row, one of its cells. Only one list is
// open at a time, as a reader comparing two subjects reads them in turn.
const open = ref<{ row: number; cell: string } | undefined>(undefined);

const isOpen = (row: number, cell: string): boolean =>
  open.value?.row === row && open.value.cell === cell;

const toggle = (row: number, cell: string): void => {
  open.value = isOpen(row, cell) ? undefined : { row, cell };
};

// The three counts of a row, each with the publications behind it: a year's
// own, and for the total the region's whole read, earliest year first.
const countsOf = (row: Row) => {
  const years = props.years.map((year, index) => {
    const held = row.years.find((entry) => entry.year === year) ?? row.years[index];
    return {
      key: String(year),
      articles: held?.articles ?? 0,
      publications: held?.publications ?? [],
    };
  });
  return [
    ...years,
    {
      key: 'total',
      articles: row.articles,
      publications: years.flatMap((year) => year.publications),
    },
  ];
};

const openOf = (row: Row): Publication[] | undefined => {
  if (open.value?.row !== row.id) return undefined;
  const cell = countsOf(row).find((entry) => entry.key === open.value?.cell);
  return cell && cell.publications.length > 0 ? cell.publications : undefined;
};

// Which region the pointer rests on. The drawing is decoration, so this names
// a region for a reader who can see it; the table states the same for everyone.
const named = ref<number | undefined>(undefined);

const pointed = computed(() => props.dots.find((dot) => dot.id === named.value));

// The name sits above its dot, and flips to the inside of whichever edge the
// dot is near so it never runs off the drawing.
const labelAt = computed(() => {
  const dot = pointed.value;
  if (!dot) return { x: 0, y: 0, anchor: 'middle' as const };
  const above = dot.cy - dot.r - 3;
  return {
    x: Math.min(Math.max(dot.cx, 2), 98),
    y: above < 8 ? dot.cy + dot.r + 6 : above,
    anchor: dot.cx < 18 ? ('start' as const) : dot.cx > 82 ? ('end' as const) : ('middle' as const),
  };
});

// The glyph repeats what the word beside it says; it is marked decorative so a
// screen reader hears the word once.
const glyph = (direction: Row['direction']): string =>
  direction === 'up' ? '↑' : direction === 'down' ? '↓' : '→';
</script>
