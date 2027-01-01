<script setup lang="ts">
import { useArchiveMonth } from '~/composables/useArchiveMonth';

definePageMeta({
  view: 'archive',
  validate: (route) => useArchiveMonth(route.path),
});
</script>

<template>
  <span v-if="false" />
</template>
