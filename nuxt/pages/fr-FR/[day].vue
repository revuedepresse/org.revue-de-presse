<script setup lang="ts">
import { dayIsReal } from '~/utils/addresses';

definePageMeta({
  view: 'main',
  // The shape is not enough: "2026-02-31" matches it and rolls forward.
  validate: (r) => dayIsReal(String(r.params.day)),
});
</script>

<template>
  <span v-if="false" />
</template>
