<script setup lang="ts">
definePageMeta({
  view: 'main',
  validate: (route) => parseLivePath(route.path) !== undefined,
});
</script>

<template>
  <span v-if="false" />
</template>
