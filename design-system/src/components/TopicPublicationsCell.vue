<template>
  <td
    data-test="publications-cell"
    :colspan="colspan"
    :class="{ 'rdp-topic-map__cell--open': pending || cards.length > 0 }"
    v-bind="expected === undefined ? {} : { style: { '--expected': expected } }"
  >
    <p v-if="press" class="rdp-topic-map__cell-source">
      <SourceName :handle="press" />
    </p>
    <TopicPublicationsList
      :list-id="listId"
      :cards="cards"
      :words="words"
      :pending="pending"
      :asked="true"
      :year="year"
      :failed="failed"
      :attributed="attributed"
      :press="press"
      :presses="presses"
      :holder="holder"
      :locale="locale"
      @again="emit('again')"
    />
  </td>
</template>

<script setup lang="ts">
import type { Locale } from '../utils/i18n';
import SourceName from './SourceName.vue';
import TopicPublicationsList from './TopicPublicationsList.vue';
import type { BlueskyPost } from './BlueskyPostCard.vue';

defineProps<{
  listId: string;
  colspan: number;
  cards: BlueskyPost[];
  words?: string[];
  pending?: boolean;
  // A row opens its own list, so the cell is only ever drawn once a press has
  // asked for one. The year it walks and a request that failed travel with it.
  year?: number;
  failed?: boolean;
  attributed?: number;
  /** How many publications the row says it holds, to keep them room. */
  expected?: number;
  // Set where a face opened the list: whose publications these are.
  press?: string;
  // Set where a holder opened the list: all the titles it holds, and its name.
  presses?: string[];
  holder?: string;
  locale?: Locale;
}>();

const emit = defineEmits<{ again: [] }>();
</script>
