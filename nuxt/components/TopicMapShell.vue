<script setup lang="ts">
import TopicMapPlot from '@design-system/components/TopicMapPlot.vue';
import TopicMapTable from '@design-system/components/TopicMapTable.vue';
import ChoiceBar from '@design-system/components/ChoiceBar.vue';
import { PUBLISHER_LISTS, publisherListFromQuery } from '~/utils/publisher-lists';
import { yearReviewFromParam } from '~/utils/year-reviews';
import type { TopicMapArtifact } from '~/utils/topic-map-artifact';
import { topicMapViewModel } from '~/utils/topic-map-view-model';
import { publicationCards } from '~/utils/topic-publications-view-model';
import { latestAsked } from '~/utils/latest-answer';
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

// The review of a year reads that year. The corpus holds the year before it
// as well, which the figures used to switch between; the switch is gone and
// the year is the one in the address.
const only = computed<number | undefined>(() => variant.value?.year);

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
// A request that came back with nothing of its own to say. Kept apart from an
// answer that holds nothing: one is worth asking again, the other is not.
const failed = ref(false);
// What was last asked for, so a reader who presses "try again" is asking for
// the same keyword rather than for whatever is under the pointer.
const lastAsked = ref<{ key: string; subjects: number[]; cell?: string } | undefined>(undefined);
// Which request the panel is waiting on: only the one a reader last asked
// for may write the list or end the wait.
const asking = latestAsked();

const openSubject = async ({
  key,
  subjects,
  cell,
}: {
  key: string;
  subjects: number[];
  cell?: string;
}): Promise<void> => {
  if (opened.value?.key === key || !variant.value || subjects.length === 0) return;
  // The keyword's name goes up at once; what is listed below it must be its
  // own. Holding the last keyword's publications there states a count that
  // belongs to something else until the answer lands.
  opened.value = undefined;
  failed.value = false;
  lastAsked.value = { key, subjects, cell };
  pending.value = true;
  const asked = asking.ask();
  try {
    const answer = await $fetch<{ posts: PublicationRecord[] }>(
      '/api/revue-de-l-annee/carte/publications',
      { query: { liste: variant.value.list, sujets: subjects.join(',') } },
    );
    if (!asking.isLatest(asked)) return;
    opened.value = { key, posts: publicationCards(answer.posts, only.value) };
  } catch {
    if (!asking.isLatest(asked)) return;
    // Not an empty year: a question that got no answer. Said as such, with
    // the way to ask it again.
    failed.value = true;
    opened.value = { key, posts: [] };
  } finally {
    if (asking.isLatest(asked)) pending.value = false;
  }
};

// Asking again for the keyword that failed, not for a new one: the early
// return above would otherwise take a second press for the same key as a
// press on something already open.
const askAgain = async (): Promise<void> => {
  const again = lastAsked.value;
  if (!again) return;
  opened.value = undefined;
  await openSubject(again);
};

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
  return `Carte des mots-clefs — ${read}`;
});
</script>

<template>
  <h2 v-if="!!model" class="rdp-topic-map__title">{{ caption }}</h2>
  <div v-if="!!model" class="rdp-topic-map__controls">
  <ChoiceBar
    class="rdp-topic-map__lists"
    :legend="listLegend"
    :chosen="chosenList"
    :choices="listChoices"
    @choose="chooseList"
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
    :year="only"
    :failed="failed"
    @open="openSubject"
    @again="askAgain"
  />
  <TopicMapTable
    v-else-if="!!model"
    figure-id="carte-des-sujets"
    :caption="caption"
    :years="model.years"
    :only="only"
    :rows="model.rows"
    :publications="opened"
    :pending="pending"
    :year="only"
    :failed="failed"
    @open="openSubject"
    @again="askAgain"
  />
</template>
