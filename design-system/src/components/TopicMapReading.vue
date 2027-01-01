<template>
  <aside
    ref="panel"
    class="rdp-topic-map__reading"
    :class="{
      'rdp-topic-map__reading--open': listing,
      'rdp-topic-map__reading--awaited': awaited,
      'rdp-topic-map__reading--settling': awaited || settling,
    }"
    v-bind="listing && at?.articles ? { style: { '--expected': at.articles } } : {}"
    data-test="reading"
    :aria-label="t('topic-map.reading', {}, locale)"
  >
    <!-- Still laid out behind a name: the panel keeps one height. -->
    <p
      v-if="!listing"
      class="rdp-topic-map__reading-hint"
      :class="{ 'rdp-topic-map__reading-hint--behind': at }"
    >
      {{ t('topic-map.reading.hint', {}, locale) }}
    </p>
    <template v-if="at">
      <p :key="at.name" class="rdp-topic-map__reading-name">
        <SourceName v-if="press" :handle="press" />
        <a
          v-else-if="holderPage"
          data-test="holder-page"
          class="rdp-topic-map__reading-word"
          :href="holderPage"
          rel="noreferrer nofollow noopener"
          target="_blank"
          >{{ at.name }}</a
        >
        <a
          v-else-if="subjectAt"
          data-test="subject-elsewhere"
          class="rdp-topic-map__reading-word"
          :href="subjectAt"
          >{{ at.name }}</a
        >
        <span v-else class="rdp-topic-map__reading-word">{{ at.name }}</span>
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
        :presses="presses"
        :holder="holder"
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
import { t, type Locale, getLocale } from '../utils/i18n';
import SourceName from './SourceName.vue';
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
  // Several titles at once, as when a holder is opened: the list keeps what
  // any of them published.
  presses?: string[];
  // Named when a holder is what was opened, so the list can say the titles
  // are its rather than that they say its name.
  holder?: string;
  // Where a reader may read about that holder, when a page was matched.
  holderPage?: string;
  // Where this subject is read in full, in the subjects reading.
  subjectAt?: string;
  // The id of the drawing, so a reader deep in a list can go back to it.
  backTo?: string;
  // Passed through to the list, which says what happened.
  asked?: boolean;
  year?: number;
  failed?: boolean;
  locale?: Locale;
}>();

const cards = computed(() => props.cards ?? []);

/** A list is on screen, or on its way there. */
const listing = computed(
  () => props.at !== undefined && (props.pending || cards.value.length > 0),
);

/** A list is on its way, with none on screen. */
const awaited = computed(() => listing.value && cards.value.length === 0);

// Cards out of view stand at a guessed height until the browser draws the
// ones near the reader, a frame after they land.
const FRAMES = 3;
const settling = ref(false);

watch(awaited, (now, before) => {
  settling.value = before && !now;
  if (!settling.value) return;
  let left = FRAMES;
  const step = (): void => {
    left -= 1;
    if (left > 0) requestAnimationFrame(step);
    else settling.value = false;
  };
  requestAnimationFrame(step);
});

// The panel holds the height it had while the next list is fetched.
const panel = ref<HTMLElement | null>(null);

// Handed over as a custom property: the rule stays in the stylesheet and the
// served markup carries no style of its own.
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

const tally = computed(() => formatExactCount(props.at?.articles ?? 0, props.locale ?? getLocale()));

// The words the list is matched on. A node whose keywords the record did not
// keep is matched on its own name, never on nothing: a list matched on
// nothing holds whatever the page sent back.
const said = computed(() => {
  // A press is read by what it published, not by a word it must also say,
  // and a holder by what the titles it holds published.
  if (props.press) return [];
  if (props.presses && props.presses.length > 0) return [];
  const given = (props.words ?? []).filter((word) => word.trim() !== '');
  if (given.length > 0) return given;
  const at = props.at;
  if (!at) return [];
  return [at.name, ...at.keywords].filter((word) => word.trim() !== '');
});
</script>
