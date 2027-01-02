<template>
  <div ref="reading" class="rdp-topic-map rdp-topic-map--table">
    <div class="rdp-topic-map__search">
      <label class="rdp-topic-map__search-label" :for="`${figureId}-search`">{{
        t('topic-map.search.label')
      }}</label>
      <input
        :id="`${figureId}-search`"
        v-model="sought"
        data-test="subject-search"
        class="rdp-topic-map__search-field"
        type="search"
        autocomplete="off"
        :placeholder="placeholder"
      />
    </div>
    <p v-if="nothingNamed" data-test="search-empty" class="rdp-topic-map__search-empty">
      {{ t('topic-map.search.none', { sought }) }}
    </p>
    <div class="rdp-topic-map__redrawing">
    <p v-if="redrawing" data-test="table-loading" class="rdp-topic-map__reloading" role="status">
      <span class="rdp-topic-map__reloading-bar" aria-hidden="true"></span>
      {{ t('topic-map.reloading') }}
    </p>
    <section
      v-if="!nothingNamed"
      ref="scroller"
      class="rdp-topic-map__scroller"
      tabindex="0"
      :aria-label="caption"
      :aria-busy="reloading ? 'true' : 'false'"
    >
      <table class="rdp-topic-map__table">
      <caption class="rdp-topic-map__table-caption rdp-topic-map__caption--quiet">
        {{ caption }}
      </caption>
      <thead>
        <tr>
          <th scope="col" :aria-sort="ariaSort('label')">
            <button
              type="button"
              class="rdp-topic-map__sort"
              data-test="sort-subject"
              :aria-label="sortLabel('label', t('topic-map.heading.subject'))"
              @click="sortBy('label')"
            >
              {{ t('topic-map.heading.subject') }}<span
                class="rdp-topic-map__sort-mark"
                aria-hidden="true"
                >{{ sortMark('label') }}</span
              >
            </button>
          </th>
          <th v-for="year in shown" :key="year" scope="col">{{ year }}</th>
          <th v-if="only === undefined" scope="col">{{ t('topic-map.heading.total') }}</th>
          <th scope="col" :aria-sort="ariaSort('delta')">
            <button
              type="button"
              class="rdp-topic-map__sort"
              data-test="sort-move"
              :aria-label="sortLabel('delta', t('topic-map.heading.move'))"
              @click="sortBy('delta')"
            >
              {{ t('topic-map.heading.move') }}<span
                class="rdp-topic-map__sort-mark"
                aria-hidden="true"
                >{{ sortMark('delta') }}</span
              >
            </button>
          </th>
        </tr>
      </thead>
      <template v-for="section in sections" :key="section.id">
        <tbody v-if="section.label">
          <tr data-test="family-row" class="rdp-topic-map__family-row">
            <th scope="rowgroup" class="rdp-topic-map__family-head">
              <button
                type="button"
                data-test="fold-family"
                class="rdp-topic-map__fold"
                :aria-expanded="shut(section) ? 'false' : 'true'"
                :aria-controls="`${figureId}-famille-${section.id}`"
                @click="fold(section.id)"
              >
                <span class="rdp-topic-map__fold-mark" aria-hidden="true"></span>
                <span>
                  {{ section.label }}
                  <span class="rdp-topic-map__family-tally">
                    {{ t('topic-map.family.subjects', { count: count(section.rows.length) }) }}
                  </span>
                </span>
              </button>
            </th>
            <td v-for="cell in section.counts" :key="cell.key">
              <button
                v-if="cell.articles > 0"
                type="button"
                data-test="open-publications"
                class="rdp-topic-map__count"
                :aria-expanded="isOpen(section.key, cell.key) ? 'true' : 'false'"
                :aria-controls="`${figureId}-${section.key}-${cell.key}`"
                @click="toggle(section.key, section.subjects, cell.key)"
              >
                {{ whole(cell.articles) }}
              </button>
              <template v-else>{{ whole(cell.articles) }}</template>
            </td>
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
          <tr v-if="open?.key === section.key" class="rdp-topic-map__publications-row">
            <TopicPublicationsCell
              :list-id="`${figureId}-${section.key}-${open?.cell}`"
              :colspan="span"
              :cards="cardsOf(section.key)"
              :words="wordsOfLabel(section.label)"
              :pending="pending"
              :year="year"
              :failed="failed"
              @again="emit('again')"
              :locale="locale"
            />
          </tr>
        </tbody>
        <tbody :id="`${figureId}-famille-${section.id}`">
          <template v-if="!shut(section)">
            <template v-for="row in section.rows" :key="row.id">
              <tr
                data-test="subject-row"
                :id="`sujet-${row.id}`"
                :data-arrived="arrivedAt === row.id ? 'true' : undefined"
              >
                <th scope="row" class="rdp-topic-map__subject">
                  <button
                    v-if="wholeCellOf(row).articles > 0"
                    type="button"
                    data-test="subject-name"
                    class="rdp-topic-map__subject-button"
                    :aria-expanded="isOpen(subjectKey(row.id), wholeCellOf(row).key) ? 'true' : 'false'"
                    :aria-controls="`${figureId}-${subjectKey(row.id)}-${wholeCellOf(row).key}`"
                    @click="toggle(subjectKey(row.id), [row.id], wholeCellOf(row).key)"
                  >
                    {{ row.label }}
                  </button>
                  <span v-else data-test="subject-name" tabindex="-1">{{ row.label }}</span>
                  <span
                    v-if="row.outlets.length > 0"
                    data-test="row-outlets"
                    class="rdp-topic-map__row-outlets"
                  >
                    <span
                      v-for="outlet in row.outlets.slice(0, 3)"
                      :key="outlet.handle"
                      data-test="carrier"
                      class="rdp-topic-map__carrier"
                    >
                      <a
                        class="rdp-topic-map__carrier-link"
                        rel="noreferrer nofollow noopener"
                        target="_blank"
                        :href="blueskyProfile(outlet.handle)"
                        :title="outlet.handle"
                      >
                        <img
                          v-if="outlet.avatar && !lost.has(outlet.avatar)"
                          class="rdp-topic-map__carrier-face"
                          
                          :src="outlet.avatar"
                          :alt="outlet.handle"
                          loading="lazy"
                          decoding="async"
                          width="16"
                          height="16"
                          @error="loseFace(outlet.avatar)"
                        />
                        <span v-else aria-hidden="true" class="rdp-topic-map__carrier-stand">{{
                          initialOf(outlet.handle)
                        }}</span>
                      </a>
                      <button
                        type="button"
                        data-test="open-carried"
                        class="rdp-topic-map__carrier-tally"
                        :aria-expanded="isOpen(subjectKey(row.id), outlet.handle) ? 'true' : 'false'"
                        :aria-controls="`${figureId}-${subjectKey(row.id)}-${outlet.handle}`"
                        :title="t('topic-map.carried-by', { outlets: outlet.handle })"
                        @click="toggle(subjectKey(row.id), [row.id], outlet.handle)"
                      >
                        {{ count(outlet.articles) }}
                      </button>
                    </span>
                    <span
                      v-if="row.othersArticles > 0"
                      data-test="carrier-others"
                      class="rdp-topic-map__carrier-others"
                    >
                      {{ t('topic-map.others', { count: count(row.othersArticles) }, locale) }}
                    </span>
                  </span>
                </th>
                <td v-for="cell in countsOf(row)" :key="cell.key">
                  <button
                    v-if="cell.articles > 0"
                    type="button"
                    data-test="open-publications"
                    class="rdp-topic-map__count"
                    :aria-expanded="isOpen(subjectKey(row.id), cell.key) ? 'true' : 'false'"
                    :aria-controls="`${figureId}-${subjectKey(row.id)}-${cell.key}`"
                    @click="toggle(subjectKey(row.id), [row.id], cell.key)"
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
              <tr v-if="open?.key === subjectKey(row.id)" class="rdp-topic-map__publications-row">
                <TopicPublicationsCell
                  :list-id="`${figureId}-${subjectKey(row.id)}-${open?.cell}`"
                  :colspan="span"
                  :cards="cardsOf(subjectKey(row.id))"
                  :words="wordsOf(row)"
                  :attributed="openedCountOf(row)"
                  :expected="expectedOn(row)"
                  :press="pressOpenedOn(row)"
                  :pending="pending"
                  :year="year"
                  :failed="failed"
                  @again="emit('again')"
                  :locale="locale"
                />
              </tr>
            </template>
          </template>
        </tbody>
      </template>
      </table>
    </section>

    <section v-if="holderRows.length > 0" class="rdp-topic-map__holding-section">
      <h3 class="rdp-topic-map__holding-title">
        <button
          type="button"
          class="rdp-topic-map__holding-toggle"
          data-test="holding-toggle"
          :aria-expanded="holdingOpen ? 'true' : 'false'"
          :aria-controls="`${figureId}-qui-detient-quoi`"
          @click="holdingOpen = !holdingOpen"
        >
          {{ t('topic-map.holding.table', {}, locale) }}
        </button>
      </h3>
      <div
        :id="`${figureId}-qui-detient-quoi`"
        class="rdp-topic-map__holding-fold"
        data-test="holding-fold"
        :hidden.attr="holdingOpen ? undefined : 'until-found'"
        @beforematch="holdingOpen = true"
      >
      <table class="rdp-topic-map__holding-table" data-test="holding-table">
        <thead>
          <tr>
            <th scope="col">{{ t('topic-map.holding.heading.holder', {}, locale) }}</th>
            <th scope="col">{{ t('topic-map.holding.heading.kind', {}, locale) }}</th>
            <th scope="col">{{ t('topic-map.holding.heading.titles', {}, locale) }}</th>
            <th scope="col">{{ t('topic-map.holding.heading.read', {}, locale) }}</th>
          </tr>
        </thead>
        <tbody>
          <template v-for="holder in holderRows" :key="holder.id">
          <tr data-test="holder-row">
            <th scope="row">
              <a
                v-if="holder.wikipedia"
                class="rdp-link rdp-link--underline"
                :href="holder.wikipedia"
                rel="noreferrer nofollow noopener"
                target="_blank"
                >{{ holder.label }}</a
              >
              <template v-else>{{ holder.label }}</template>
            </th>
            <td>{{ t(`topic-map.holding.kind.${holder.kind}`, {}, locale) }}</td>
            <td>{{ holder.said.join(', ') }}</td>
            <td>
              <button
                v-if="holder.subjects.length > 0"
                type="button"
                class="rdp-button rdp-button--secondary rdp-topic-map__holding-read"
                @click="openHolder(holder.id)"
              >
                {{ t('topic-map.holding.read', { holder: holder.label }, locale) }}
              </button>
              <span v-else>{{ t('topic-map.holding.none', {}, locale) }}</span>
            </td>
          </tr>
          <tr
            v-if="open?.key === `detenteur-${holder.id}`"
            class="rdp-topic-map__publications-row"
            data-test="holder-publications"
          >
            <TopicPublicationsCell
              :list-id="`${figureId}-detenteur-${holder.id}`"
              :colspan="4"
              :cards="cardsOf(`detenteur-${holder.id}`)"
              :presses="holder.titles"
              :holder="holder.label"
              :pending="pending"
              :year="year"
              :failed="failed"
              @again="emit('again')"
              :locale="locale"
            />
          </tr>
          </template>
        </tbody>
      </table>
      </div>
    </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import { blueskyProfile } from '../utils/bluesky';
import { financedTitles, heldTitles, subjectsHeldBy, type Holder } from '../utils/holder-marks';
import { computed, nextTick, onMounted, ref, watch, onBeforeUnmount } from 'vue';
import { facesLost } from '../utils/faces';
import { t, type Locale, getLocale } from '../utils/i18n';
import { noticedWait } from '../utils/noticed-wait';
import { FIELDS, isIn } from '../utils/shortcut-keys';
import { plain, wordsOfLabel } from '../utils/publications-by-words';
import { sortedBy, type SortKey } from '../utils/table-sorting';
import { formatCount, formatExactCount, formatSigned } from '../utils/intl';
import TopicPublicationsCell from './TopicPublicationsCell.vue';
import type { BlueskyPost } from './BlueskyPostCard.vue';

type RegionYear = {
  year: number;
  articles: number;
};

type Row = {
  id: number;
  label: string;
  articles: number;
  years: RegionYear[];
  direction: 'up' | 'down' | 'steady';
  outlets: { handle: string; articles: number; avatar?: string }[];
  // What the faces shown do not account for, so the tallies close on the
  // count beside them.
  othersArticles: number;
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
  /** The holders of the titles, where the reading carries any. */
  holders?: Holder[];
  /** Which title carried which subject, for a holder to reach them. */
  ties?: { handle: string; to: number }[];
  // One of the two years, when the reader asked to read it alone.
  only?: number;
  // The subjects gathered one level up. Without them the table is the flat
  // list it has always been.
  groups?: Group[];
  // The articles behind what a reader opened, fetched by the page: all of
  // them, since a count that opens a sample answers a question nobody asked.
  // The table holds none of its own.
  publications?: { key: string; posts: BlueskyPost[] };
  pending?: boolean;
  reloading?: boolean;
  year?: number;
  failed?: boolean;
  locale?: Locale;
}>();

// Two words this map carries, so a reader who types one is never told the
// search found nothing. A fixed pair goes stale with the next clustering.
const placeholder = computed(() =>
  t('topic-map.search.placeholder', {
    words: props.rows
      .slice(0, 2)
      .map((row) => row.label)
      .join(', '),
  }),
);


const emit = defineEmits<{
  open: [{ key: string; subjects: number[]; cell: string }];
  again: [];
}>();

const count = (n: number): string => formatCount(n, props.locale ?? getLocale());

// A family runs into the thousands, where the compact form ("1,1 k") costs
// the reader the figure.
const whole = (n: number): string => formatExactCount(n, props.locale ?? getLocale());

// The table is redrawn in about fifty milliseconds: a strip that comes and
// goes inside that is the flicker itself, so it is said only once a reader
// would have time to read it. What assistive technology is told does not
// wait — `aria-busy` is set from `reloading` itself.
const redrawing = noticedWait(() => props.reloading);

const subjectKey = (id: number): string => `sujet-${id}`;

// A row's list is opened either by a year's count or by a face. Opened by a
// face, the list is one source's and says so.
const pressOpenedOn = (row: Row): string | undefined => {
  if (open.value?.key !== subjectKey(row.id)) return undefined;
  const cell = open.value.cell;
  return row.outlets.some((outlet) => outlet.handle === cell) ? cell : undefined;
};

const expectedOn = (row: Row): number | undefined => {
  const press = pressOpenedOn(row);
  return press === undefined
    ? openedCountOf(row)
    : row.outlets.find((outlet) => outlet.handle === press)?.articles;
};

// A face whose picture never arrived: the record keeps the address an outlet
// had, and an outlet that has changed its picture leaves a broken one behind.
const lost = ref(new Set<string>());

// A press whose picture never arrived stands as a disc with its initial, so
// the column of faces keeps its line.
const initialOf = (handle: string): string => (handle[0] ?? '?').toUpperCase();

const loseFace = (url: string): void => {
  const next = new Set(lost.value);
  next.add(url);
  lost.value = next;
};

watch(
  () => props.rows.map((row) => row.outlets.map((outlet) => outlet.avatar ?? '').join(',')).join('|'),
  async () => {
    lost.value = await facesLost(
      props.rows.flatMap((row) => row.outlets.map((outlet) => outlet.avatar ?? '')),
      lost.value,
    );
  },
  { immediate: true },
);

// What a reader opened: one subject or one family, one of its cells. Only one
// list is open at a time, as a reader comparing two subjects reads them in
// turn.
const open = ref<{ key: string; cell: string } | undefined>(undefined);

// What was opened was opened about one publisher list. Another list means
// other publications: the reading stays where the reader put it when the new
// list carries that keyword too — the shell asks again for it, so what stands
// is about the list now read — and closes when the keyword is not there.
watch(
  () => props.rows,
  () => {
    const standing = open.value;
    if (standing === undefined) return;
    const carried =
      props.rows.some((row) => subjectKey(row.id) === standing.key) ||
      sections.value.some((section) => section.key === standing.key);
    if (!carried) open.value = undefined;
  },
);

const isOpen = (key: string, cell: string): boolean =>
  open.value?.key === key && open.value.cell === cell;

const toggle = (key: string, subjects: number[], cell: string): void => {
  if (isOpen(key, cell)) {
    open.value = undefined;
    return;
  }
  open.value = { key, cell };
  emit('open', { key, subjects, cell });
};

// The families a reader has opened. Fifty-three subjects under a dozen
// families open as the dozen, so the table can be read before it is walked.
const opened = ref(new Set<number>());

// A table with no families has nothing to fold: its one section is always
// open.
// What a subject is matched on: the words the map clustered it under, or the
// words of its own name when the map named none.
const wordsOf = (row: { label: string }): string[] => wordsOfLabel(row.label);

const shut = (section: { id: number; label: string; rows: { label: string }[] }): boolean => {
  if (section.label === '') return false;
  if (opened.value.has(section.id)) return false;
  return !searching.value || section.rows.length === 0;
};

const fold = (id: number): void => {
  const next = new Set(opened.value);
  if (!next.delete(id)) next.add(id);
  opened.value = next;
};

// The years the table states: both of them, or the one a reader asked for.
const shown = computed(() => (props.only === undefined ? props.years : [props.only]));

// The keyword, each year on screen, the total where both years are, and the
// move: a list of publications sits under all of them, so its cards centre
// on the table rather than on a part of it.
const span = computed(() => shown.value.length + (props.only === undefined ? 3 : 2));

// The counts of a row: each year on screen, and — where both are — the
// region read whole. Beside a single year the total is that same figure
// again, so it goes.
// The number the reader pressed in this row.
const openedCountOf = (row: Row): number | undefined =>
  countsOf(row).find((cell) => cell.key === open.value?.cell)?.articles;

const countsOf = (row: Row) => {
  const years = shown.value.map((year) => ({
    key: String(year),
    articles: row.years.find((entry) => entry.year === year)?.articles ?? 0,
  }));
  return props.only === undefined ? [...years, { key: 'total', articles: row.articles }] : years;
};

// The cell the keyword itself stands for: the one year being read, or the
// total where both years are. Pressing the word opens what pressing that
// counter opens.
const wholeCellOf = (row: Row): { key: string; articles: number } =>
  props.only === undefined
    ? { key: 'total', articles: row.articles }
    : {
        key: String(props.only),
        articles: row.years.find((entry) => entry.year === props.only)?.articles ?? 0,
      };

// One section per family, or the one section the table has always been.
const sought = ref('');

// While a reader is searching, a family that carries a match is open: its
// keywords are what the search is for, and folded they are not in the page
// at all.
const searching = computed(() => sought.value.trim() !== '');

// A list of another length would drop the page from under whoever is reading
// below the table. The height it had is held until the next rows are in, and
// written to the element rather than bound, so the served markup carries no
// style attribute.
const scroller = ref<HTMLElement | null>(null);

watch(
  () => props.reloading,
  (waiting) => {
    const held = scroller.value;
    if (!held) return;
    if (waiting) {
      held.style.minBlockSize = `${held.offsetHeight}px`;
      return;
    }
    void nextTick(() => {
      held.style.minBlockSize = '';
    });
  },
);

// The rows can also be replaced without a wait — a list already fetched comes
// back from the cache — and a shorter list would pull the page up under
// whoever is reading below it. The height is held across the swap and let go
// a frame later, once the new rows have been laid out.
watch(
  () => props.rows,
  () => {
    const held = scroller.value;
    if (!held) return;
    const was = held.offsetHeight;
    held.style.minBlockSize = `${was}px`;
    void nextTick(() => {
      const settle = (): void => {
        held.style.minBlockSize = '';
      };
      if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(() => requestAnimationFrame(settle));
        return;
      }
      settle();
    });
  },
);

// What was typed, matched the way the rest of the review matches words:
// accents folded, case ignored, anywhere in the keyword.
const named = (label: string): boolean => {
  const needle = plain(sought.value).trim();
  return needle === '' || plain(label).includes(needle);
};

const kept = computed(() => props.rows.filter((row) => named(row.label)));

// Which column the reader asked to read the table by, and which way. None
// to begin with: the order the map gave is a reading of its own, and the
// one the table opens on.
const sortKey = ref<SortKey | undefined>(undefined);
const ascending = ref(true);

const sortBy = (key: SortKey): void => {
  if (sortKey.value !== key) {
    sortKey.value = key;
    // A word reads A to Z; a change reads from the steepest fall up, which
    // is what "what did the press drop" asks for.
    ascending.value = true;
    return;
  }

  // Pressed again: the other way, then back to the map's own order.
  if (ascending.value) ascending.value = false;
  else sortKey.value = undefined;
};

const order = <T extends { label: string; delta: number }>(rows: readonly T[]): T[] =>
  sortedBy(rows, sortKey.value, ascending.value, props.locale ?? getLocale());

const ariaSort = (key: SortKey): 'ascending' | 'descending' | 'none' =>
  sortKey.value !== key ? 'none' : ascending.value ? 'ascending' : 'descending';

const sortMark = (key: SortKey): string =>
  sortKey.value !== key ? '' : ascending.value ? ' ↑' : ' ↓';

const sortLabel = (key: SortKey, heading: string): string =>
  t(
    sortKey.value !== key
      ? 'topic-map.sort.by'
      : ascending.value
        ? 'topic-map.sort.reverse'
        : 'topic-map.sort.clear',
    { column: heading },
  );

const nothingNamed = computed(() => sought.value.trim() !== '' && kept.value.length === 0);

const sections = computed(() =>
  (props.groups ?? []).length > 0
    ? (props.groups ?? [])
        .map((group) => ({
        id: group.id,
        key: `famille-${group.id}`,
        label: group.label,
        direction: group.direction,
        delta: group.delta,
        share: group.share,
        subjects: group.rows.map((row) => row.id),
        counts: [
          ...shown.value.map((year) => ({
            key: String(year),
            articles: group.years.find((entry) => entry.year === year)?.articles ?? 0,
          })),
          ...(props.only === undefined ? [{ key: 'total', articles: group.articles }] : []),
        ],
          rows: order(group.rows.filter((row) => named(row.label))),
        }))
        .filter((group) => group.rows.length > 0)
    : [
        {
          id: -1,
          key: 'tous',
          label: '',
          direction: 'steady' as Row['direction'],
          delta: 0,
          share: 0,
          subjects: kept.value.map((row) => row.id),
          counts: [] as { key: string; articles: number }[],
          rows: order(kept.value),
        },
      ],
);

// The posts the page fetched, narrowed to the cell that was clicked: a year
// cell reads that year, the total reads the subject or the family whole.
const cardsOf = (key: string): BlueskyPost[] => {
  if (open.value?.key !== key) return [];
  const carried = props.publications;
  if (!carried || carried.key !== key) return [];
  const cell = open.value?.cell;
  if (cell === undefined || cell === 'total') return carried.posts;
  // A cell is a year when a figure in a year column opened the list, and the
  // handle of a press when one of the faces beside the subject did.
  if (cell.includes('.')) return carried.posts.filter((post) => post.authorHandle === cell);
  return carried.posts.filter((post) => String(post.publishedAt.getFullYear()) === cell);
};

const signed = (n: number): string => formatSigned(n, props.locale ?? getLocale());

// The bar grows from the middle of its column: to the right for a subject
// the second year carried more of, to the left for one it carried less. Half
// the column each way, so the widest move on the page fills its side and the
// rest are read against it without doing any arithmetic.
const barOf = (delta: number, share: number): Record<string, string> => {
  const width = `${Math.max(0, Math.min(1, share)) * 50}%`;
  return delta < 0
    ? { '--move-width': width, '--move-end': '50%' }
    : { '--move-width': width, '--move-start': '50%' };
};

// A reader may arrive here from a subject picked on the map, the address
// naming the row. Bring it into view and mark it, so the jump is visible
// rather than a silent change of tab.
const arrivedAt = ref<number | undefined>(undefined);

// Closed on arrival: four columns of shareholders are reference, and they
// pushed the keywords themselves below the fold.
const holdingOpen = ref(false);

const subjectNamedInAddress = (): number | undefined => {
  if (typeof window === 'undefined') return undefined;

  const said = /^#sujet-(\d+)$/.exec(window.location.hash);

  return said === null ? undefined : Number(said[1]);
};

// Two frames, not one: the row is in the document on the first, but the
// rows under it may still be laying out, and a document shorter than it
// will be cannot scroll far enough to centre a row near its end. The
// browser clamps to the scroll range as it stands and lands short, which
// is why a keyword low in the list arrived off screen while one near the
// top looked right.
const bringIntoView = (id: number): void => {
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      document
        .getElementById(`sujet-${id}`)
        ?.scrollIntoView({ behavior: stillness() ? 'auto' : 'smooth', block: 'center' });
    });
  });
};

const goToSubjectInAddress = (): void => {
  const wanted = subjectNamedInAddress();

  if (wanted === undefined) return;

  arrivedAt.value = wanted;
  bringIntoView(wanted);
};

// What the address names arrives as the publications of the row it opened,
// not as a hash: the shell resolves the word to a row, asks for its
// publications and hands them here. Following that covers both ways in —
// a keyword pressed on the map and a keyword written in the address — and
// is the only one of the two the address itself ever takes.
const goToSubjectOpened = (key: string | undefined): void => {
  if (key === undefined) return;

  const said = /^sujet-(\d+)$/.exec(key);
  if (said === null) return;

  const wanted = Number(said[1]);
  if (!props.rows.some((row) => row.id === wanted)) return;

  arrivedAt.value = wanted;
  bringIntoView(wanted);
};

watch(
  () => props.publications?.key,
  (key) => goToSubjectOpened(key),
);

// The keywords walked from the keyboard, as they stand on screen: sorted,
// searched, and with a folded family standing for what it holds.
const reading = ref<HTMLElement | null>(null);

const STOPS = '[data-test="subject-name"], [data-test="fold-family"]';

const stops = (): HTMLElement[] => [
  ...(reading.value?.querySelectorAll<HTMLElement>(STOPS) ?? []),
];

// The keyword the focus is on or under: in its row, or in the publications
// opened below it.
const stopHeld = (all: HTMLElement[]): number => {
  const focused = document.activeElement;
  if (!focused || !scroller.value?.contains(focused)) return -1;
  const row = focused.closest('[data-test="subject-row"], [data-test="family-row"]');
  if (row) return all.findIndex((stop) => row.contains(stop));
  const list = focused.closest('.rdp-topic-map__publications-row');
  const above = list?.previousElementSibling;
  return above ? all.findIndex((stop) => above.contains(stop)) : -1;
};

const stopInView = (all: HTMLElement[]): number =>
  Math.max(
    0,
    all.findIndex((stop) => stop.getBoundingClientRect().top >= 0),
  );

let firstG = Number.NEGATIVE_INFINITY;

const stopAsked = (event: KeyboardEvent, all: HTMLElement[]): number | undefined => {
  const held = stopHeld(all);
  const was = firstG;
  firstG = Number.NEGATIVE_INFINITY;

  switch (event.key) {
    case 'j':
    case 'ArrowDown':
      return held < 0 ? stopInView(all) : held + 1;
    case 'k':
    case 'ArrowUp':
      return held < 0 ? stopInView(all) : held - 1;
    case 'G':
      return all.length - 1;
    case 'g':
      if (event.timeStamp - was < 1000) return 0;
      if (!event.repeat) firstG = event.timeStamp;
      return undefined;
    default:
      return undefined;
  }
};

const walk = (event: KeyboardEvent): void => {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.shiftKey && event.key !== 'G') return;
  if (!reading.value || reading.value.closest('[hidden]')) return;
  if (document.querySelector('dialog[open]')) return;

  // Down leaves the search for its first match; any other key is the field's.
  const searchingNow = isIn(event, '[data-test="subject-search"]');
  if (searchingNow ? event.key !== 'ArrowDown' : isIn(event, FIELDS)) return;

  const all = stops();
  const asked = searchingNow ? 0 : stopAsked(event, all);
  const stop = asked === undefined ? undefined : all[asked];
  // Past either end there is no keyword, and the arrows scroll the page again.
  if (!stop) return;

  event.preventDefault();
  stop.focus({ preventScroll: true });
  stop.closest('tr')?.scrollIntoView({ block: 'nearest' });
};

onMounted(() => document.addEventListener('keydown', walk));
onBeforeUnmount(() => document.removeEventListener('keydown', walk));

onMounted(() => {
  goToSubjectInAddress();
  goToSubjectOpened(props.publications?.key);
  // The readings are all rendered at once, so arriving at a second keyword
  // never mounts this again. Without listening, only the first arrival of
  // a visit was ever acted on and every later one left the reader where
  // they stood, the row marked but off screen.
  window.addEventListener('hashchange', goToSubjectInAddress);
});

onBeforeUnmount(() => {
  window.removeEventListener('hashchange', goToSubjectInAddress);
});

const stillness = (): boolean =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// The titles as their holder is said to reach them: funding is not owning.
const titlesSaid = (id: string): string[] => {
  const financed = financedTitles(props.holders ?? [], id);

  return heldTitles(props.holders ?? [], id).map((title) =>
    financed.includes(title) ? t('topic-map.holding.financed', { title }, props.locale) : title,
  );
};

// The holders, as rows. The drawing offers these at the point of a pointer
// and is aria-hidden; this is where they are read and opened otherwise.
const holderRows = computed(() =>
  (props.holders ?? [])
    .map((holder) => ({
      said: titlesSaid(holder.id),
      id: holder.id,
      label: holder.label,
      kind: holder.kind,
      wikipedia: holder.wikipedia,
      titles: heldTitles(props.holders ?? [], holder.id),
      subjects: subjectsHeldBy(props.holders ?? [], props.ties ?? [], holder.id),
    }))
    .filter((holder) => holder.titles.length > 0)
    .toSorted((a, b) => a.label.localeCompare(b.label)),
);

const openHolder = (id: string): void => {
  // Through the same door a subject row uses, so a second press closes it
  // and the row the publications belong to is the one that asked.
  // 'total' because the cell names a year or a single handle, and a holder
  // is neither: it takes every publication the ask returned and the list
  // then keeps those its own titles published.
  toggle(`detenteur-${id}`, subjectsHeldBy(props.holders ?? [], props.ties ?? [], id), 'total');
};
</script>
