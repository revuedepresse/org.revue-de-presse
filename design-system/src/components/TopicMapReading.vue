<template>
  <aside class="rdp-topic-map__reading" data-test="reading" :aria-label="t('topic-map.reading', {}, locale)">
    <p v-if="!at" class="rdp-topic-map__reading-hint">
      {{ t('topic-map.reading.hint', {}, locale) }}
    </p>
    <template v-else>
      <p class="rdp-topic-map__reading-name">{{ at.name }}</p>
      <TopicPublicationsList
        :cards="cards"
        :words="[at.name, ...at.keywords]"
        :pending="pending"
        :locale="locale"
      />
    </template>
  </aside>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { t, type Locale } from '../utils/i18n';
import TopicPublicationsList from './TopicPublicationsList.vue';
import type { BlueskyPost } from './BlueskyPostCard.vue';

const props = defineProps<{
  // What the reader last pointed at: a subject with the words it goes by, or
  // a title with the subjects it stands among.
  at?: { name: string; articles: number; keywords: string[]; about: string };
  cards?: BlueskyPost[];
  open?: boolean;
  pending?: boolean;
  locale?: Locale;
}>();

const cards = computed(() => props.cards ?? []);
</script>
