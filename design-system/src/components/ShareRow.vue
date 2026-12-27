<template>
  <nav v-if="ways.length > 0" class="rdp-share" :aria-label="t('share.label', {}, locale)">
    <p class="rdp-share__lead">{{ t('share.lead', {}, locale) }}</p>
    <ul class="rdp-share__ways">
      <li v-for="way in ways" :key="way.key">
        <a
          :data-test="`share-${way.key}`"
          :data-way="way.key"
          class="rdp-share__way"
          :href="way.href"
          rel="noreferrer noopener"
          target="_blank"
        >
          <svg class="rdp-share__mark" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path :d="way.mark" fill="currentColor" />
          </svg>
          <span>{{ way.name }}</span>
        </a>
      </li>
    </ul>
  </nav>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { t } from '../utils/i18n';
import type { Locale } from '../utils/i18n';

const props = defineProps<{ url: string; text: string; locale?: Locale }>();

// One glyph each, drawn here rather than fetched: the review carries no
// third-party script and asks nothing of a reader's browser to show a mark.
const MARKS: Record<string, string> = {
  bluesky:
    'M12 10.8C10.9 8.6 7.9 4.6 5.1 2.7 2.4.9 1.4 1.2.8 1.5.1 1.9 0 3 0 3.6c0 .6.3 5.1.6 5.9.8 2.4 3.4 3.2 5.8 3-2.4.4-4.6 1.3-1.8 4.5 3.1 3.4 4.3-.8 4.9-2.9.3-1.1.5-1.9.5-1.1s.2 1.6.5 2.7c.6 2.1 1.8 6.3 4.9 2.9 2.8-3.2.6-4.1-1.8-4.5 2.4.2 5-.6 5.8-3 .3-.8.6-5.3.6-5.9 0-.6-.1-1.7-.8-2.1-.6-.3-1.6-.6-4.3 1.2-2.8 1.9-5.8 5.9-6.9 8.1Z',
  whatsapp:
    'M12 2a10 10 0 0 0-8.6 15L2 22l5.2-1.4A10 10 0 1 0 12 2Zm0 2a8 8 0 1 1-4.2 14.8l-.4-.2-2.6.7.7-2.5-.2-.4A8 8 0 0 1 12 4Zm-3 4c-.3 0-.6.1-.9.4-.3.4-.9 1-.9 2.3s1 2.6 1.1 2.8c.1.2 1.8 3 4.5 4 .6.2 1.1.4 1.5.5.6.2 1.2.2 1.6.1.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2 0-.1-.2-.2-.5-.3l-1.7-.8c-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1-.3-.1-1.2-.5-2.3-1.4-.9-.8-1.4-1.7-1.6-2-.1-.3 0-.4.1-.5l.5-.5.3-.5V12l-.8-1.9c-.2-.5-.4-.4-.6-.4Z',
  signal:
    'M12 1.8a10.2 10.2 0 0 0-8.9 15.1l-1.2 4.1a.8.8 0 0 0 1 1l4.2-1.2A10.2 10.2 0 1 0 12 1.8Zm0 2a8.2 8.2 0 1 1-4.1 15.3.8.8 0 0 0-.6-.1l-2.8.8.8-2.7a.8.8 0 0 0-.1-.7A8.2 8.2 0 0 1 12 3.8Z',
  deltachat:
    'M2.4 21.4a.8.8 0 0 1-1-1L3 14.7A9.8 9.8 0 1 1 12 21.8c-1 0-2-.1-2.9-.4l-6.7 2Zm9.6-2a7.8 7.8 0 1 0-7-4.4l.1.4-.9 3.1 3.6-1 .4.2c1.1.6 2.4 1 3.8 1Z',
};

const WAYS = [
  { key: 'bluesky', name: 'Bluesky' },
  { key: 'whatsapp', name: 'WhatsApp' },
  { key: 'signal', name: 'Signal' },
  { key: 'deltachat', name: 'Delta Chat' },
];

const ways = computed(() => {
  const url = props.url.trim();
  if (url === '') return [];
  const said = encodeURIComponent(`${props.text} ${url}`.trim());
  const only = encodeURIComponent(url);
  const addresses: Record<string, string> = {
    bluesky: `https://bsky.app/intent/compose?text=${said}`,
    whatsapp: `https://wa.me/?text=${said}`,
    // Signal and Delta Chat have no web intent: these open the app where it
    // is installed, and the share sheet of the system where it is not.
    signal: `sgnl://send?text=${said}`,
    deltachat: `mailto:?subject=${encodeURIComponent(props.text)}&body=${said}${only === '' ? '' : ''}`,
  };
  return WAYS.map((way) => ({ ...way, href: addresses[way.key]!, mark: MARKS[way.key]! }));
});
</script>
