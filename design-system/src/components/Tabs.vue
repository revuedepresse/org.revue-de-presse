<template>
  <div class="rdp-tabs">
    <div class="rdp-tabs__list" role="tablist" :aria-label="label">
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
      :tabindex="0"
      :hidden.attr="tab.id === at ? undefined : 'until-found'"
      @beforematch="at = tab.id"
    >
      <slot :name="tab.id"></slot>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';

type Tab = { id: string; label: string };

const props = withDefaults(
  defineProps<{
    label: string;
    tabs: Tab[];
    idPrefix?: string;
  }>(),
  { idPrefix: 'rdp-tabs' },
);

const at = ref(props.tabs[0]?.id ?? '');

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
</script>
