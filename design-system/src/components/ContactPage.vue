<template>
  <article class="rdp-document rdp-contact-page">
    <h1>{{ t("contact.heading") }}</h1>
    <p>
      {{ t("contact.intro") }}
      <br /><a
        class="rdp-contact-page__email"
        :href="`mailto:${email ?? 'contact@revue-de-presse.org'}`"
        >{{ email ?? "contact@revue-de-presse.org" }}</a
      >
    </p>
    
  </article>
</template>

<script setup lang="ts">
import { t } from "../utils/i18n";

type ContactPageProps = {
  email?: string;
};

const props = defineProps<ContactPageProps>();
</script>