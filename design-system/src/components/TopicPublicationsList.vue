<template>
  <p
    v-if="pending && cards.length === 0"
    data-test="publications-pending"
    class="rdp-topic-map__publications-state"
  >
    {{ t('topic-map.publications.pending', {}, locale) }}
  </p>
  <p
    v-else-if="failed"
    data-test="publications-failed"
    class="rdp-topic-map__publications-state"
    role="status"
  >
    {{ t('topic-map.publications.failed', {}, locale) }}
    <button
      type="button"
      data-test="publications-again"
      class="rdp-topic-map__publications-again"
      @click="emit('again')"
    >
      {{ t('topic-map.publications.again', {}, locale) }}
    </button>
  </p>
  <p
    v-else-if="cards.length === 0 && asked"
    data-test="publications-empty"
    class="rdp-topic-map__publications-state"
  >
    {{
      year === undefined
        ? t('topic-map.publications.empty-any-year', { word: said }, locale)
        : t('topic-map.publications.empty', { year: String(year), word: said }, locale)
    }}
  </p>
  <template v-else-if="cards.length > 0">
    <p
      v-if="shown.length === 0"
      data-test="publications-none"
      class="rdp-topic-map__publications-state"
    >
      {{
        press
          ? t('topic-map.publications.none-press', { press }, locale)
          : t('topic-map.publications.none', { word: said }, locale)
      }}
    </p>
    <template v-else>
      <div class="rdp-topic-map__publications-said">
        <p data-test="publications-tally" class="rdp-topic-map__publications-state">
          {{
            holder
              ? t('topic-map.publications.tally-held', { count: tally, holder }, locale)
              : holdsMore
                ? t(
                    'topic-map.publications.tally-of',
                    { count: tally, held: held, word: said },
                    locale,
                  )
                : said
                  ? t('topic-map.publications.tally-said', { count: tally, word: said }, locale)
                  : t('topic-map.publications.tally', { count: tally }, locale)
          }}
        </p>
        <p
          v-if="waiting"
          data-test="publications-loading"
          class="rdp-topic-map__publications-loading"
          role="status"
        >
          <span class="rdp-topic-map__publications-bar" aria-hidden="true"></span>
          <span>{{ t('topic-map.publications.pending', {}, locale) }}</span>
        </p>
      </div>
      <ol
        :id="listId"
        data-test="publications"
        class="rdp-topic-map__publications"
        :aria-busy="pending ? 'true' : 'false'"
      >
        <li v-for="card in shown" :key="card.id" class="rdp-topic-map__publication">
          <BlueskyPostCard :post="card" :locale="locale" />
        </li>
      </ol>
      <button
        v-if="others.length > 0 && !restShown"
        type="button"
        data-test="show-others"
        class="rdp-topic-map__publications-others-control"
        @click="restShown = true"
      >
        {{ t('topic-map.publications.others.show', { count: restTally }, locale) }}
      </button>
      <section
        v-if="restShown && others.length > 0"
        data-test="publications-others"
        class="rdp-topic-map__publications-rest"
      >
        <p class="rdp-topic-map__publications-state">
          {{ t('topic-map.publications.others.heading', { word: said }, locale) }}
        </p>
        <ol class="rdp-topic-map__publications">
          <li v-for="card in others" :key="card.id" class="rdp-topic-map__publication">
            <BlueskyPostCard :post="card" :locale="locale" />
          </li>
        </ol>
      </section>
    </template>
  </template>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { t, type Locale, getLocale } from '../utils/i18n';
import { formatCount } from '../utils/intl';
import { noticedWait } from '../utils/noticed-wait';
import { partitionByWords } from '../utils/publications-by-words';
import BlueskyPostCard, { type BlueskyPost } from './BlueskyPostCard.vue';

const props = defineProps<{
  listId?: string;
  cards: BlueskyPost[];
  // The keyword, and the words it goes by. A publication is listed here only
  // if it says one of them: the group an article was filed in is how the map
  // is drawn, not a promise about its words.
  words?: string[];
  // Where a press opened the list, only what that press published is listed,
  // whatever words it used.
  press?: string;
  // When a holder is opened, every title it holds: the list keeps what any
  // of them published, rather than one of them.
  presses?: string[];
  // The holder those titles belong to, where a holder is what was opened.
  holder?: string;
  pending?: boolean;
  // The year the review walks, named so an empty panel can say which year.
  year?: number;
  // What the keyword's circle counts, where that is not this list's length.
  attributed?: number;
  // The request failed, as against came back empty.
  failed?: boolean;
  // A press asked for this list; pointing alone does not.
  asked?: boolean;
  locale?: Locale;
}>();

const emit = defineEmits<{ again: [] }>();

const shown = computed(() => {
  if (props.presses && props.presses.length > 0) {
    const theirs = new Set(props.presses);

    return props.cards.filter((card) => theirs.has(card.authorHandle));
  }
  if (props.press) return props.cards.filter((card) => card.authorHandle === props.press);
  if ((props.words ?? []).length === 0) return props.cards;
  return partitionByWords(props.cards, props.words ?? []).named;
});

const said = computed(() => (props.words ?? [])[0] ?? '');

const tally = computed(() => formatCount(shown.value.length, props.locale ?? getLocale()));

const waiting = noticedWait(() => props.pending);

// Where the two counts differ, the panel states both.
const holdsMore = computed(
  () => (props.attributed ?? 0) > shown.value.length && said.value.length > 0,
);

const held = computed(() => formatCount(props.attributed ?? 0, props.locale ?? getLocale()));

// The rest of the cluster: filed under the subject by what they are about,
// never by the word. Listed on request, so the panel still opens on what the
// reader pressed for.
const others = computed(() => {
  if (props.press) return [];
  if ((props.words ?? []).length === 0) return [];
  return partitionByWords(props.cards, props.words ?? []).others;
});

const restShown = ref(false);
const restTally = computed(() => formatCount(others.value.length, props.locale ?? getLocale()));

watch(
  () => [props.cards, props.words, props.press] as const,
  () => {
    restShown.value = false;
  },
);
</script>
