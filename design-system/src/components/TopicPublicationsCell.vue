<template>
  <td data-test="publications-cell" :colspan="colspan">
    <TopicPublicationsList
      :list-id="listId"
      :cards="cards"
      :words="words"
      :pending="pending"
      :asked="true"
      :year="year"
      :failed="failed"
      :attributed="attributed"
      :locale="locale"
      @again="emit('again')"
    />
  </td>
</template>

<script setup lang="ts">
import type { Locale } from '../utils/i18n';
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
  locale?: Locale;
}>();

const emit = defineEmits<{ again: [] }>();
</script>
