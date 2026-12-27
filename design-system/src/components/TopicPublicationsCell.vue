<template>
  <td data-test="publications-cell" :colspan="colspan">
    <TopicPublicationsList
      :list-id="listId"
      :cards="cards"
      :words="words"
      :pending="pending"
      :locale="locale"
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
  locale?: Locale;
}>();
</script>
