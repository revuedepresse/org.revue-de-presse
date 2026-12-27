<script setup lang="ts">
import { parseSourcesPath } from '~/utils/addresses';

definePageMeta({
  view: 'sources',
  // Anything the sitemap would not advertise is a 404, not a fallback.
  validate: (route) => parseSourcesPath(route.path) !== undefined,
});
</script>

<template>
  <span v-if="false" />
</template>
