<template>
  <p
    v-if="pending && cards.length === 0"
    data-test="publications-pending"
    class="rdp-topic-map__publications-state"
  >
    {{ t('topic-map.publications.pending', {}, locale) }}
  </p>
  <template v-else-if="cards.length > 0">
    <p data-test="publications-tally" class="rdp-topic-map__publications-state">
      {{ t('topic-map.publications.tally', { count: tally }, locale) }}
    </p>
    <ol :id="listId" data-test="publications" class="rdp-topic-map__publications">
      <li v-for="card in first" :key="card.id" class="rdp-topic-map__publication">
        <BlueskyPostCard :post="card" :locale="locale" />
      </li>
    </ol>
    <template v-if="rest.length > 0">
      <p data-test="publications-others" class="rdp-topic-map__publications-state">
        {{ t('topic-map.publications.others', { word: said }, locale) }}
      </p>
      <ol data-test="publications-rest" class="rdp-topic-map__publications">
        <li v-for="card in rest" :key="card.id" class="rdp-topic-map__publication">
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
  // The words the subject goes by. Those publications that say one of them
  // are read first; the rest follow, said to be the subject's neighbours.
  words?: string[];
  pending?: boolean;
  locale?: Locale;
}>();

const split = computed(() => partitionByWords(props.cards, props.words ?? []));

const first = computed(() => (split.value.named.length > 0 ? split.value.named : props.cards));

const rest = computed(() => (split.value.named.length > 0 ? split.value.others : []));

const said = computed(() => (props.words ?? [])[0] ?? '');

const tally = computed(() => formatCount(props.cards.length, props.locale ?? 'fr-FR'));
</script>
