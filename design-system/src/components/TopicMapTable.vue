<template>
  <div class="rdp-topic-map rdp-topic-map--table">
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
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { t, type Locale } from '../utils/i18n';
import { formatCount } from '../utils/intl';

type Publication = { quote: string; handle: string; day: string; href: string };

type RegionYear = {
  year: number;
  articles: number;
  engagement: number;
  publications?: Publication[];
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

const props = defineProps<{
  figureId: string;
  caption: string;
  years: [number, number] | number[];
  rows: Row[];
  locale?: Locale;
}>();

const count = (n: number): string => formatCount(n, props.locale ?? 'fr-FR');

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

// The glyph repeats what the word beside it says; it is marked decorative so a
// screen reader hears the word once.
const glyph = (direction: Row['direction']): string =>
  direction === 'up' ? '↑' : direction === 'down' ? '↓' : '→';
</script>
