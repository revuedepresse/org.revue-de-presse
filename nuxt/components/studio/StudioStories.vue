<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import BlueskyPostCard, { type BlueskyPost } from '@design-system/components/BlueskyPostCard.vue';
import { formatDate } from '@design-system/utils/intl';
import { cardsOfDay, type HighlightsAnswer } from '~/composables/useHighlights';
import { composerFor, type Story, type StudioList } from '~/utils/studio';

const props = defineProps<{ stories: Story[]; list: StudioList; outlet: (handle: string) => string }>();
const { language, w } = useStudio();
const { illustrationsBaseUrl, resizesPictures } = useRuntimeConfig().public;

const locale = computed(() => (language.value === 'fr' ? 'fr-FR' : 'en-GB'));
const days = computed(() => [...new Set(props.stories.map(({ day }) => day))]);
const noon = (day: string): Date => new Date(`${day}T12:00:00Z`);

// The cards of the site's own page for that day, by the address of their post.
// A day that could not be read stays empty, and its stories are still told.
const read = ref(new Map<string, Map<string, BlueskyPost>>());
const waiting = ref(false);

async function cardsOf(day: string, list: StudioList): Promise<Map<string, BlueskyPost>> {
  const said = await $fetch<HighlightsAnswer>('/api/highlights', { query: { startDate: day, endDate: day, list } }).catch(() => null);

  return new Map(cardsOfDay(said, day, String(illustrationsBaseUrl ?? ''), resizesPictures === true).map((card) => [card.publicationUrl ?? '', card]));
}

let latest = 0;
watch(
  [days, () => props.list],
  async ([wanted, list], [, before]) => {
    const asked = (latest += 1);
    const kept = list === before ? read.value : new Map<string, Map<string, BlueskyPost>>();
    waiting.value = wanted.some((day) => !kept.has(day));
    const found = await Promise.all(wanted.map(async (day) => [day, kept.get(day) ?? (await cardsOf(day, list))] as const));
    if (asked !== latest) return;
    read.value = new Map(found);
    waiting.value = false;
  },
  { immediate: true },
);

const told = (story: Story): BlueskyPost => ({
  id: story.url,
  authorName: props.outlet(story.outlet),
  authorHandle: story.outlet,
  body: story.headline ?? '',
  publishedAt: noon(story.day),
  dayOnly: true,
  metrics: { replies: 0, reposts: 0, likes: 0 },
  publicationUrl: story.url,
});

const groups = computed(() =>
  days.value.map((day) => ({
    day,
    cards: props.stories
      .filter((story) => story.day === day)
      .map((story) => {
        const card = read.value.get(day)?.get(story.url);

        return { story, card: card ?? told(story), isWhole: card !== undefined };
      }),
  })),
);
</script>

<template>
  <p v-if="waiting" role="status" class="studio-hint">{{ w('loading') }}</p>
  <template v-else>
    <section v-for="{ day, cards } in groups" :key="day" :aria-labelledby="`studio-day-${day}`">
      <h3 :id="`studio-day-${day}`">{{ formatDate(noon(day), 'longDay', locale) }} ({{ cards.length }})</h3>
      <ol class="studio-stories">
        <li v-for="{ story, card, isWhole } in cards" :key="story.url">
          <BlueskyPostCard :post="card" :locale="locale" :hide-metrics="!isWhole" />
          <a class="studio-comment" :href="composerFor(story)" target="_blank" rel="noopener noreferrer">{{ w('comment') }}<span class="studio-unseen"> ({{ outlet(story.outlet) }})</span></a>
        </li>
      </ol>
    </section>
  </template>
</template>
