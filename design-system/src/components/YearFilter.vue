<template>
  <div class="rdp-year-filter">
    <div class="rdp-year-filter__choices" role="radiogroup" :aria-label="legend">
      <button
        v-for="choice in choices"
        :key="choice.key"
        type="button"
        role="radio"
        class="rdp-year-filter__choice"
        :class="choice.year === only ? 'rdp-year-filter__choice--on' : ''"
        :aria-checked="choice.year === only ? 'true' : 'false'"
        @click="emit('choose', choice.year)"
      >
        {{ choice.label }}
      </button>
    </div>
    <button
      type="button"
      data-test="play"
      class="rdp-year-filter__play"
      :aria-pressed="playing ? 'true' : 'false'"
      @click="emit('play')"
    >
      {{ playing ? t('year-filter.stop') : t('year-filter.play') }}
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { t, type Locale } from '../utils/i18n';

const props = defineProps<{
  years: [number, number] | number[];
  // The year on screen, or nothing at all when both are.
  only?: number;
  playing?: boolean;
  legend: string;
  locale?: Locale;
}>();

const emit = defineEmits<{ choose: [number | undefined]; play: [] }>();

const choices = computed(() => [
  ...props.years.map((year) => ({ key: String(year), year: year as number | undefined, label: String(year) })),
  { key: 'both', year: undefined as number | undefined, label: t('year-filter.both', {}, props.locale) },
]);
</script>
