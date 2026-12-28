<template>
  <div class="rdp-tabs">
    <div
      ref="list"
      class="rdp-tabs__list"
      role="tablist"
      :aria-label="label"
      :data-more-start="moreStart ? 'true' : 'false'"
      :data-more-end="moreEnd ? 'true' : 'false'"
    >
      <button
        v-for="(tab, index) in tabs"
        :id="`${idOf(tab.id)}-tab`"
        :key="tab.id"
        :ref="(element) => hold(element, index)"
        type="button"
        role="tab"
        class="rdp-tabs__tab"
        :aria-selected="tab.id === at ? 'true' : 'false'"
        :tabindex="tab.id === at ? 0 : -1"
        @click="at = tab.id"
        @keydown="onKey($event, index)"
      >
        {{ tab.label }}
      </button>
    </div>

    <div
      v-for="tab in tabs"
      :id="idOf(tab.id)"
      :key="tab.id"
      role="tabpanel"
      class="rdp-tabs__panel"
      :aria-labelledby="`${idOf(tab.id)}-tab`"
      :tabindex="tab.id === at ? 0 : undefined"
      :hidden.attr="tab.id === at ? undefined : 'until-found'"
      @beforematch="at = tab.id"
    >
      <slot :name="tab.id"></slot>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, nextTick, ref, watch } from 'vue';

type Tab = { id: string; label: string };

const props = withDefaults(
  defineProps<{
    label: string;
    tabs: Tab[];
    idPrefix?: string;
    // Given one, the page owns which tab is open — it holds it in the
    // address, so a reader can share the reading they are looking at.
    chosen?: string;
  }>(),
  { idPrefix: 'rdp-tabs' },
);

const emit = defineEmits<{ choose: [string] }>();

const held = ref(props.tabs[0]?.id ?? '');

const at = computed({
  get: () => props.chosen ?? held.value,
  set: (id: string) => {
    held.value = id;
    emit('choose', id);
  },
});

watch(
  () => props.chosen,
  (id) => {
    if (id !== undefined) held.value = id;
  },
);

const idOf = (id: string): string => `${props.idPrefix}-${id}`;

// The row is one tab stop: the arrow keys move within it, and selection
// follows focus, since every panel here is already loaded and showing one
// costs nothing.
const buttons = ref<HTMLButtonElement[]>([]);

const hold = (element: unknown, index: number): void => {
  if (element instanceof HTMLButtonElement) buttons.value[index] = element;
};

const move = (to: number): void => {
  const last = props.tabs.length - 1;
  const index = to < 0 ? last : to > last ? 0 : to;
  const tab = props.tabs[index];
  if (!tab) return;
  at.value = tab.id;
  buttons.value[index]?.focus();
};

const onKey = (event: KeyboardEvent, index: number): void => {
  const keys: Record<string, number> = {
    ArrowRight: index + 1,
    ArrowLeft: index - 1,
    Home: 0,
    End: props.tabs.length - 1,
  };
  const to = keys[event.key];
  if (to === undefined) return;
  event.preventDefault();
  move(to);
};

// The row is one line that scrolls, so the tab a reader lands on may sit off
// its edge: a press, find-in-page or the address bringing it back into the
// row rather than the reader hunting for it. `container: 'nearest'` keeps the
// page where it was and moves the row alone.
const list = ref<HTMLElement>();

watch(at, async (id) => {
  await nextTick();
  const index = props.tabs.findIndex((tab) => tab.id === id);
  buttons.value[index]?.scrollIntoView({
    block: 'nearest',
    inline: 'nearest',
    container: 'nearest',
  } as ScrollIntoViewOptions);
});

// Which edge has a reading beyond it. The fade itself is drawn from the row's
// own scroll position where the browser can animate on it; this says the same
// thing for the browsers that cannot, and is the only thing script does here.
const moreStart = ref(false);
const moreEnd = ref(false);

let watcher: IntersectionObserver | undefined;

onMounted(() => {
  if (CSS.supports('animation-timeline', 'scroll()')) return;
  const row = list.value;
  const first = row?.firstElementChild;
  const last = row?.lastElementChild;
  if (!row || !first || !last) return;

  watcher = new IntersectionObserver(
    (entries) => {
      for (const { target, intersectionRatio } of entries) {
        if (target === first) moreStart.value = intersectionRatio < 1;
        if (target === last) moreEnd.value = intersectionRatio < 1;
      }
    },
    // Without the margin a sub-pixel width can leave an edge tab a fraction
    // of a pixel short of whole, and the row claims more than it has.
    { root: row, threshold: 1, rootMargin: '1px' },
  );
  watcher.observe(first);
  watcher.observe(last);
});

onBeforeUnmount(() => watcher?.disconnect());
</script>
