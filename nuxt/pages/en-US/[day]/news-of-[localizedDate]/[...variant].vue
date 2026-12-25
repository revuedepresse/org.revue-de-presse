<script setup lang="ts">
import { parseDatedPath } from '~/utils/addresses';

definePageMeta({
  view: 'main',
  // Anything the sitemap would not advertise is a 404, not a fallback.
  validate: (route) => parseDatedPath(route.path) !== undefined,
});
</script>

<template>
  <span v-if="false" />
</template>
