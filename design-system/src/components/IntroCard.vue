<template>
  <article class="rdp-intro-card">
    <header class="rdp-intro-card__header">
      <span class="rdp-intro-card__avatar" aria-hidden="true"
        ><Logo size="md" altKey="logo.alt" :showWordmark="false"></Logo></span
      ><span class="rdp-intro-card__author"
        ><strong>revue_2_presse</strong
        ><span class="rdp-intro-card__handle">@revue-de-presse.org</span></span
      >
    </header>
    <p class="rdp-intro-card__body">{{ t("intro-card.body", undefined, locale) }}</p>
    
  </article>
</template>

<script setup lang="ts">
import Logo from "./Logo.vue";
import { t } from "../utils/i18n";
import type { Locale } from "../utils/i18n";

// The edition this card is drawn in. Load-bearing: the prop is what redraws
// the card when a reader crosses editions without the page reloading.
defineProps<{
  locale?: Locale;
}>();
</script>