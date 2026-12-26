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
          <th v-for="year in shown" :key="year" scope="col">{{ year }}</th>
          <th v-if="only === undefined" scope="col">{{ t('topic-map.heading.total') }}</th>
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
          <td v-for="cell in section.counts" :key="cell.key">{{ whole(cell.articles) }}</td>
          <td :class="`rdp-topic-map__move rdp-topic-map__move--${section.direction}`">
            <span class="rdp-topic-map__move-box">
              <span class="rdp-topic-map__delta">{{ signed(section.delta) }}</span>
              <span class="rdp-topic-map__scale" aria-hidden="true">
                <span
                  data-test="move-bar"
                  class="rdp-topic-map__bar"
                  :style="barOf(section.delta, section.share)"
                ></span>
              </span>
              <span class="rdp-topic-map__move-word">
                {{ t(`topic-map.move.${section.direction}`) }}
              </span>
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
                <span class="rdp-topic-map__carried">{{ t('topic-map.carried-by-label') }}</span>
                <span
                  v-for="outlet in row.outlets.slice(0, 3)"
                  :key="outlet.handle"
                  data-test="carrier"
                  class="rdp-topic-map__carrier"
                >
                  <img
                    v-if="outlet.avatar"
                    class="rdp-topic-map__carrier-face"
                    :src="outlet.avatar"
                    alt=""
                    loading="lazy"
                    decoding="async"
                    width="16"
                    height="16"
                  />
                  <span class="rdp-topic-map__carrier-name">{{ outlet.handle }}</span>
                  <span class="rdp-topic-map__carrier-tally">{{ count(outlet.articles) }}</span>
                </span>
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
              <span class="rdp-topic-map__move-box">
                <span class="rdp-topic-map__delta">{{ signed(row.delta) }}</span>
                <span class="rdp-topic-map__scale" aria-hidden="true">
                  <span
                    data-test="move-bar"
                    class="rdp-topic-map__bar"
                    :style="barOf(row.delta, row.share)"
                  ></span>
                </span>
                <span class="rdp-topic-map__move-word">
                  {{ t(`topic-map.move.${row.direction}`) }}
                </span>
              </span>
            </td>
          </tr>
          <tr v-if="isOpenRow(row)" class="rdp-topic-map__publications-row">
            <td :colspan="shown.length + (only === undefined ? 2 : 1)">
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
                    <p data-test="travel" class="rdp-topic-map__travel">
                      <span class="rdp-topic-map__travel-part">
                        <span class="rdp-topic-map__travel-count">{{
                          count(card.metrics.reposts)
                        }}</span>
                        {{ t(card.metrics.reposts === 1 ? 'topic-map.share' : 'topic-map.shares') }}
                      </span>
                      <span class="rdp-topic-map__travel-part">
                        <span class="rdp-topic-map__travel-count">{{
                          count(card.metrics.likes)
                        }}</span>
                        {{ t(card.metrics.likes === 1 ? 'topic-map.like' : 'topic-map.likes') }}
                      </span>
                    </p>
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
import { formatCount, formatExactCount, formatSigned } from '../utils/intl';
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
  outlets: { handle: string; articles: number; avatar?: string }[];
  delta: number;
  share: number;
};

// The level above a subject: a family and the subjects it gathers.
type Group = {
  id: number;
  label: string;
  articles: number;
  years: { year: number; articles: number }[];
  direction: Row['direction'];
  delta: number;
  share: number;
  rows: Row[];
};

const props = defineProps<{
  figureId: string;
  caption: string;
  years: [number, number] | number[];
  rows: Row[];
  // One of the two years, when the reader asked to read it alone.
  only?: number;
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

// A family runs into the thousands, where the compact form ("1,1 k") costs
// the reader the figure.
const whole = (n: number): string => formatExactCount(n, props.locale ?? 'fr-FR');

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

// The years the table states: both of them, or the one a reader asked for.
const shown = computed(() => (props.only === undefined ? props.years : [props.only]));

// The counts of a row: each year on screen, and — where both are — the
// region read whole. Beside a single year the total is that same figure
// again, so it goes.
const countsOf = (row: Row) => {
  const years = shown.value.map((year) => ({
    key: String(year),
    articles: row.years.find((entry) => entry.year === year)?.articles ?? 0,
  }));
  return props.only === undefined ? [...years, { key: 'total', articles: row.articles }] : years;
};

const isOpenRow = (row: Row): boolean => open.value?.row === row.id;

// One section per family, or the one section the table has always been.
const sections = computed(() =>
  (props.groups ?? []).length > 0
    ? (props.groups ?? []).map((group) => ({
        id: group.id,
        label: group.label,
        direction: group.direction,
        delta: group.delta,
        share: group.share,
        counts: [
          ...shown.value.map((year) => ({
            key: String(year),
            articles: group.years.find((entry) => entry.year === year)?.articles ?? 0,
          })),
          ...(props.only === undefined ? [{ key: 'total', articles: group.articles }] : []),
        ],
        rows: group.rows,
      }))
    : [
        {
          id: -1,
          label: '',
          direction: 'steady' as Row['direction'],
          delta: 0,
          share: 0,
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

const signed = (n: number): string => formatSigned(n, props.locale ?? 'fr-FR');

// The bar grows from the middle of its column: to the right for a subject
// the second year carried more of, to the left for one it carried less. Half
// the column each way, so the widest move on the page fills its side and the
// rest are read against it without doing any arithmetic.
const barOf = (delta: number, share: number): Record<string, string> => {
  const width = `${Math.max(0, Math.min(1, share)) * 50}%`;
  return delta < 0
    ? { width, insetInlineEnd: '50%' }
    : { width, insetInlineStart: '50%' };
};
</script>
