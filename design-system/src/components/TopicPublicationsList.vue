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
        v-if="waiting"
        data-test="publications-loading"
        class="rdp-topic-map__publications-loading"
        role="status"
      >
        <span class="rdp-topic-map__publications-bar" aria-hidden="true"></span>
        {{ t('topic-map.publications.pending', {}, locale) }}
      </p>
      <ol
        :id="listId"
        :key="batch"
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
import { computed, onBeforeUnmount, ref, watch } from 'vue';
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
  if (props.press) return props.cards.filter((card) => card.authorHandle === props.press);
  if ((props.words ?? []).length === 0) return props.cards;
  return partitionByWords(props.cards, props.words ?? []).named;
});

const said = computed(() => (props.words ?? [])[0] ?? '');

const tally = computed(() => formatCount(shown.value.length, props.locale ?? 'fr-FR'));

// What the list on screen holds, named so that another list comes in as an
// element of its own and the stylesheet can fade it in.
const batch = computed(
  () => `${shown.value.length}-${shown.value[0]?.id ?? ''}-${shown.value.at(-1)?.id ?? ''}`,
);

// A wait is worth saying only once a reader would notice it; under this, the
// bar appears and goes before it can be read, which is the flicker itself.
const NOTICED = 300;

const waiting = ref(false);
let counting: ReturnType<typeof setTimeout> | undefined;

const stopCounting = (): void => {
  if (counting === undefined) return;
  clearTimeout(counting);
  counting = undefined;
};

watch(
  () => props.pending,
  (now) => {
    stopCounting();
    if (!now) {
      waiting.value = false;
      return;
    }
    counting = setTimeout(() => {
      waiting.value = true;
      counting = undefined;
    }, NOTICED);
  },
  { immediate: true },
);

onBeforeUnmount(stopCounting);

// Where the two counts differ, the panel states both.
const holdsMore = computed(
  () => (props.attributed ?? 0) > shown.value.length && said.value.length > 0,
);

const held = computed(() => formatCount(props.attributed ?? 0, props.locale ?? 'fr-FR'));
</script>
