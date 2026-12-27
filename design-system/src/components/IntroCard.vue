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
    <p class="rdp-intro-card__body">{{ t("intro-card.body") }}</p>
    
  </article>
</template>

<script setup lang="ts">
import Logo from "./Logo.vue";
import { t } from "../utils/i18n";
</script>