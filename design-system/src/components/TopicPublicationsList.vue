<template>
  <p
    v-if="pending && cards.length === 0"
    data-test="publications-pending"
    class="rdp-topic-map__publications-state"
  >
    {{ t('topic-map.publications.pending', {}, locale) }}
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
        {{ t('topic-map.publications.tally', { count: tally }, locale) }}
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
  locale?: Locale;
}>();

const shown = computed(() => {
  if (props.press) return props.cards.filter((card) => card.authorHandle === props.press);
  if ((props.words ?? []).length === 0) return props.cards;
  return partitionByWords(props.cards, props.words ?? []).named;
});

const said = computed(() => (props.words ?? [])[0] ?? '');

const tally = computed(() => formatCount(shown.value.length, props.locale ?? 'fr-FR'));
</script>
