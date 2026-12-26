<script setup lang="ts">
definePageMeta({ view: 'year-review', layout: 'review' });
</script>

<template>
  <TwoPressesShell>
    <template #map>
      <TopicMapShell part="plot" />
    </template>
    <template #topics>
      <TopicMapShell part="table" />
    </template>
  </TwoPressesShell>
</template>
