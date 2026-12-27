<template>
  <div class="rdp-year-filter">
    <ChoiceBar
      :legend="legend"
      :chosen="only === undefined ? 'both' : String(only)"
      :choices="choices"
      @choose="chose"
    />
    <button
      type="button"
      data-test="play"
      class="rdp-year-filter__play"
      :aria-pressed="playing ? 'true' : 'false'"
      @click="emit('play')"
    >
      {{ playing ? t('year-filter.stop') : t('year-filter.play') }}
    </button>
    <p v-if="playing" data-test="step" class="rdp-year-filter__step" aria-live="polite">
      {{ only === undefined ? whole : String(only) }}
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import ChoiceBar from './ChoiceBar.vue';
import { t, type Locale } from '../utils/i18n';

const props = defineProps<{
  years: [number, number] | number[];
  // The year on screen, or nothing at all when every year is.
  only?: number;
  playing?: boolean;
  legend: string;
  locale?: Locale;
}>();

const emit = defineEmits<{ choose: [number | undefined]; play: [] }>();

// The total is named as the sum it is — 2025 + 2026 — so it cannot be read
// as a third thing beside the years, nor confused with the déroulé that ends
// on it.
const whole = computed(() => props.years.join(' + '));

const choices = computed(() => [
  ...props.years.map((year) => ({ key: String(year), label: String(year) })),
  { key: 'both', label: whole.value },
]);

const chose = (key: string): void => emit('choose', key === 'both' ? undefined : Number(key));
</script>
