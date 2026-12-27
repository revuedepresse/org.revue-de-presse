<template>
  <fieldset class="rdp-choice-bar">
    <legend class="rdp-choice-bar__legend">{{ legend }}</legend>
    <label
      v-for="choice in choices"
      :key="choice.key"
      class="rdp-choice-bar__choice"
      :class="choice.key === chosen ? 'rdp-choice-bar__choice--on' : ''"
      @pointerenter="hint(choice.key)"
      @pointerleave="unhint(choice.key)"
    >
      <input
        class="rdp-choice-bar__input"
        type="radio"
        :name="group"
        :value="choice.key"
        :checked="choice.key === chosen"
        :aria-describedby="choice.hint ? hintId(choice.key) : undefined"
        @change="emit('choose', choice.key)"
        @focus="hint(choice.key)"
        @blur="unhint(choice.key)"
      />
      <span class="rdp-choice-bar__long">{{ choice.label }}</span>
      <span v-if="choice.short" class="rdp-choice-bar__short" aria-hidden="true">{{
        choice.short
      }}</span>
      <span
        v-if="choice.hint"
        :id="hintId(choice.key)"
        data-test="choice-hint"
        class="rdp-choice-bar__hint"
        role="tooltip"
        :data-open="open === choice.key ? 'true' : 'false'"
        :style="open === choice.key ? shifted : undefined"
        ref="hints"
        >{{ choice.hint }}</span
      >
    </label>
  </fieldset>
</template>

<script setup lang="ts">
import { nextTick, ref, useId } from 'vue';

export type Choice = { key: string; label: string; hint?: string; short?: string };

const props = defineProps<{ legend: string; chosen: string; choices: Choice[] }>();

const emit = defineEmits<{ choose: [string] }>();

// Two bars on one page must not share a name, or choosing in one would
// unchoose the other.
const group = `rdp-choice-${useId()}`;

const hintId = (key: string): string => `${group}-${key}-hint`;

const open = ref<string | undefined>(undefined);
const hints = ref<HTMLElement[]>([]);

// How far the note must slide to stay on screen, with room left at the edge.
const EDGE = 12;
const shifted = ref<Record<string, string> | undefined>(undefined);

const place = async (key: string): Promise<void> => {
  shifted.value = undefined;
  if (typeof window === 'undefined') return;
  await nextTick();
  const note = hints.value.find((held) => held?.id === hintId(key));
  if (!note) return;
  const box = note.getBoundingClientRect();
  const past = box.right - (window.innerWidth - EDGE);
  const short = EDGE - box.left;
  const move = past > 0 ? -past : short > 0 ? short : 0;
  shifted.value = move === 0 ? undefined : { '--rdp-choice-hint-shift': `${Math.round(move)}px` };
};

const hint = (key: string): void => {
  open.value = key;
  void place(key);
};

const unhint = (key: string): void => {
  if (open.value !== key) return;
  open.value = undefined;
  shifted.value = undefined;
};
</script>
