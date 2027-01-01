<template>
  <a
    data-test="reading-source"
    class="rdp-topic-map__reading-source"
    :href="blueskyProfile(handle)"
    rel="noreferrer nofollow noopener"
    target="_blank"
    >@{{ handle }}</a
  >
</template>

<script setup lang="ts">
import { blueskyProfile } from '../utils/bluesky';
// One way to name a source, wherever a list of publications says whose it
// is: the handle as its account is written, leading to that account.
defineProps<{ handle: string }>();
</script>
