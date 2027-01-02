<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import StudioMoment from './StudioMoment.vue';
import { missingChoice, MOST_CHARACTERS, noChoices, type Creator, type Publication, type Render } from '~/utils/studio';
import { problemIn } from '~/composables/useStudio';

const props = defineProps<{ render: Render; connected: boolean }>();
const emit = defineEmits<{ sent: [publication: Publication, username: string | null]; disconnected: [confirmed: boolean]; unsure: [code: string]; 'signed-out': [] }>();
const { w, ask, problem, date } = useStudio();

const MUSIC = 'https://www.tiktok.com/legal/page/global/music-usage-confirmation/en';
const BRANDED = 'https://www.tiktok.com/legal/page/global/bc-policy/en';

const creator = ref<Creator | null>(null);
const choices = reactive(noChoices());
const when = ref<'now' | 'later'>('now');
const at = ref<number | null>(null);
const busy = ref(false);
const failure = ref<string | null>(null);
const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;

const lacking = computed(() => {
  if (creator.value === null) return null;

  return missingChoice(choices, creator.value) ?? (when.value === 'later' && at.value === null ? 'bad-time' : null);
});
const shownBranded = computed(() => choices.commercial && choices.brandedContent);

function fail(error: unknown): void {
  const code = problemIn(error);
  if (code === 'signed-out') emit('signed-out');
  else if (code === 'tiktok-disconnected') {
    creator.value = null;
    emit('disconnected', true);
  } else if (code === 'account-changed') void read();
  failure.value = code;
}

async function during(work: () => Promise<void>, lost?: (code: string) => boolean): Promise<void> {
  if (busy.value) return;
  busy.value = true;
  failure.value = null;
  try {
    await work();
  } catch (error) {
    if (!lost?.(problemIn(error))) fail(error);
  } finally {
    busy.value = false;
  }
}

async function read(): Promise<void> {
  try {
    creator.value = await ask<Creator>('tiktok/creator');
  } catch (error) {
    fail(error);
  }
}

const connect = (): Promise<void> => during(async () => {
  const { url } = await ask<{ url: string }>('tiktok/start', { method: 'POST' });
  window.location.assign(url);
});

const disconnect = (): Promise<void> => during(async () => {
  if (!window.confirm(w('disconnectSure'))) return;
  const { confirmed } = await ask<{ confirmed: boolean }>('tiktok/connection', { method: 'DELETE' });
  creator.value = null;
  emit('disconnected', confirmed);
});

const send = (): Promise<void> => during(async () => {
  if (lacking.value !== null || creator.value === null) return;
  const publication = await ask<Publication>('publications', {
    method: 'POST',
    body: { ...choices, renderId: props.render.id, account: creator.value.account, at: when.value === 'later' ? at.value : null, zone },
  });
  emit('sent', publication, creator.value.username);
}, (code) => {
  const isUnsure = code === 'no-answer' || code === 'already-published';
  if (isUnsure) emit('unsure', code);

  return isUnsure;
});

// What a private post cannot be is unticked, rather than sent and refused.
watch(() => choices.privacyLevel, (level) => {
  if (level === 'SELF_ONLY') choices.brandedContent = false;
});
watch(() => props.connected, (connected) => {
  if (connected) void read();
}, { immediate: true });
</script>

<template>
  <section class="studio-card" aria-labelledby="studio-publish">
    <h2 id="studio-publish">{{ w('stepPublish') }}</h2>

    <template v-if="!connected">
      <p>{{ w('connectNote') }}</p>
      <button type="button" class="studio-go" :disabled="busy" @click="connect">{{ w('connect') }}</button>
    </template>
    <p v-else-if="!creator && !failure" role="status">{{ w('loading') }}</p>
    <button v-else-if="!creator" type="button" class="studio-quiet" @click="failure = null; read()">{{ w('retry') }}</button>

    <form v-if="connected && creator" @submit.prevent="send">
      <p>{{ w('connected') }}</p>
      <div class="studio-creator">
        <img v-if="creator.avatar" :src="creator.avatar" alt="" width="44" height="44" referrerpolicy="no-referrer" />
        <p><strong>{{ creator.nickname }}</strong><span v-if="creator.username" class="studio-hint">&#64;{{ creator.username }}</span></p>
        <button type="button" class="studio-quiet" :disabled="busy" @click="disconnect">{{ w('disconnect') }}</button>
      </div>

      <label class="studio-field">
        {{ w('description') }}
        <textarea v-model="choices.description" rows="4" :maxlength="MOST_CHARACTERS" aria-describedby="studio-description" />
        <span id="studio-description" class="studio-hint">{{ w('descriptionHint') }} {{ choices.description.length }} / {{ MOST_CHARACTERS }}</span>
      </label>

      <fieldset>
        <legend>{{ w('whoSees') }}</legend>
        <label v-for="level in creator.privacyLevels" :key="level" class="studio-tick">
          <input v-model="choices.privacyLevel" type="radio" name="studio-privacy" :value="level" :disabled="level === 'SELF_ONLY' && shownBranded" />
          <span>{{ w(level) }}<span v-if="level === 'SELF_ONLY' && shownBranded" class="studio-hint">{{ w('privateBranded') }}</span></span>
        </label>
      </fieldset>

      <fieldset>
        <legend>{{ w('interactions') }}</legend>
        <label class="studio-tick">
          <input v-model="choices.allowsComments" type="checkbox" :disabled="creator.commentsOff" />
          <span>{{ w('comments') }}<span v-if="creator.commentsOff" class="studio-hint">{{ w('offOnTikTok') }}</span></span>
        </label>
        <label class="studio-tick">
          <input v-model="choices.allowsDuets" type="checkbox" :disabled="creator.duetsOff" />
          <span>{{ w('duets') }}<span v-if="creator.duetsOff" class="studio-hint">{{ w('offOnTikTok') }}</span></span>
        </label>
        <label class="studio-tick">
          <input v-model="choices.allowsStitches" type="checkbox" :disabled="creator.stitchesOff" />
          <span>{{ w('stitches') }}<span v-if="creator.stitchesOff" class="studio-hint">{{ w('offOnTikTok') }}</span></span>
        </label>
      </fieldset>

      <fieldset>
        <legend class="studio-unseen">{{ w('commercial') }}</legend>
        <label class="studio-tick"><input v-model="choices.commercial" type="checkbox" /><span>{{ w('commercial') }}</span></label>
        <div v-if="choices.commercial" class="studio-nested">
          <label class="studio-tick">
            <input v-model="choices.ownBrand" type="checkbox" />
            <span>{{ w('ownBrand') }}<span class="studio-hint">{{ w('ownBrandHint') }}</span></span>
          </label>
          <label class="studio-tick">
            <input v-model="choices.brandedContent" type="checkbox" :disabled="choices.privacyLevel === 'SELF_ONLY'" />
            <span>{{ w('brandedContent') }}<span class="studio-hint">{{ choices.privacyLevel === 'SELF_ONLY' ? w('privateBranded') : w('brandedContentHint') }}</span></span>
          </label>
        </div>
      </fieldset>

      <fieldset>
        <legend>{{ w('when') }}</legend>
        <label class="studio-tick"><input v-model="when" type="radio" name="studio-when" value="now" /><span>{{ w('now') }}</span></label>
        <label class="studio-tick"><input v-model="when" type="radio" name="studio-when" value="later" /><span>{{ w('later') }}</span></label>
        <div v-if="when === 'later'" class="studio-nested">
          <StudioMoment :zone="zone" @change="at = $event" />
          <p class="studio-hint">{{ w('laterNote') }}</p>
        </div>
      </fieldset>

      <p v-if="when === 'later' && at !== null && choices.privacyLevel">
        {{ w('scheduleSummary', { account: creator.username ?? creator.nickname, date: date(at, zone), privacy: w(choices.privacyLevel) }) }}
      </p>
      <p>
        {{ w('agreement') }}
        <template v-if="shownBranded"><a :href="BRANDED" target="_blank" rel="noopener noreferrer">{{ w('branded') }}</a> {{ w('and') }} </template>
        <a :href="MUSIC" target="_blank" rel="noopener noreferrer">{{ w('music') }}</a>.
      </p>
      <p class="studio-hint">{{ w('delay') }}</p>
      <p id="studio-lacking" role="status">{{ lacking ? problem(lacking) : '' }}</p>
      <button type="submit" class="studio-go" :disabled="busy || lacking !== null" aria-describedby="studio-lacking">
        {{ busy ? w('working') : when === 'later' ? w('schedule') : w('post') }}
      </button>
    </form>
    <p v-if="failure" class="studio-problem" role="alert">{{ problem(failure) }}</p>
  </section>
</template>
