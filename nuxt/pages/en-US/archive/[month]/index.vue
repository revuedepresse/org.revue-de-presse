<script setup lang="ts">
import { archiveIsHeld } from '~/utils/archive-pages';

definePageMeta({
  view: 'archive',
  validate: (route) => archiveIsHeld(route.path),
});
</script>

<template>
  <span v-if="false" />
</template>
