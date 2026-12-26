<template>
  <fieldset class="rdp-choice-bar">
    <legend class="rdp-choice-bar__legend">{{ legend }}</legend>
    <label
      v-for="choice in choices"
      :key="choice.key"
      class="rdp-choice-bar__choice"
      :class="choice.key === chosen ? 'rdp-choice-bar__choice--on' : ''"
    >
      <input
        class="rdp-choice-bar__input"
        type="radio"
        :name="group"
        :value="choice.key"
        :checked="choice.key === chosen"
        @change="emit('choose', choice.key)"
      />
      <span>{{ choice.label }}</span>
    </label>
  </fieldset>
</template>

<script setup lang="ts">
import { useId } from 'vue';

// One of a handful of readings of the same figure — a year, a publisher
// list — chosen in place, where a drop-down would hide the alternatives
// behind a press and a select element cannot be styled as part of the page.
//
// Radios, not buttons wearing radio roles: the browser then gives the group
// its arrow keys, its single choice and its announcement for nothing, and
// they are what a reader's assistive technology already knows.
export type Choice = { key: string; label: string };

defineProps<{ legend: string; chosen: string; choices: Choice[] }>();

const emit = defineEmits<{ choose: [string] }>();

// Two bars on one page must not share a name, or choosing in one would
// unchoose the other.
const group = `rdp-choice-${useId()}`;
</script>
