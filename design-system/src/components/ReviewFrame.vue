<template>
  <div data-testid="app-shell" class="rdp-review-frame">
    <a class="rdp-app__skip-link" href="#contenu-principal">{{ t('app.skip-to-content') }}</a>
    <nav class="rdp-review-frame__top" :aria-label="t('review-frame.top')">
      <a data-test="back-to-site" class="rdp-review-frame__back" href="/">
        {{ t('review-frame.home') }}
      </a>
    </nav>
    <OfflineNotice v-if="offline" class="rdp-review-frame__offline" :locale="locale" />
    <slot />
    <ShareRow
      v-if="shareUrl"
      class="rdp-review-frame__share"
      :url="shareUrl"
      :text="shareText ?? ''"
      :year="shareYear"
      :locale="locale"
    />
    <footer class="rdp-review-frame__foot" :aria-label="t('review-frame.foot')">
      <a href="/">{{ t('review-frame.home') }}</a>
      <a href="/accessibilite">{{ t('review-frame.accessibility') }}</a>
    </footer>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import OfflineNotice from './OfflineNotice.vue';
import ShareRow from './ShareRow.vue';
import { t, type Locale } from '../utils/i18n';

defineProps<{ locale?: Locale; shareUrl?: string; shareText?: string; shareYear?: number }>();

// The server knows nothing of the reader's connection, so the notice starts
// hidden and the browser decides on mount: a reader who is connected is never
// told otherwise.
const offline = ref(false);

const read = (): void => {
  offline.value = !window.navigator.onLine;
};

onMounted(() => {
  read();
  window.addEventListener('online', read);
  window.addEventListener('offline', read);
});

onBeforeUnmount(() => {
  window.removeEventListener('online', read);
  window.removeEventListener('offline', read);
});
</script>
