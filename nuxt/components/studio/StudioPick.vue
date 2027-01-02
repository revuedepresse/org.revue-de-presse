<script setup lang="ts">
import { nextTick, ref, useId } from 'vue';
import BlueskyPostCard, { type BlueskyPost } from '@design-system/components/BlueskyPostCard.vue';

const props = defineProps<{
  post: BlueskyPost;
  locale: 'fr-FR' | 'en-GB';
  title: string;
  note?: string;
  /** What the checkbox does, for someone who hears it alone. */
  label: string;
  checked: boolean;
  disabled: boolean;
  describedBy?: string;
  hideMetrics: boolean;
  /** What came of the last tick. */
  notice?: string;
}>();
const emit = defineEmits<{ pick: [] }>();

const unfolded = ref(false);
const id = useId();

// A tick that was not taken has to leave the box as it was.
async function pick(event: Event): Promise<void> {
  emit('pick');
  await nextTick();
  if (event.target instanceof HTMLInputElement) event.target.checked = props.checked;
}
</script>

<template>
  <li class="studio-pick">
    <div class="studio-pick-row">
      <label><input type="checkbox" :checked="props.checked" :disabled="props.disabled" :aria-label="props.label" :aria-describedby="props.describedBy" @change="pick" /></label>
      <button type="button" class="studio-fold" :aria-expanded="unfolded" :aria-controls="id" @click="unfolded = !unfolded">
        <span class="studio-fold-words">
          <span class="studio-fold-title">{{ props.title }}</span>
          <span v-if="props.note" class="studio-hint">{{ props.note }}</span>
        </span>
        <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
      </button>
      <p v-if="props.notice" role="status" class="studio-notice">{{ props.notice }}</p>
      <slot />
    </div>
    <div :id="id" :hidden="!unfolded" class="studio-unfolded">
      <BlueskyPostCard v-if="unfolded" :post="props.post" :locale="props.locale" :hide-metrics="props.hideMetrics" />
    </div>
  </li>
</template>
