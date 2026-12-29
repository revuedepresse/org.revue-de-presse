<script setup lang="ts">
import { fallBackToDefault } from '../../design-system/src/utils/default-avatar';
defineProps<{
  nickname: string;
  avatarUrl: string | null;
  username?: string | null;
}>();
</script>

<template>
  <div class="creator">
    <img
      v-if="avatarUrl"
      class="creator__avatar"
      :onerror="fallBackToDefault"
      :src="avatarUrl"
      :alt="''"
    />
    <div v-else class="creator__avatar creator__avatar--empty" aria-hidden="true">
      {{ nickname.slice(0, 1) }}
    </div>
    <div class="creator__identity">
      <p class="creator__name">{{ nickname }}</p>
      <p v-if="username" class="creator__handle">&#64;{{ username }}</p>
    </div>
  </div>
</template>

<style scoped>
.creator {
  display: flex;
  align-items: center;
  gap: 0.875rem;
  padding: 0.875rem 1rem;
  background: var(--color-white);
  border: 1px solid var(--color-border);
  border-radius: 12px;
}

.creator__avatar {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  object-fit: cover;
  flex: 0 0 auto;
}

.creator__avatar--empty {
  display: grid;
  place-items: center;
  background: var(--color-brand);
  color: var(--color-white);
  font-family: Signika, 'Signika Fallback', sans-serif;
  font-size: 1.25rem;
  text-transform: uppercase;
}

.creator__identity {
  min-width: 0;
}

.creator__name {
  margin: 0;
  font-family: Signika, 'Signika Fallback', sans-serif;
  font-size: 1rem;
  color: var(--color-content-text);
}

.creator__handle {
  margin: 0.125rem 0 0;
  font-size: 0.875rem;
  color: var(--color-light-grey);
}
</style>
