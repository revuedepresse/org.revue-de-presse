<template>
  <fieldset class="rdp-choice-bar" :data-telling="open === undefined ? 'false' : 'true'">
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
        @change="choose(choice.key)"
        @click="choose(choice.key)"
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
        ref="notes"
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

// A press fires `change` and then `click`, and a press on a radio the
// browser has already marked fires only `click`: that second case is the one
// where a reader pressed a filter and nothing happened, because the page's
// own state had moved on without the radio. Both are heard, and the pair that
// one press makes is counted once.
let said: string | undefined;

const choose = (key: string): void => {
  if (said === key) return;
  said = key;
  emit('choose', key);
  show(key);
  queueMicrotask(() => {
    said = undefined;
  });
};

const open = ref<string | undefined>(undefined);

const notes = ref<HTMLElement[]>([]);

// A note is centred under its choice, and slid back by whatever it overruns
// so it never leaves the window. The shift is written to the element rather
// than bound, so the served markup carries no style attribute.
const EDGE = 12;

const noteOf = (key: string): HTMLElement | undefined =>
  notes.value.find((note) => note?.id === hintId(key));

const place = async (key: string): Promise<void> => {
  if (typeof window === 'undefined') return;
  await nextTick();
  const note = noteOf(key);
  if (!note) return;
  const box = note.getBoundingClientRect();
  const past = box.right - (window.innerWidth - EDGE);
  const short = EDGE - box.left;
  const move = past > 0 ? -past : short > 0 ? short : 0;
  if (move === 0) {
    note.style.removeProperty('--rdp-choice-hint-shift');
    return;
  }
  note.style.setProperty('--rdp-choice-hint-shift', `${Math.round(move)}px`);
};

const hint = (key: string): void => {
  open.value = key;
  void place(key);
};

// A phone has no pointer to rest on a choice, so a press shows that
// choice's note for a moment and then lets it go.
const SHOWN = 3500;
let letting: ReturnType<typeof setTimeout> | undefined;

const show = (key: string): void => {
  hint(key);
  if (letting !== undefined) clearTimeout(letting);
  letting = setTimeout(() => {
    unhint(key);
    letting = undefined;
  }, SHOWN);
};

const unhint = (key: string): void => {
  if (open.value !== key) return;
  open.value = undefined;
  noteOf(key)?.style.removeProperty('--rdp-choice-hint-shift');
};
</script>
