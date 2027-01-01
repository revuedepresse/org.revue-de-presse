<script setup lang="ts">
import { addressOfOpened } from '~/utils/opened-in-address';
import { subjectsHeldBy } from '@design-system/utils/holder-marks';
import { queryBesideReview } from '~/utils/review-addresses';
import TopicMapPlot from '@design-system/components/TopicMapPlot.vue';
import TopicMapTable from '@design-system/components/TopicMapTable.vue';
import ChoiceBar from '@design-system/components/ChoiceBar.vue';
import { t } from '@design-system/utils/i18n';
import { reviewLabelOf } from '~/utils/publisher-lists';
import { listOfReviewAt } from '~/utils/year-review-read';
import { listsOfferedOnReview } from '~/utils/year-review-editions';
import { yearReviewFromParam } from '~/utils/year-reviews';
import type { TopicMapArtifact } from '~/utils/topic-map-artifact';
import { topicMapViewModel } from '~/utils/topic-map-view-model';
import { publicationCards } from '~/utils/topic-publications-view-model';
import { latestAsked } from '~/utils/latest-answer';
import type { PublicationRecord } from '~/utils/topic-publications';
import type { BlueskyPost } from '@design-system/components/BlueskyPostCard.vue';
import { resolveLayoutEngine, selectLayoutEngineKind } from '~/utils/composition/layout';
import type { LayoutEngine } from '@design-system/utils/ports/layout';

const props = defineProps<{ part: 'plot' | 'table' }>();

const route = useRoute();
const { address, pathWith, go } = useReviewAddress();
const drawing = useMapDrawing();
const runtimeConfig = useRuntimeConfig();
// The engine keeps its identity; only the latest query selection may install it.
const layoutEngine = shallowRef<LayoutEngine | undefined>(undefined);
const layoutAsked = latestAsked();

const selectLayoutEngine = async (): Promise<void> => {
  const asked = layoutAsked.ask();
  if (props.part !== 'plot') {
    layoutEngine.value = undefined;
    return;
  }

  const kind = selectLayoutEngineKind(
    route.query.layoutEngine,
    runtimeConfig.public.layoutEngine,
  );
  const selected = await resolveLayoutEngine(kind);
  if (layoutAsked.isLatest(asked)) layoutEngine.value = selected;
};

await selectLayoutEngine();
watch(() => [props.part, route.query.layoutEngine], selectLayoutEngine);

const variant = computed(() => {
  const year = yearReviewFromParam(route.params.year);
  if (year === undefined) return undefined;
  return { year, list: listOfReviewAt(route.path, route.query.liste) };
});

// Asked for by address, with the list in the address: one stored answer per
// list, and the question is re-read from the page a reader is on. Under one
// key, with the list taken from a computed, a page left behind by the year
// switch kept answering for the list it was built with.
const listAsked = computed(() => variant.value?.list);

const { data: topics, status: topicsStatus } = await useFetch<TopicMapArtifact | null>(
  '/api/revue-de-l-annee/carte',
  {
    query: { liste: listAsked },
    default: () => null,
    // The drawing and the table are two of these shells reading one map:
    // the second to ask waits on the first's answer rather than sending the
    // same question again and painting the table twice.
    dedupe: 'defer',
    // A map that cannot be fetched leaves the page standing with what it
    // has; the panel says so.
    onResponseError: () => undefined,
  },
);

useReviewReading(topics);

const held = useReviewHeld();
watch(
  topics,
  (map) => {
    if (map) held.value = map;
  },
  { immediate: true },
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
// A failed request, as against an answer that holds nothing.
const failed = ref(false);
// What was last asked for, which is what "try again" asks for.
const lastAsked = ref<{ key: string; subjects: number[]; cell?: string } | undefined>(undefined);
// Only the request last asked for may write the list or end the wait.
const asking = latestAsked();

const illustrationsBase = useRuntimeConfig().public.illustrationsBaseUrl;

// What is open belongs in the address: a reading is a thing a reader
// sends to someone, and until now only the tab and the list survived being
// copied out of the bar. A keyword travels as its word rather than the
// number this drawing gave it.
const labelOfSubject = (id: number): string | undefined =>
  model.value?.rows.find((row) => row.id === id)?.label;

const writeOpened = (key: string): void => {
  const label = key.startsWith('sujet-')
    ? labelOfSubject(Number(key.slice('sujet-'.length)))
    : undefined;

  if (key.startsWith('sujet-') && label === undefined) return;

  const said = addressOfOpened({ key, label: label ?? '' });
  if (said !== undefined) go({ opened: said });
};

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
  // What is on screen stays on screen, under its own name, until the next
  // answer is in: the name and the list it names change together.
  failed.value = false;
  lastAsked.value = { key, subjects, cell };
  pending.value = true;
  // The page is served with the wait on it; the reader's browser asks.
  if (import.meta.server) return;
  const asked = asking.ask();
  try {
    const answer = await $fetch<{ posts: PublicationRecord[] }>(
      '/api/revue-de-l-annee/carte/publications',
      { query: { liste: variant.value.list, sujets: subjects.join(',') } },
    );
    if (!asking.isLatest(asked)) return;
    writeOpened(key);
    opened.value = {
      key,
      posts: publicationCards(answer.posts, only.value, illustrationsBase),
    };
  } catch {
    if (!asking.isLatest(asked)) return;
    // Not an empty year: a question that got no answer.
    failed.value = true;
  } finally {
    if (asking.isLatest(asked)) pending.value = false;
  }
};

// Clears what is open first: the early return above would otherwise read a
// second ask for the same key as a press on something already open.
const askAgain = async (): Promise<void> => {
  const again = lastAsked.value;
  if (!again) return;
  // A second ask for the key already open would be read as a press on what
  // is open and return early.
  if (opened.value?.key === again.key) opened.value = undefined;
  await openSubject(again);
};

const listLegend = 'Liste lue';

const chosenList = computed(() => listOfReviewAt(route.path, route.query.liste));

// The list is read from the address, as it is everywhere else on the site, so
// a reader who picks one can send the page to someone and have them land on
// the same reading. Both tabs read the same address, so they never disagree.
// Only this edition's lists: the US list is a review of its own, reached by
// the edition switch, not a filter of this one. An edition with a single
// list offers no chooser at all.
const listChoices = listsOfferedOnReview(chosenList.value).map((id) => ({
  key: id,
  label: reviewLabelOf(id),
  hint: t(`topic-map.list.${id}.hint`),
  short: t(`topic-map.list.${id}.short`),
}));
const chooseList = (id: string): void => {
  const list = listsOfferedOnReview(chosenList.value).find((offered) => offered === id);
  if (list !== undefined) go({ list });
};

// An address that names something open opens it, once the map it refers to
// has been drawn: a link to a reading is only a link if it arrives at one.
// Only on arrival. Changing the list draws a new map, and re-reading the
// address then would open a second reading beside the one the list change
// is already asking for again.
const arrived = ref(false);

const openFromAddress = async (): Promise<void> => {
  const said = address.value?.opened;

  if (said === undefined || !model.value || arrived.value) return;

  // Both parts are mounted at once and both can read the address. Only the
  // one the address's tab shows may act on it.
  if (partAddressed(address.value?.tab) !== props.part) return;

  arrived.value = true;

  if (said.kind === 'sujet') {
    const row = model.value.rows.find((one) => one.label === said.name);

    if (row !== undefined) await openSubject({ key: `sujet-${row.id}`, subjects: [row.id] });

    return;
  }

  if (said.kind === 'presse') {
    const subjects = model.value.ties
      .filter((tie) => tie.handle === said.name)
      .map((tie) => tie.to);

    if (subjects.length > 0) {
      await openSubject({ key: `presse-${said.name}`, subjects: [...new Set(subjects)] });
    }

    return;
  }

  const subjects = subjectsHeldBy(model.value.holders ?? [], model.value.ties, said.name);

  if (subjects.length > 0) await openSubject({ key: `detenteur-${said.name}`, subjects });
};

watch(model, openFromAddress, { immediate: true });

// Back and Forward name another reading, or none: what is open follows.
const keyInAddress = computed((): string | undefined => {
  const said = address.value?.opened;
  if (said === undefined) return undefined;
  if (said.kind !== 'sujet') return `${said.kind}-${said.name}`;

  const row = model.value?.rows.find((one) => one.label === said.name);
  return row === undefined ? undefined : `sujet-${row.id}`;
});

watch(
  () => address.value?.opened,
  async (said, was) => {
    if (said?.kind === was?.kind && said?.name === was?.name) return;
    if (partAddressed(address.value?.tab) !== props.part) return;
    if (said === undefined) {
      asking.ask();
      pending.value = false;
      lastAsked.value = undefined;
      opened.value = undefined;
    } else if (keyInAddress.value !== lastAsked.value?.key) {
      arrived.value = false;
      await openFromAddress();
    }
  },
);

// The list filters the open keyword's publications too, so what is open is
// asked for again. The year is a page of its own and needs no such watch.
watch(chosenList, async () => {
  if (lastAsked.value === undefined) return;
  await askAgain();
});

const caption = computed(() => {
  const data = topics.value;
  if (!data) return '';
  const read = only.value === undefined ? `${data.years[0]} / ${data.years[1]}` : String(only.value);
  return t('topic-map.caption', { read });
});
// Where a subject picked on the map is read in full: the subjects reading,
// with the rest of the address kept so the list and the year survive the move.
const subjectsAt = computed((): string => {
  const beside = new URLSearchParams(
    Object.entries(queryBesideReview(route.query)).filter(
      (entry): entry is [string, string] => typeof entry[1] === 'string',
    ),
  ).toString();

  return `${pathWith({ tab: 'sujets' }) ?? route.path}${beside === '' ? '' : `?${beside}`}`;
});

</script>

<template>
  <div v-if="listChoices.length > 1" class="rdp-topic-map__controls">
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
    :engine="layoutEngine"
    figure-id="carte-des-sujets"
    :caption="caption"
    :articles="model.articles"
    :regions="model.regions"
    :dots="model.dots"
    :links="model.links"
    :marks="model.marks"
    :ties="model.ties"
    :holders="model.holders"
    :families="model.groups"
    :publications="opened"
    :pending="pending"
    :asking="lastAsked?.key"
    :year="only"
    :failed="failed"
    :subjects-at="subjectsAt"
    :arrangement="drawing.arrangement"
    :holding="drawing.holding"
    @arrange="(arrangement) => go({ arrangement })"
    @holding="(holding) => go({ holding })"
    @open="openSubject"
    @again="askAgain"
  />
  <TopicMapTable
    v-else-if="!!model"
    figure-id="carte-des-sujets"
    :reloading="topicsStatus === 'pending'"
    :caption="caption"
    :years="model.years"
    :only="only"
    :rows="model.rows"
    :publications="opened"
    :pending="pending"
    :year="only"
    :failed="failed"
    :holders="model.holders"
    :ties="model.ties"
    @open="openSubject"
    @again="askAgain"
  />
</template>
