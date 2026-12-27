<template>
  <aside
    ref="panel"
    class="rdp-topic-map__reading"
    data-test="reading"
    :aria-label="t('topic-map.reading', {}, locale)"
  >
    <p v-if="!at" class="rdp-topic-map__reading-hint">
      {{ t('topic-map.reading.hint', {}, locale) }}
    </p>
    <template v-else>
      <p class="rdp-topic-map__reading-name">
        {{ at.name }}
        <span
          v-if="at.articles > 0 && cards.length === 0"
          class="rdp-topic-map__reading-tally"
          >{{ t('topic-map.publications.tally', { count: tally }, locale) }}</span
        >
      </p>
      <p v-if="backTo && cards.length > 0" class="rdp-topic-map__reading-back">
        <a data-test="back" class="rdp-topic-map__back" :href="`#${backTo}`">
          {{ t('topic-map.back', {}, locale) }}
        </a>
      </p>
      <TopicPublicationsList
        :cards="cards"
        :words="said"
        :press="press"
        :pending="pending"
        :asked="asked"
        :year="year"
        :failed="failed"
        :attributed="at.articles"
        :locale="locale"
        @again="emit('again')"
      />
    </template>
  </aside>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { formatExactCount } from '../utils/intl';
import { t, type Locale } from '../utils/i18n';
import TopicPublicationsList from './TopicPublicationsList.vue';
import type { BlueskyPost } from './BlueskyPostCard.vue';

const emit = defineEmits<{ again: [] }>();

const props = defineProps<{
  // What the reader last pointed at: a subject with the words it goes by, or
  // a title with the subjects it stands among.
  at?: { name: string; articles: number; keywords: string[]; about: string };
  cards?: BlueskyPost[];
  // The words the cards on screen were matched on, which stay with them
  // while the next node's travel.
  words?: string[];
  open?: boolean;
  pending?: boolean;
  // The press whose own publications are listed, where a face opened them.
  press?: string;
  // The id of the drawing, so a reader deep in a list can go back to it.
  backTo?: string;
  // A press asked for this keyword, the year the review walks, and whether
  // the answer never came: what the list needs to say what happened.
  asked?: boolean;
  year?: number;
  failed?: boolean;
  locale?: Locale;
}>();

const cards = computed(() => props.cards ?? []);

// The ground the panel stands on while the next list is fetched. Without it
// the panel falls to the height of one line the moment a keyword is pressed
// and springs back when the answer lands, which throws the page about under
// a reader who is holding their place in it.
const panel = ref<HTMLElement | null>(null);

// The measurement is handed to the stylesheet as a custom property, the way
// the week sparks hand it their height: the rule stays in the stylesheet and
// the served markup carries no style of its own.
watch(
  () => props.pending,
  (now, before) => {
    const standing = panel.value;
    if (!standing) return;
    if (now && !before) {
      standing.style.setProperty(
        '--reading-standing',
        `${Math.round(standing.getBoundingClientRect().height)}px`,
      );
      return;
    }
    if (!now) standing.style.removeProperty('--reading-standing');
  },
);

const tally = computed(() => formatExactCount(props.at?.articles ?? 0, props.locale ?? 'fr-FR'));

// The words the list is matched on. A node whose keywords the record did not
// keep is matched on its own name, never on nothing: a list matched on
// nothing holds whatever the page sent back.
const said = computed(() => {
  // A press is read by what it published, not by a word it must also say.
  if (props.press) return [];
  const given = (props.words ?? []).filter((word) => word.trim() !== '');
  if (given.length > 0) return given;
  const at = props.at;
  if (!at) return [];
  return [at.name, ...at.keywords].filter((word) => word.trim() !== '');
});
</script>
