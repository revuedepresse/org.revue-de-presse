<template>
  <td :colspan="colspan">
    <p
      v-if="pending && cards.length === 0"
      data-test="publications-pending"
      class="rdp-topic-map__publications-state"
    >
      {{ t('topic-map.publications.pending') }}
    </p>
    <template v-else-if="cards.length > 0">
      <p data-test="publications-tally" class="rdp-topic-map__publications-state">
        {{ t('topic-map.publications.tally', { count: tally }) }}
      </p>
      <ol :id="listId" data-test="publications" class="rdp-topic-map__publications">
        <li v-for="card in cards" :key="card.id" class="rdp-topic-map__publication">
          <BlueskyPostCard :post="card" :locale="locale" />
        </li>
      </ol>
    </template>
  </td>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { t, type Locale } from '../utils/i18n';
import { formatCount } from '../utils/intl';
import BlueskyPostCard, { type BlueskyPost } from './BlueskyPostCard.vue';

const props = defineProps<{
  listId: string;
  colspan: number;
  cards: BlueskyPost[];
  pending?: boolean;
  locale?: Locale;
}>();

const tally = computed(() => formatCount(props.cards.length, props.locale ?? 'fr-FR'));
</script>
