<script setup lang="ts">
import { computed } from "vue";

import { t, type Locale } from "../utils/i18n";

type EditionSwitchProps = {
  locale?: Locale;
  href: string;
  target: Locale;
};

const props = defineProps<EditionSwitchProps>();

// The flag is decorative. A flag names a country, not a language, and a
// screen reader announcing one says nothing about what the reader would get;
// the language's own name does, so that is what carries the link.
const FLAGS: Record<string, string> = {
  "fr-FR": "🇫🇷",
  "en-US": "🇺🇸",
  "en-GB": "🇬🇧",
};

const flag = computed(() => FLAGS[props.target] ?? "");
const language = computed(() => t(`edition.language.${props.target}`, undefined, props.target));
</script>

<template>
  <a
    class="rdp-edition-switch"
    :href="href"
    :hreflang="target"
    :lang="target"
    :aria-label="t('edition.switch.aria-label', { language }, locale)"
  >
    <span class="rdp-edition-switch__flag" aria-hidden="true">{{ flag }}</span>
    <span class="rdp-edition-switch__language">{{ language }}</span>
  </a>
</template>
