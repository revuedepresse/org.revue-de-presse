<template>
  <div class="rdp-topic-map rdp-topic-map--table">
    <div class="rdp-topic-map__scroller" role="region" tabindex="0" :aria-label="caption">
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
      <tbody v-for="section in sections" :key="section.id">
        <tr v-if="section.label" data-test="family-row" class="rdp-topic-map__family-row">
          <th scope="rowgroup" class="rdp-topic-map__family-head">
            {{ section.label }}
            <span class="rdp-topic-map__family-tally">
              {{ t('topic-map.family.subjects', { count: count(section.rows.length) }) }}
            </span>
          </th>
          <td v-for="cell in section.counts" :key="cell.key">{{ count(cell.articles) }}</td>
          <td :class="`rdp-topic-map__move rdp-topic-map__move--${section.direction}`">
            <span aria-hidden="true">{{ glyph(section.direction) }}</span>
            <span class="rdp-topic-map__move-word">
              {{ t(`topic-map.move.${section.direction}`) }}
            </span>
          </td>
        </tr>
        <template v-for="row in section.rows" :key="row.id">
          <tr>
            <th scope="row" class="rdp-topic-map__subject">
              {{ row.label }}
              <span
                v-if="row.outlets.length > 0"
                data-test="row-outlets"
                class="rdp-topic-map__row-outlets"
              >
                {{ t('topic-map.carried-by', { outlets: row.outlets.slice(0, 3).join(', ') }) }}
              </span>
            </th>
            <td v-for="cell in countsOf(row)" :key="cell.key">
              <button
                v-if="cell.articles > 0"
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
          <tr v-if="isOpenRow(row)" class="rdp-topic-map__publications-row">
            <td colspan="5">
              <p
                v-if="pending && cardsOf(row).length === 0"
                data-test="publications-pending"
                class="rdp-topic-map__publications-state"
              >
                {{ t('topic-map.publications.pending') }}
              </p>
              <template v-else-if="cardsOf(row).length > 0">
                <p data-test="publications-tally" class="rdp-topic-map__publications-state">
                  {{ t('topic-map.publications.tally', { count: count(cardsOf(row).length) }) }}
                </p>
                <ol
                  :id="`${figureId}-${row.id}-${open?.cell}`"
                  data-test="publications"
                  class="rdp-topic-map__publications"
                >
                  <li
                    v-for="card in cardsOf(row)"
                    :key="card.id"
                    class="rdp-topic-map__publication"
                  >
                    <BlueskyPostCard :post="card" :locale="locale" hide-metrics />
                  </li>
                </ol>
              </template>
            </td>
          </tr>
        </template>
      </tbody>
      </table>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { t, type Locale } from '../utils/i18n';
import { formatCount } from '../utils/intl';
import BlueskyPostCard, { type BlueskyPost } from './BlueskyPostCard.vue';

type RegionYear = {
  year: number;
  articles: number;
  engagement: number;
};

type Row = {
  id: number;
  label: string;
  entities: string[];
  articles: number;
  years: RegionYear[];
  direction: 'up' | 'down' | 'steady';
  outlets: string[];
};

// The level above a subject: a family and the subjects it gathers.
type Group = {
  id: number;
  label: string;
  articles: number;
  years: { year: number; articles: number }[];
  direction: Row['direction'];
  rows: Row[];
};

const props = defineProps<{
  figureId: string;
  caption: string;
  years: [number, number] | number[];
  rows: Row[];
  // The subjects gathered one level up. Without them the table is the flat
  // list it has always been.
  groups?: Group[];
  // The articles behind the subject a reader opened, fetched by the page:
  // all of them, since a count that opens a sample answers a question nobody
  // asked. The table holds none of its own.
  publications?: { region: number; posts: BlueskyPost[] };
  pending?: boolean;
  locale?: Locale;
}>();

const emit = defineEmits<{ open: [{ region: number; cell: string }] }>();

const count = (n: number): string => formatCount(n, props.locale ?? 'fr-FR');

// Which count a reader opened: one row, one of its cells. Only one list is
// open at a time, as a reader comparing two subjects reads them in turn.
const open = ref<{ row: number; cell: string } | undefined>(undefined);

const isOpen = (row: number, cell: string): boolean =>
  open.value?.row === row && open.value.cell === cell;

const toggle = (row: number, cell: string): void => {
  if (isOpen(row, cell)) {
    open.value = undefined;
    return;
  }
  open.value = { row, cell };
  emit('open', { region: row, cell });
};

// The three counts of a row: each year's own and the region's whole read.
const countsOf = (row: Row) => {
  const years = props.years.map((year, index) => {
    const held = row.years.find((entry) => entry.year === year) ?? row.years[index];
    return { key: String(year), articles: held?.articles ?? 0 };
  });
  return [...years, { key: 'total', articles: row.articles }];
};

const isOpenRow = (row: Row): boolean => open.value?.row === row.id;

// One section per family, or the one section the table has always been.
const sections = computed(() =>
  (props.groups ?? []).length > 0
    ? (props.groups ?? []).map((group) => ({
        id: group.id,
        label: group.label,
        direction: group.direction,
        counts: [
          ...props.years.map((year, index) => ({
            key: String(year),
            articles:
              group.years.find((entry) => entry.year === year)?.articles ??
              group.years[index]?.articles ??
              0,
          })),
          { key: 'total', articles: group.articles },
        ],
        rows: group.rows,
      }))
    : [
        {
          id: -1,
          label: '',
          direction: 'steady' as Row['direction'],
          counts: [] as { key: string; articles: number }[],
          rows: props.rows,
        },
      ],
);

// The posts the page fetched, narrowed to the cell that was clicked: a year
// cell reads that year, the total reads the subject whole.
const cardsOf = (row: Row): BlueskyPost[] => {
  if (!isOpenRow(row)) return [];
  const carried = props.publications;
  if (!carried || carried.region !== row.id) return [];
  const cell = open.value?.cell;
  if (cell === undefined || cell === 'total') return carried.posts;
  return carried.posts.filter((post) => String(post.publishedAt.getFullYear()) === cell);
};

// The glyph repeats what the word beside it says; it is marked decorative so a
// screen reader hears the word once.
const glyph = (direction: Row['direction']): string =>
  direction === 'up' ? '↑' : direction === 'down' ? '↓' : '→';
</script>
