<template>
  <div data-testid="app-shell" class="rdp-review-frame">
    <a class="rdp-app__skip-link" href="#contenu-principal">{{ t('app.skip-to-content') }}</a>
    <nav class="rdp-review-frame__top" :aria-label="t('review-frame.top', undefined, locale)">
      <a data-test="back-to-site" class="rdp-review-frame__back" :href="home">
        <img
          data-test="site-mark"
          class="rdp-review-frame__mark"
          :src="MARK"
          alt=""
          width="28"
          height="28"
        />
        <span>{{ t('review-frame.home', undefined, locale) }}</span>
      </a>
      <EditionSwitch
        v-if="otherEdition"
        data-test="other-edition"
        class="rdp-review-frame__edition"
        :locale="locale"
        :href="otherEdition.href"
        :target="otherEdition.locale"
      />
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
    <footer class="rdp-review-frame__foot" :aria-label="t('review-frame.foot', undefined, locale)">
      <a :href="home">{{ t('review-frame.home', undefined, locale) }}</a>
      <a :href="accessibility">{{ t('review-frame.accessibility', undefined, locale) }}</a>
    </footer>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import OfflineNotice from './OfflineNotice.vue';
import EditionSwitch from './EditionSwitch.vue';
import ShareRow from './ShareRow.vue';
import { t, type Locale } from '../utils/i18n';

const props = defineProps<{
  locale?: Locale;
  shareUrl?: string;
  shareText?: string;
  shareYear?: number;
  // The same year in the other edition, when that edition reviews it.
  otherEdition?: { href: string; locale: Locale };
  homeHref?: string;
  accessibilityHref?: string;
}>();

// Home is the edition the reader is in, not the site's default.
// Served from the site's own root, not bundled: bound rather than written
// as a literal so the bundler leaves the path alone.
const MARK = '/logo-revue-de-presse.svg';

// The design system knows no addresses; the app hands it the edition's own.
const home = computed(() => props.homeHref ?? '/');
const accessibility = computed(() => props.accessibilityHref ?? '/accessibilite');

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
