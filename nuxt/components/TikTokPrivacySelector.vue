<script setup lang="ts">
import { PRIVACY_LABELS, type PrivacyLevel } from '~/utils/tiktok';

defineProps<{
  options: PrivacyLevel[];
  modelValue: PrivacyLevel | null;
}>();

defineEmits<{ 'update:modelValue': [PrivacyLevel] }>();
</script>

<template>
  <fieldset class="privacy">
    <legend class="privacy__legend">Qui peut voir cette publication&nbsp;?</legend>

    <p v-if="options.length === 0" class="privacy__empty">
      Ce compte n'expose aucune option de visibilité.
    </p>

    <label v-for="level in options" :key="level" class="privacy__option">
      <input
        type="radio"
        name="tiktok-privacy"
        class="privacy__input"
        :value="level"
        :checked="modelValue === level"
        @change="$emit('update:modelValue', level)"
      />
      <span class="privacy__label">{{ PRIVACY_LABELS[level] }}</span>
    </label>

    <p v-if="modelValue === null" class="privacy__hint">
      Aucune valeur n'est sélectionnée par défaut.
    </p>
  </fieldset>
</template>

<style scoped>
.privacy {
  margin: 0;
  padding: 0;
  border: 0;
}

.privacy__legend {
  padding: 0;
  margin-bottom: 0.625rem;
  font-family: Signika, 'Signika Fallback', sans-serif;
  font-size: 0.9375rem;
  color: var(--color-content-text);
}

.privacy__option {
  display: flex;
  align-items: center;
  gap: 0.625rem;
  padding: 0.5rem 0.75rem;
  margin-bottom: 0.375rem;
  background: var(--color-white);
  border: 1px solid var(--color-border);
  border-radius: 10px;
  cursor: pointer;
  transition: border-color 120ms ease, background-color 120ms ease;
}

.privacy__option:hover {
  border-color: var(--color-brand-active);
}

.privacy__option:focus-within {
  outline: 2px solid var(--color-brand-active);
  outline-offset: 1px;
}

.privacy__input {
  accent-color: var(--color-brand);
  width: 1rem;
  height: 1rem;
  margin: 0;
}

.privacy__label {
  font-size: 0.9375rem;
  color: var(--color-content-text);
}

.privacy__hint,
.privacy__empty {
  margin: 0.5rem 0 0;
  font-size: 0.8125rem;
  color: var(--color-light-grey);
}
</style>
