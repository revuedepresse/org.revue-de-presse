<template>
  <div role="status" :class="`rdp-alert rdp-alert--${variant ?? 'empty'}`">
    <span aria-hidden="true" class="rdp-alert__icon">⚠</span
    ><span class="rdp-alert__text">{{ t(messageKey, vars) }}</span
    ><button
      v-if="retryKey"
      type="button"
      data-test="retry"
      class="rdp-alert__retry"
      @click="emit('retry')"
    >{{ t(retryKey, vars) }}</button>
  </div>
</template>

<script setup lang="ts">
import { t } from "../utils/i18n";

type AlertProps = {
  variant?: "empty" | "info" | "warning";
  messageKey: string;
  // Given, the alert draws a control under that name: for a state the reader
  // can do something about, saying so is not enough.
  retryKey?: string;
  vars?: Record<string, string | number>;
};

const props = defineProps<AlertProps>();
const emit = defineEmits<{ retry: [] }>();
</script>