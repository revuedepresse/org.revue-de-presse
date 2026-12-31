<script setup lang="ts">
import { computed } from 'vue';
import { brandedContentBlockedReason, type PrivacyLevel } from '~/utils/tiktok';

const props = defineProps<{
  enabled: boolean;
  yourBrand: boolean;
  brandedContent: boolean;
  privacyLevel: PrivacyLevel | null;
}>();

defineEmits<{
  'update:enabled': [boolean];
  'update:yourBrand': [boolean];
  'update:brandedContent': [boolean];
}>();

const blockedReason = computed(() => brandedContentBlockedReason(props.privacyLevel));

const declaration = computed(() => {
  if (!props.enabled) {
    return null;
  }
  if (props.brandedContent) {
    return 'Cette publication sera étiquetée « Contenu sponsorisé ».';
  }
  if (props.yourBrand) {
    return 'Cette publication sera étiquetée « Contenu promotionnel ».';
  }

  return 'Indiquez de quel type de contenu commercial il s’agit.';
});

/** Whether the box a change came from is ticked, proved rather than promised. */
const checkedIn = (event: Event): boolean =>
  event.target instanceof HTMLInputElement && event.target.checked;
</script>

<template>
  <fieldset class="disclosure">
    <legend class="disclosure__legend">Contenu commercial</legend>

    <label class="disclosure__row">
      <input
        type="checkbox"
        class="disclosure__input"
        :checked="enabled"
        @change="$emit('update:enabled', checkedIn($event))"
      />
      <span>Cette publication fait la promotion d'un produit ou d'une marque.</span>
    </label>

    <div v-if="enabled" class="disclosure__kinds">
      <label class="disclosure__row disclosure__row--nested">
        <input
          type="checkbox"
          class="disclosure__input"
          :checked="yourBrand"
          @change="$emit('update:yourBrand', checkedIn($event))"
        />
        <span>Votre marque</span>
      </label>

      <label
        class="disclosure__row disclosure__row--nested"
        :class="{ 'disclosure__row--blocked': blockedReason !== null }"
      >
        <input
          type="checkbox"
          class="disclosure__input"
          :checked="brandedContent"
          :disabled="blockedReason !== null"
          @change="$emit('update:brandedContent', checkedIn($event))"
        />
        <span>Contenu sponsorisé</span>
      </label>

      <p v-if="blockedReason" class="disclosure__blocked">{{ blockedReason }}</p>

      <p v-if="declaration" class="disclosure__declaration">{{ declaration }}</p>

      <p class="disclosure__policy">
        En publiant, vous acceptez les
        <a
          href="https://www.tiktok.com/legal/page/global/bc-policy/en"
          target="_blank"
          rel="noopener noreferrer"
          >Règles sur le contenu sponsorisé</a
        >
        et les
        <a
          href="https://www.tiktok.com/legal/page/global/music-usage-confirmation/en"
          target="_blank"
          rel="noopener noreferrer"
          >conditions d'utilisation de la musique</a
        >
        de TikTok.
      </p>
    </div>
  </fieldset>
</template>

<style scoped>
.disclosure {
  margin: 0;
  padding: 0;
  border: 0;
}

.disclosure__legend {
  padding: 0;
  margin-bottom: 0.625rem;
  font-family: Signika, 'Signika Fallback', sans-serif;
  font-size: 0.9375rem;
  color: var(--color-content-text);
}

.disclosure__row {
  display: flex;
  align-items: flex-start;
  gap: 0.625rem;
  padding: 0.5rem 0;
  font-size: 0.9375rem;
  color: var(--color-content-text);
  cursor: pointer;
}

.disclosure__row--nested {
  padding-left: 1.5rem;
}

.disclosure__row--blocked {
  color: var(--color-light-grey);
  cursor: not-allowed;
}

.disclosure__input {
  accent-color: var(--color-brand);
  width: 1rem;
  height: 1rem;
  margin-top: 0.125rem;
  flex: 0 0 auto;
}

.disclosure__kinds {
  border-left: 2px solid var(--color-border);
  margin-left: 0.5rem;
  padding-left: 0.5rem;
}

.disclosure__blocked {
  margin: 0.25rem 0 0 1.5rem;
  font-size: 0.8125rem;
  color: var(--color-error);
}

.disclosure__declaration {
  margin: 0.5rem 0 0 1.5rem;
  font-size: 0.8125rem;
  color: var(--color-content-text);
}

.disclosure__policy {
  margin: 0.75rem 0 0 1.5rem;
  font-size: 0.8125rem;
  color: var(--color-light-grey);
}

.disclosure__policy a {
  color: var(--color-brand);
}
</style>
