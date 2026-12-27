<template>
  <aside class="rdp-topic-map__reading" data-test="reading" :aria-label="t('topic-map.reading', {}, locale)">
    <p v-if="!at" class="rdp-topic-map__reading-hint">
      {{ t('topic-map.reading.hint', {}, locale) }}
    </p>
    <template v-else>
      <p class="rdp-topic-map__reading-name">{{ at.name }}</p>
      <p class="rdp-topic-map__reading-tally">
        {{ t('topic-map.dot-tally', { articles: count(at.articles) }, locale) }}
      </p>
      <ul v-if="at.keywords.length > 0" class="rdp-topic-map__keywords">
        <li v-for="word in at.keywords" :key="word">
          <button
            type="button"
            data-test="keyword"
            class="rdp-topic-map__keyword"
            :aria-expanded="open ? 'true' : 'false'"
            @click="emit('open')"
          >
            {{ word }}
          </button>
        </li>
      </ul>
      <p v-if="at.about" class="rdp-topic-map__reading-about">{{ at.about }}</p>
      <TopicPublicationsList
        v-if="open || pending"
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
import { formatCount } from '../utils/intl';
import TopicPublicationsList from './TopicPublicationsList.vue';
import type { BlueskyPost } from './BlueskyPostCard.vue';

const props = defineProps<{
  // What the reader last pointed at: a subject with its keywords, or a title
  // with the subjects it stands among.
  at?: { name: string; articles: number; keywords: string[]; about: string };
  cards?: BlueskyPost[];
  open?: boolean;
  pending?: boolean;
  locale?: Locale;
}>();

const emit = defineEmits<{ open: [] }>();

const cards = computed(() => props.cards ?? []);
const count = (n: number): string => formatCount(n, props.locale ?? 'fr-FR');
</script>
