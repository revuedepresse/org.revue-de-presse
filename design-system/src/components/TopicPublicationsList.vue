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
      {{ t('topic-map.publications.none', { word: said }, locale) }}
    </p>
    <template v-else>
      <p data-test="publications-tally" class="rdp-topic-map__publications-state">
        {{
          holdsMore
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
        v-if="pending"
        data-test="publications-loading"
        class="rdp-topic-map__publications-loading"
        role="status"
      >
        <span class="rdp-topic-map__publications-bar" aria-hidden="true"></span>
        {{ t('topic-map.publications.pending', {}, locale) }}
      </p>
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
    </template>
  </template>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { t, type Locale } from '../utils/i18n';
import { formatCount } from '../utils/intl';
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
  pending?: boolean;
  // The year the review walks. Named here so a panel with nothing in it can
  // say which year holds nothing, rather than saying nothing at all.
  year?: number;
  // What the keyword's circle counts. The two numbers answer different
  // questions — what is filed under the keyword, and what says it — so the
  // panel states both rather than letting them contradict each other.
  attributed?: number;
  // The request for this list came back with nothing of its own to say.
  failed?: boolean;
  // A press asked for this keyword's publications. Pointing at a circle names
  // and counts it without asking for anything, and an answer to a question
  // nobody put reads as a fault.
  asked?: boolean;
  locale?: Locale;
}>();

const emit = defineEmits<{ again: [] }>();

const shown = computed(() => {
  if (props.press) return props.cards.filter((card) => card.authorHandle === props.press);
  if ((props.words ?? []).length === 0) return props.cards;
  return partitionByWords(props.cards, props.words ?? []).named;
});

const said = computed(() => (props.words ?? [])[0] ?? '');

const tally = computed(() => formatCount(shown.value.length, props.locale ?? 'fr-FR'));

// The circle counts what is filed under the keyword; the list counts what
// says it. Where they differ the panel says both, so a reader pressing a
// circle of 44 is never handed 4 with no account of the rest.
const holdsMore = computed(
  () => (props.attributed ?? 0) > shown.value.length && said.value.length > 0,
);

const held = computed(() => formatCount(props.attributed ?? 0, props.locale ?? 'fr-FR'));
</script>
