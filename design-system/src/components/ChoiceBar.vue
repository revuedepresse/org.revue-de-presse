<template>
  <div class="rdp-choice-bar" role="radiogroup" :aria-label="legend">
    <button
      v-for="choice in choices"
      :key="choice.key"
      type="button"
      role="radio"
      class="rdp-choice-bar__choice"
      :class="choice.key === chosen ? 'rdp-choice-bar__choice--on' : ''"
      :aria-checked="choice.key === chosen ? 'true' : 'false'"
      @click="emit('choose', choice.key)"
    >
      {{ choice.label }}
    </button>
  </div>
</template>

<script setup lang="ts">
// One of a handful of readings of the same figure — a year, a publisher
// list — chosen in place, where a drop-down would hide the alternatives
// behind a press and a select element cannot be styled as part of the page.
export type Choice = { key: string; label: string };

defineProps<{ legend: string; chosen: string; choices: Choice[] }>();

const emit = defineEmits<{ choose: [string] }>();
</script>
