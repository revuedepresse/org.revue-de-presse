<script setup lang="ts">
import TopicMapPlot from '@design-system/components/TopicMapPlot.vue';
import TopicMapTable from '@design-system/components/TopicMapTable.vue';
import YearFilter from '@design-system/components/YearFilter.vue';
import ChoiceBar from '@design-system/components/ChoiceBar.vue';
import { PUBLISHER_LISTS, publisherListFromQuery } from '~/utils/publisher-lists';
import { yearReviewFromParam } from '~/utils/year-reviews';
import type { TopicMapArtifact } from '~/utils/topic-map-artifact';
import { topicMapViewModel } from '~/utils/topic-map-view-model';
import { publicationCards } from '~/utils/topic-publications-view-model';
import type { PublicationRecord } from '~/utils/topic-publications';
import type { BlueskyPost } from '@design-system/components/BlueskyPostCard.vue';

const props = defineProps<{ part: 'plot' | 'table' }>();

const route = useRoute();
const router = useRouter();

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

// What a reader opened, fetched when they open it: every article of that
// subject, or of every subject the family gathers, from a file the page never
// downloads whole.
const opened = ref<{ key: string; posts: BlueskyPost[] } | undefined>(undefined);
const pending = ref(false);

const openSubject = async ({
  key,
  subjects,
}: {
  key: string;
  subjects: number[];
  cell?: string;
}): Promise<void> => {
  if (opened.value?.key === key || !variant.value || subjects.length === 0) return;
  pending.value = true;
  try {
    const answer = await $fetch<{ posts: PublicationRecord[] }>(
      '/api/revue-de-l-annee/carte/publications',
      { query: { liste: variant.value.list, sujets: subjects.join(',') } },
    );
    opened.value = { key, posts: publicationCards(answer.posts) };
  } catch {
    opened.value = { key, posts: [] };
  } finally {
    pending.value = false;
  }
};

const legend = 'Année lue';
const listLegend = 'Liste lue';

// The list is read from the address, as it is everywhere else on the site, so
// a reader who picks one can send the page to someone and have them land on
// the same reading. Both tabs read the same address, so they never disagree.
const listChoices = PUBLISHER_LISTS.map((list) => ({ key: list.id, label: list.label }));
const chosenList = computed(() => publisherListFromQuery(route.query.liste));

const chooseList = (id: string): void => {
  router.replace({ query: { ...route.query, liste: id } });
};

const caption = computed(() => {
  const data = topics.value;
  if (!data) return '';
  const read = only.value === undefined ? `${data.years[0]} / ${data.years[1]}` : String(only.value);
  return `Carte des sujets — ${read}`;
});
</script>

<template>
  <div v-if="!!model" class="rdp-topic-map__controls">
  <ChoiceBar
    class="rdp-topic-map__lists"
    :legend="listLegend"
    :chosen="chosenList"
    :choices="listChoices"
    @choose="chooseList"
  />
  <YearFilter
    :years="model.years"
    :only="only"
    :playing="playing"
    :legend="legend"
    @choose="choose"
    @play="play"
  />
  </div>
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
    :publications="opened"
    :pending="pending"
    @open="openSubject"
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
