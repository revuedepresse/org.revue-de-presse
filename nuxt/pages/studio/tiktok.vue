<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { yesterdayYmd } from '~/utils/dates';
import {
  brandedContentBlockedReason,
  canPublish,
  publishBlockedReason,
  postUrlFor,
  statusLabelFor,
  type CreatorInfo,
  type PrivacyLevel,
} from '~/utils/tiktok';

definePageMeta({ layout: false });

useHead({
  title: 'Publier sur TikTok — Revue de presse',
  meta: [{ name: 'robots', content: 'noindex, nofollow' }],
});

const CAPTION_LIMIT = 2200;

const date = ref(yesterdayYmd());
const caption = ref('');
const privacyLevel = ref<PrivacyLevel | null>(null);
const disableComment = ref(false);
const disableDuet = ref(false);
const disableStitch = ref(false);
const commercialContent = ref(false);
const yourBrand = ref(false);
const brandedContent = ref(false);

const publishing = ref(false);
const publishId = ref<string | null>(null);
const publishStatus = ref<string | null>(null);
const failure = ref<string | null>(null);
const statusNote = ref<string | null>(null);
const publishMode = ref<'direct' | 'inbox' | null>(null);
const postIds = ref<string[]>([]);

const {
  data: creator,
  pending: creatorPending,
  error: creatorError,
} = await useFetch<CreatorInfo>('/api/tiktok/creator-info', { lazy: true, server: false });

const videoUrl = computed(() => `/api/tiktok/render?date=${date.value}`);

const creatorErrorMessage = computed(() => {
  const error = creatorError.value as
    | { data?: { statusMessage?: string }; statusMessage?: string; message?: string }
    | null;

  return (
    error?.data?.statusMessage ||
    error?.statusMessage ||
    error?.message ||
    'raison inconnue'
  );
});

const { data: renders } = await useFetch<{ dates: string[] }>('/api/tiktok/renders', {
  lazy: true,
  server: false,
});

const availableDates = computed(() => renders.value?.dates ?? []);

watch(renders, (listing) => {
  const [latest] = listing?.dates ?? [];
  if (latest && !availableDates.value.includes(date.value)) {
    date.value = latest;
  }
});

watch(date, () => {
  publishId.value = null;
  publishStatus.value = null;
  publishMode.value = null;
  postIds.value = [];
  failure.value = null;
  statusNote.value = null;
});

const videoMissing = computed(
  () => availableDates.value.length > 0 && !availableDates.value.includes(date.value),
);

watch(creator, (info) => {
  if (info && privacyLevel.value && !info.privacyLevelOptions.includes(privacyLevel.value)) {
    privacyLevel.value = null;
  }
});

watch(privacyLevel, (level) => {
  if (brandedContentBlockedReason(level) !== null) {
    brandedContent.value = false;
  }
});

const choices = computed(() => ({
  privacyLevel: privacyLevel.value,
  commercialContent: commercialContent.value,
  yourBrand: yourBrand.value,
  brandedContent: brandedContent.value,
}));

const blockedReason = computed(() => {
  if (publishing.value) {
    return null;
  }
  if (publishId.value !== null) {
    return 'Cette journée a déjà été publiée. Choisissez-en une autre pour republier.';
  }
  if (videoMissing.value) {
    return 'Aucune vidéo rendue pour cette journée : choisissez-en une autre.';
  }

  return publishBlockedReason(choices.value);
});

const ready = computed(
  () =>
    canPublish(choices.value) &&
    !publishing.value &&
    !videoMissing.value &&
    publishId.value === null,
);

const declaration = computed(() => {
  if (!commercialContent.value) {
    return null;
  }
  if (brandedContent.value) {
    return 'En publiant, vous acceptez les Règles sur le contenu sponsorisé de TikTok.';
  }

  return 'En publiant, vous acceptez les conditions d’utilisation de la musique de TikTok.';
});

const statusLabel = computed(() =>
  publishStatus.value === null ? null : statusLabelFor(publishStatus.value),
);

const publishLabel = computed(() => {
  if (publishId.value !== null) {
    return publishMode.value === 'inbox' ? 'Brouillon envoyé à TikTok' : 'Publication envoyée';
  }

  return publishing.value ? 'Envoi en cours…' : 'Publier sur TikTok';
});

const publishedLinks = computed(() =>
  postIds.value.map((id) => ({ id, url: postUrlFor(creator.value?.username ?? null, id) })),
);

const dateChoices = computed(() =>
  availableDates.value.map((value) => ({
    value,
    label: new Date(`${value}T12:00:00`).toLocaleDateString('fr-FR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }),
  })),
);

async function poll(): Promise<void> {
  if (!publishId.value) {
    return;
  }

  for (let attempt = 0; attempt < 40; attempt += 1) {
    try {
      const result = await $fetch<{ status: string; failReason?: string; postIds?: string[] }>(
        '/api/tiktok/status',
        { query: { publishId: publishId.value } },
      );
      statusNote.value = null;
      publishStatus.value = result.status;
      if (result.postIds) {
        postIds.value = result.postIds;
      }
      if (result.status === 'PUBLISH_COMPLETE' || result.status === 'FAILED') {
        if (result.failReason) {
          failure.value = result.failReason;
        }
        return;
      }
    } catch {
      statusNote.value = 'Statut momentanément indisponible ; TikTok est toujours en train de traiter.';
    }
    await new Promise((resolve) => setTimeout(resolve, 3000));
  }

  statusNote.value = 'TikTok met plus de temps que prévu. Vérifiez le compte avant de republier.';
}

async function publish(): Promise<void> {
  failure.value = null;
  postIds.value = [];
  publishStatus.value = null;
  publishMode.value = null;
  publishing.value = true;

  try {
    const result = await $fetch<{ publishId: string; mode: 'direct' | 'inbox' }>('/api/tiktok/publish', {
      method: 'POST',
      body: {
        date: date.value,
        caption: caption.value,
        privacyLevel: privacyLevel.value,
        disableComment: disableComment.value,
        disableDuet: disableDuet.value,
        disableStitch: disableStitch.value,
        commercialContent: commercialContent.value,
        yourBrand: yourBrand.value,
        brandedContent: brandedContent.value,
      },
    });
    publishId.value = result.publishId;
    publishMode.value = result.mode;
    publishStatus.value = 'PROCESSING_UPLOAD';
    await poll();
  } catch (error: unknown) {
    const message = error as { statusMessage?: string; data?: { statusMessage?: string } };
    failure.value =
      message.data?.statusMessage ?? message.statusMessage ?? 'La publication a échoué.';
  } finally {
    publishing.value = false;
  }
}
</script>

<template>
  <div class="studio">
    <header class="studio__header">
      <p class="studio__eyebrow">Revue de presse</p>
      <h1 class="studio__title">Publier sur TikTok</h1>
    </header>

    <div class="studio__body">
      <section class="studio__preview" aria-label="Aperçu de la vidéo">
        <div class="phone">
          <video
            v-if="!videoMissing"
            :key="videoUrl"
            class="phone__video"
            :src="videoUrl"
            controls
            playsinline
            preload="auto"
          />
          <p v-else class="phone__empty">
            Aucune vidéo rendue pour le {{ date }}.
          </p>
        </div>
        <label class="field field--inline">
          <span class="field__label">Journée</span>
          <select v-model="date" class="field__input">
            <option v-for="choice in dateChoices" :key="choice.value" :value="choice.value">
              {{ choice.label }}
            </option>
          </select>
          <span v-if="dateChoices.length === 0" class="field__count">
            Aucune journée rendue pour l'instant.
          </span>
        </label>
      </section>

      <section class="studio__form">
        <p v-if="creatorPending || (!creator && !creatorError)" class="notice">
          Chargement du compte TikTok…
        </p>
        <p v-else-if="creatorError" class="notice notice--error">
          Compte TikTok indisponible&nbsp;: {{ creatorErrorMessage.replace(/`/g, '') }}
        </p>

        <template v-else-if="creator">
          <TikTokCreatorCard
            :nickname="creator.nickname"
            :avatar-url="creator.avatarUrl"
            :username="creator.username"
          />

          <label class="field">
            <span class="field__label">Légende</span>
            <textarea
              v-model="caption"
              class="field__input field__input--area"
              rows="3"
              :maxlength="CAPTION_LIMIT"
              placeholder="Les titres de la journée…"
            />
            <span class="field__count">{{ caption.length }} / {{ CAPTION_LIMIT }}</span>
          </label>

          <TikTokPrivacySelector
            v-model="privacyLevel"
            :options="creator.privacyLevelOptions"
          />

          <fieldset class="interactions">
            <legend class="interactions__legend">Interactions</legend>
            <label class="interactions__row">
              <input
                v-model="disableComment"
                type="checkbox"
                :disabled="creator.commentDisabled"
              />
              <span>Désactiver les commentaires</span>
              <em v-if="creator.commentDisabled" class="interactions__note">
                désactivés sur ce compte
              </em>
            </label>
            <label class="interactions__row">
              <input v-model="disableDuet" type="checkbox" :disabled="creator.duetDisabled" />
              <span>Désactiver les duos</span>
              <em v-if="creator.duetDisabled" class="interactions__note">
                indisponibles sur ce compte
              </em>
            </label>
            <label class="interactions__row">
              <input v-model="disableStitch" type="checkbox" :disabled="creator.stitchDisabled" />
              <span>Désactiver les coupes</span>
              <em v-if="creator.stitchDisabled" class="interactions__note">
                indisponibles sur ce compte
              </em>
            </label>
          </fieldset>

          <TikTokCommercialDisclosure
            v-model:enabled="commercialContent"
            v-model:your-brand="yourBrand"
            v-model:branded-content="brandedContent"
            :privacy-level="privacyLevel"
          />

          <button type="button" class="publish" :disabled="!ready" @click="publish">
            {{ publishLabel }}
          </button>

          <p v-if="blockedReason" class="studio__gate">{{ blockedReason }}</p>

          <p v-if="publishStatus" class="notice">{{ statusLabel }}</p>
          <p v-if="publishMode === 'inbox'" class="notice notice--inbox">
            TikTok n'autorise pas encore la publication directe pour cette application&nbsp;:
            la vidéo a été déposée comme brouillon dans l'application TikTok. Ouvrez-la pour
            finaliser la publication — la visibilité et les interactions choisies ici sont à
            confirmer sur place.
          </p>
          <p v-if="statusNote" class="notice">{{ statusNote }}</p>
          <p v-if="failure" class="notice notice--error">{{ failure }}</p>
          <p v-if="publishedLinks.length" class="notice notice--done">
            En ligne sur TikTok&nbsp;:
            <template v-for="(post, index) in publishedLinks" :key="post.id">
              <span v-if="index > 0">, </span>
              <a v-if="post.url" :href="post.url" target="_blank" rel="noopener noreferrer">
                voir la publication
              </a>
              <span v-else>{{ post.id }}</span>
            </template>
          </p>
        </template>
      </section>
    </div>
  </div>
</template>

<style scoped>
.studio {
  min-height: 100vh;
  padding: 2rem 1.5rem 4rem;
  background: var(--color-taupe-grey);
  font-family: Roboto, 'Roboto Fallback', sans-serif;
  color: var(--color-content-text);
}

.studio__header {
  max-width: 62rem;
  margin: 0 auto 1.75rem;
}

.studio__eyebrow {
  margin: 0;
  font-family: Signika, 'Signika Fallback', sans-serif;
  font-size: 0.8125rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--color-brand);
}

.studio__title {
  margin: 0.25rem 0 0;
  font-family: Signika, 'Signika Fallback', sans-serif;
  font-size: 1.75rem;
  font-weight: 600;
}

.studio__body {
  display: grid;
  grid-template-columns: minmax(0, 20rem) minmax(0, 1fr);
  gap: 2rem;
  max-width: 62rem;
  margin: 0 auto;
  align-items: start;
}

@media (max-width: 52rem) {
  .studio__body {
    grid-template-columns: minmax(0, 1fr);
  }
}

.phone {
  background: var(--color-content-background);
  border-radius: 18px;
  padding: 0.5rem;
  box-shadow: 0 10px 30px rgb(47 57 77 / 18%);
}

.phone__video {
  display: block;
  width: 100%;
  aspect-ratio: 9 / 16;
  border-radius: 12px;
  background: var(--color-black);
}

.phone__empty {
  display: grid;
  place-items: center;
  aspect-ratio: 9 / 16;
  margin: 0;
  padding: 1rem;
  text-align: center;
  font-size: 0.875rem;
  color: var(--color-content-font);
  background: var(--color-black);
  border-radius: 12px;
}

.studio__form {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
  padding: 1.5rem;
  background: var(--color-white);
  border: 1px solid var(--color-border);
  border-radius: 14px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
}

.field--inline {
  margin-top: 1rem;
}

.field__label {
  font-family: Signika, 'Signika Fallback', sans-serif;
  font-size: 0.9375rem;
}

.field__input {
  font: inherit;
  padding: 0.5rem 0.625rem;
  color: var(--color-content-text);
  background: var(--color-white);
  border: 1px solid var(--color-border);
  border-radius: 10px;
}

.field__input:focus-visible {
  outline: 2px solid var(--color-brand-active);
  outline-offset: 1px;
}

.field__input--area {
  resize: vertical;
}

.field__count {
  align-self: flex-end;
  font-size: 0.75rem;
  color: var(--color-light-grey);
}

.interactions {
  margin: 0;
  padding: 0;
  border: 0;
}

.interactions__legend {
  padding: 0;
  margin-bottom: 0.5rem;
  font-family: Signika, 'Signika Fallback', sans-serif;
  font-size: 0.9375rem;
}

.interactions__row {
  display: flex;
  align-items: center;
  gap: 0.625rem;
  padding: 0.375rem 0;
  font-size: 0.9375rem;
}

.interactions__row input {
  accent-color: var(--color-brand);
  width: 1rem;
  height: 1rem;
  margin: 0;
}

.interactions__note {
  font-size: 0.8125rem;
  font-style: normal;
  color: var(--color-light-grey);
}

.publish {
  font-family: Signika, 'Signika Fallback', sans-serif;
  font-size: 1rem;
  padding: 0.75rem 1rem;
  color: var(--color-white);
  background: var(--color-brand);
  border: 0;
  border-radius: 999px;
  cursor: pointer;
  transition: background-color 120ms ease;
}

.publish:hover:not(:disabled) {
  background: var(--color-brand-active);
}

.publish:disabled {
  background: var(--color-light-grey);
  cursor: not-allowed;
}

.studio__declaration,
.studio__gate {
  margin: 0;
  font-size: 0.8125rem;
  color: var(--color-light-grey);
}

.notice {
  margin: 0;
  padding: 0.625rem 0.75rem;
  font-size: 0.875rem;
  background: var(--color-taupe-grey);
  border-radius: 10px;
}

.notice--error {
  color: var(--color-content-text);
  background: color-mix(in srgb, var(--color-error) 22%, var(--color-white));
}

.notice--done {
  background: var(--color-vanity-metric-retweet-bg);
  color: var(--color-vanity-metric-retweet);
}

.notice--inbox {
  background: color-mix(in srgb, var(--color-brand-active) 18%, var(--color-white));
  color: var(--color-content-text);
}

.notice--done a {
  color: inherit;
  font-weight: 600;
}
</style>
