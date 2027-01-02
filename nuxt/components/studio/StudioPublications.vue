<script setup lang="ts">
import { ref } from 'vue';
import StudioMoment from './StudioMoment.vue';
import { videoOnTikTok, type Publication } from '~/utils/studio';
import { problemIn } from '~/composables/useStudio';

defineProps<{ publications: Publication[]; username: string | null }>();
const emit = defineEmits<{ changed: [] }>();
const { w, ask, problem, date } = useStudio();

const moving = ref<string | null>(null);
const at = ref<number | null>(null);
const busy = ref(false);
const failure = ref<string | null>(null);

async function change(id: string, options: { method: 'PATCH' | 'DELETE'; body?: Record<string, unknown> }): Promise<void> {
  busy.value = true;
  failure.value = null;
  try {
    await ask(`publications/${id}`, options);
    moving.value = null;
  } catch (error) {
    failure.value = problemIn(error);
  } finally {
    busy.value = false;
    emit('changed');
  }
}
</script>

<template>
  <section v-if="publications.length" class="studio-card" aria-labelledby="studio-yours">
    <h2 id="studio-yours">{{ w('yours') }}</h2>
    <p v-if="failure" class="studio-problem" role="alert">{{ problem(failure) }}</p>
    <ul class="studio-publications">
      <li v-for="publication in publications" :key="publication.id">
        <p>
          <strong aria-live="polite">{{ w(`state-${publication.state}`) }}</strong>
          — {{ date(publication.dueAt, publication.zone) }} ({{ publication.zone }})
        </p>
        <p v-if="publication.reason" class="studio-problem">{{ problem(publication.reason) }}</p>
        <p class="studio-words">{{ publication.description || w('noDescription') }}</p>
        <p v-if="publication.privacyLevel" class="studio-hint">{{ w(publication.privacyLevel) }}</p>
        <a v-if="videoOnTikTok(username, publication.postId)" :href="videoOnTikTok(username, publication.postId) ?? undefined" target="_blank" rel="noopener noreferrer">{{ w('see') }}</a>
        <div v-if="publication.state === 'scheduled'" class="studio-row">
          <button type="button" class="studio-quiet" :aria-expanded="moving === publication.id" @click="moving = moving === publication.id ? null : publication.id">{{ w('move') }}</button>
          <button type="button" class="studio-quiet" :disabled="busy" @click="change(publication.id, { method: 'DELETE' })">{{ w('cancel') }}</button>
        </div>
        <div v-if="moving === publication.id && publication.state === 'scheduled'">
          <StudioMoment :zone="publication.zone" :from="publication.dueAt" @change="at = $event" />
          <button type="button" class="studio-go" :disabled="busy || at === null" @click="change(publication.id, { method: 'PATCH', body: { at } })">{{ w('moveTo') }}</button>
        </div>
      </li>
    </ul>
  </section>
</template>
