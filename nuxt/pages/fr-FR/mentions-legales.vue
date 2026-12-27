<script setup lang="ts">
definePageMeta({
  view: 'legal',
  // The address this document is reached at says "legal notice" while the
  // document is a privacy policy, and the form that asks for a privacy
  // policy URL is answered with a link. Serve it under the name it is asked
  // for too. /mentions-legales stays the canonical address — it is what the
  // sitemap lists, what the footer links to, and what the mobile app's deep
  // links register — so this adds a name without splitting the page in two.
  alias: [
    '/mentions-legales',
    '/politique-de-confidentialite',
    '/fr-FR/politique-de-confidentialite',
  ],
});
</script>

<template>
  <span v-if="false" />
</template>
