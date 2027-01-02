<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { BlueskyPost } from '@design-system/components/BlueskyPostCard.vue';
import { formatDate } from '@design-system/utils/intl';
import StudioPick from '~/components/studio/StudioPick.vue';
import { cardsOfDay, type HighlightsAnswer } from '~/composables/useHighlights';
import { composerFor, type OwnPost, type Story, type StudioList } from '~/utils/studio';

const props = defineProps<{
  stories: Story[];
  list: StudioList;
  outlet: (handle: string) => string;
  posts: OwnPost[];
  chosen: OwnPost[];
  asked: Map<string, 'wanted' | 'added'>;
  refused: string | null;
  waits: boolean;
}>();
const emit = defineEmits<{ pick: [post: OwnPost]; want: [story: Story] }>();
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
    read.value = kept;
    waiting.value = wanted.some((day) => !kept.has(day));
    const found = await Promise.all(wanted.map(async (day) => [day, kept.get(day) ?? (await cardsOf(day, list))] as const));
    if (asked !== latest) return;
    read.value = new Map(found);
    waiting.value = false;
  },
  { immediate: true },
);

const among = (posts: OwnPost[], story: Story): OwnPost[] => posts.filter((post) => post.story.url === story.url);
const isPicked = (story: Story): boolean => among(props.chosen, story).length > 0;
const isTicked = (story: Story): boolean => isPicked(story) || props.asked.get(story.url) === 'wanted';
const noticeOf = (story: Story): string | undefined => {
  const own = among(props.posts, story)[0];
  if (own && own.uri === props.refused) return w('refused');
  const asked = props.asked.get(story.url);

  return asked && w(asked);
};

// A story stands for the post its reader wrote about it, which is what a
// video may hold. Until there is one, it is asked for.
function pick(story: Story): void {
  if (among(props.posts, story).length === 0) return emit('want', story);
  const picked = among(props.chosen, story);
  for (const post of picked.length > 0 ? picked : among(props.posts, story).slice(0, 1)) emit('pick', post);
}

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
  days.value.filter((day) => read.value.has(day)).map((day) => ({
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
  <p id="studio-pick-hint" class="studio-hint">{{ w('pickHint') }}</p>
  <section v-for="{ day, cards } in groups" :key="day" :aria-labelledby="`studio-day-${day}`">
    <h3 :id="`studio-day-${day}`">{{ formatDate(noon(day), 'longDay', locale) }} ({{ cards.length }})</h3>
    <ol class="studio-picks studio-stories">
      <StudioPick
        v-for="{ story, card, isWhole } in cards"
        :key="story.url"
        :post="card"
        :locale="locale"
        :title="outlet(story.outlet)"
        :note="story.headline ?? card.body"
        :label="w('pickMine', { outlet: outlet(story.outlet) })"
        :checked="isTicked(story)"
        :disabled="waits"
        :notice="noticeOf(story)"
        described-by="studio-pick-hint"
        :hide-metrics="!isWhole"
        @pick="pick(story)"
      >
        <a class="studio-comment" :href="composerFor(story)" target="_blank" rel="noopener noreferrer">{{ w('comment') }}<span class="studio-unseen"> ({{ outlet(story.outlet) }})</span></a>
      </StudioPick>
    </ol>
  </section>
  <p v-if="waiting" role="status" class="studio-hint studio-loading">{{ w('loading') }}</p>
</template>
