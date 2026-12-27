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
        >{{ choice.hint }}</span
      >
    </label>
  </fieldset>
</template>

<script setup lang="ts">
import { ref, useId } from 'vue';

export type Choice = { key: string; label: string; hint?: string; short?: string };

const props = defineProps<{ legend: string; chosen: string; choices: Choice[] }>();

const emit = defineEmits<{ choose: [string] }>();

// Two bars on one page must not share a name, or choosing in one would
// unchoose the other.
const group = `rdp-choice-${useId()}`;

const hintId = (key: string): string => `${group}-${key}-hint`;

const open = ref<string | undefined>(undefined);

const hint = (key: string): void => {
  open.value = key;
};

const unhint = (key: string): void => {
  if (open.value !== key) return;
  open.value = undefined;
};
</script>
