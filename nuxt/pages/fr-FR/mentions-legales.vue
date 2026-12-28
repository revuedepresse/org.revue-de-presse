<script setup lang="ts">
definePageMeta({
  view: 'legal',
  // The unprefixed spelling, which pages:extend cannot add once a page
  // declares any alias of its own. The name a privacy-policy form asks for
  // is a redirect, in server/middleware/edition-prefix-redirect.ts, not a
  // second route: one document, one address.
  alias: ['/mentions-legales'],
});
</script>

<template>
  <span v-if="false" />
</template>
