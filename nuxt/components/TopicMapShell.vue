<script setup lang="ts">
import TopicMapPlot from '@design-system/components/TopicMapPlot.vue';
import TopicMapTable from '@design-system/components/TopicMapTable.vue';
import YearFilter from '@design-system/components/YearFilter.vue';
import { publisherListFromQuery } from '~/utils/publisher-lists';
import { yearReviewFromParam } from '~/utils/year-reviews';
import type { TopicMapArtifact } from '~/utils/topic-map-artifact';
import { topicMapViewModel } from '~/utils/topic-map-view-model';
import { publicationCards } from '~/utils/topic-publications-view-model';
import type { PublicationRecord } from '~/utils/topic-publications';
import type { BlueskyPost } from '@design-system/components/BlueskyPostCard.vue';

const props = defineProps<{ part: 'plot' | 'table' }>();

const route = useRoute();

const variant = computed(() => {
  const year = yearReviewFromParam(route.params.year);
  if (year === undefined) return undefined;
  return { year, list: publisherListFromQuery(route.query.liste) };
});

const { data: topics } = await useAsyncData<TopicMapArtifact | null>(
  'year-review-topic-map',
  () => {
    if (!variant.value) return Promise.resolve(null);
    return $fetch<TopicMapArtifact>('/api/revue-de-l-annee/carte', {
      query: { liste: variant.value.list },
    }).catch(() => null);
  },
  { watch: [variant] },
);

// Which year the figure is reading, shared by the drawing and the table, so
// a reader who picks 2026 on one tab finds 2026 on the other.
const years = computed<number[]>(() => topics.value?.years ?? []);
const { only, playing, choose, play } = useYearFocus(() => years.value);

watch(years, (both) => {
  if (only.value !== undefined && !both.includes(only.value)) choose(undefined);
});

const model = computed(() => {
  const data = topics.value;
  const entry = data?.lists[0];
  if (!data || !entry) return undefined;
  return topicMapViewModel(entry.map, data.years, only.value ? { only: only.value } : {});
});

// What a reader opened, fetched when they open it: the whole subject, every
// article of it, from a file the page never downloads whole.
const opened = ref<{ region: number; posts: BlueskyPost[] } | undefined>(undefined);
const pending = ref(false);

const openSubject = async ({ region }: { region: number; cell: string }): Promise<void> => {
  if (opened.value?.region === region || !variant.value) return;
  pending.value = true;
  try {
    const answer = await $fetch<{ posts: PublicationRecord[] }>(
      '/api/revue-de-l-annee/carte/publications',
      { query: { liste: variant.value.list, sujet: region } },
    );
    opened.value = { region, posts: publicationCards(answer.posts) };
  } catch {
    opened.value = { region, posts: [] };
  } finally {
    pending.value = false;
  }
};

const legend = 'Année lue';

const caption = computed(() => {
  const data = topics.value;
  if (!data) return '';
  const read = only.value === undefined ? `${data.years[0]} / ${data.years[1]}` : String(only.value);
  return `Carte des sujets — ${read}`;
});
</script>

<template>
  <YearFilter
    v-if="!!model"
    :years="model.years"
    :only="only"
    :playing="playing"
    :legend="legend"
    @choose="choose"
    @play="play"
  />
  <TopicMapPlot
    v-if="!!model && props.part === 'plot'"
    figure-id="carte-des-sujets"
    :caption="caption"
    :articles="model.articles"
    :regions="model.regions"
    :dots="model.dots"
    :links="model.links"
    :marks="model.marks"
    :ties="model.ties"
    :families="model.groups"
  />
  <TopicMapTable
    v-else-if="!!model"
    figure-id="carte-des-sujets"
    :caption="caption"
    :years="model.years"
    :only="only"
    :rows="model.rows"
    :groups="model.groups"
    :publications="opened"
    :pending="pending"
    @open="openSubject"
  />
</template>
