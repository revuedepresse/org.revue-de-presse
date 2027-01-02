<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import StudioPosts from '~/components/studio/StudioPosts.vue';
import StudioPublications from '~/components/studio/StudioPublications.vue';
import StudioPublish from '~/components/studio/StudioPublish.vue';
import { problemIn } from '~/composables/useStudio';
import { isSettling, type StudioAccount, type Publication, type Render } from '~/utils/studio';
import { languageFrom, type StudioLanguage } from '~/utils/studio-messages';

definePageMeta({ layout: false });

const key = String(useRoute().params.key);

const cookie = useCookie<StudioLanguage | null>('studio_language', { path: '/studio', sameSite: 'lax', maxAge: 31_536_000 });
const accepted = useRequestHeaders(['accept-language'])['accept-language'];
useState<StudioLanguage>('studio-language', () => (cookie.value === 'fr' || cookie.value === 'en' ? cookie.value : languageFrom(accepted)));
const { language, w, ask, problem, date } = useStudio();
const approved = useRuntimeConfig().public.studioApproved;

useHead({
  title: () => `${w('title')} — Revue de presse`,
  htmlAttrs: { lang: language },
  meta: [
    { name: 'robots', content: 'noindex' },
    { name: 'description', content: () => w('lead') },
  ],
});

const account = ref<StudioAccount | null>(null);
const known = ref(false);
const handle = ref('');
const render = ref<Render | null>(null);
const publications = ref<Publication[]>([]);
const username = ref<string | null>(null);
const busy = ref(false);
const failure = ref<string | null>(null);
const again = ref(false);

const edition = computed(() => (language.value === 'fr'
  ? { terms: '/fr-FR/conditions-utilisation', privacy: '/fr-FR/mentions-legales' }
  : { terms: '/en-US/terms-of-use', privacy: '/en-US/legal-notice' }));
const beingMade = computed(() => render.value !== null && ['queued', 'rendering'].includes(render.value.state));
const choosing = computed(() => again.value || render.value === null || ['failed', 'gone'].includes(render.value.state));

function speak(next: StudioLanguage): void {
  language.value = next;
  cookie.value = next;
}

function fail(error: unknown): void {
  const code = problemIn(error);
  if (code === 'signed-out') {
    account.value = null;
    render.value = null;
    publications.value = [];
  }
  failure.value = code;
}

async function readBoth(): Promise<void> {
  const [latest, posts] = await Promise.all([
    ask<{ render: Render | null }>('renders/latest'),
    ask<{ publications: Publication[] }>('publications'),
  ]);
  render.value = latest.render;
  publications.value = posts.publications;
}

// What we asked for may still be under way after the answer was lost, so what
// there is gets read again for a while.
let unsureUntil = 0;
function unsure(code: string): void {
  if (code === 'no-answer') unsureUntil = Date.now() + 60_000;
  failure.value = code;
  void readBoth().catch(fail);
}

function disconnected(confirmed: boolean): void {
  if (account.value) account.value.tiktok = false;
  failure.value = confirmed ? null : 'notRevoked';
  void readBoth().catch(fail);
}

async function open(): Promise<void> {
  try {
    account.value = await ask<StudioAccount>('account');
    await readBoth();
  } catch (error) {
    if (problemIn(error) !== 'signed-out') fail(error);
  } finally {
    known.value = true;
  }
}

async function signIn(): Promise<void> {
  busy.value = true;
  failure.value = null;
  try {
    const { url } = await ask<{ url: string }>('bluesky/start', { method: 'POST', body: { handle: handle.value, key } });
    window.location.assign(url);
  } catch (error) {
    fail(error);
    busy.value = false;
  }
}

async function signOut(): Promise<void> {
  await ask('session', { method: 'DELETE' }).catch(() => undefined);
  window.location.assign(`/studio/${key}`);
}

function made(next: Render): void {
  render.value = next;
  again.value = false;
}

function sent(publication: Publication, as: string | null): void {
  username.value = as;
  publications.value = [publication, ...publications.value];
  if (['refused', 'failed'].includes(publication.state)) return;
  render.value = null;
}

async function follow(): Promise<void> {
  if (account.value === null || document.hidden) return;
  if (Date.now() < unsureUntil) await readBoth();
  if (beingMade.value && render.value) render.value = await ask<Render>(`renders/${render.value.id}`);
  for (const publication of publications.value.filter(isSettling)) {
    const next = await ask<Publication>(`publications/${publication.id}`);
    publications.value = publications.value.map((one) => (one.id === next.id ? next : one));
  }
  if (publications.value.some(({ state, dueAt }) => state === 'scheduled' && dueAt * 1_000 <= Date.now())) await readBoth();
}

let timer: ReturnType<typeof setTimeout> | undefined;
let left = false;
const keepFollowing = (): void => {
  timer = setTimeout(async () => {
    await follow().catch((error: unknown) => {
      if (problemIn(error) === 'signed-out') fail(error);
    });
    if (!left) keepFollowing();
  }, 5_000);
};

onMounted(async () => {
  const address = new URL(window.location.href);
  failure.value = address.searchParams.get('problem');
  address.searchParams.delete('problem');
  window.history.replaceState(window.history.state, '', address);
  await open();
  keepFollowing();
});
onBeforeUnmount(() => {
  left = true;
  clearTimeout(timer);
});
</script>

<template>
  <div class="studio">
    <header>
      <div class="studio-row studio-language" role="group" :aria-label="w('language')">
        <button type="button" class="studio-quiet" lang="fr" :aria-pressed="language === 'fr'" @click="speak('fr')">Français</button>
        <button type="button" class="studio-quiet" lang="en" :aria-pressed="language === 'en'" @click="speak('en')">English</button>
      </div>
      <h1>{{ w('title') }}</h1>
      <p class="studio-lead">{{ w('lead') }}</p>
    </header>

    <main>
      <p class="studio-rule"><strong>{{ w('ownWork') }}</strong></p>
      <p v-if="!approved" class="studio-rule">{{ w('unapproved') }}</p>
      <p v-if="failure" class="studio-problem" role="alert">{{ problem(failure) }}</p>

      <section v-if="!account" class="studio-card" aria-labelledby="studio-sign-in">
        <h2 id="studio-sign-in">{{ w('stepSignIn') }}</h2>
        <p>{{ w('open') }}</p>
        <form @submit.prevent="signIn">
          <label class="studio-field">
            {{ w('handle') }}
            <input v-model="handle" type="text" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" aria-describedby="studio-handle" />
            <span id="studio-handle" class="studio-hint">{{ w('handleHint') }}</span>
          </label>
          <button type="submit" class="studio-go" :disabled="busy || !known">{{ busy ? w('working') : w('signIn') }}</button>
          <p class="studio-hint">{{ w('signInNote') }}</p>
        </form>
      </section>

      <template v-else>
        <div class="studio-row">
          <p>{{ w('signedInAs') }} <strong>&#64;{{ account.handle }}</strong></p>
          <button type="button" class="studio-quiet" @click="signOut">{{ w('signOut') }}</button>
        </div>

        <StudioPosts v-if="choosing && !beingMade" @made="made" @unsure="unsure" @signed-out="account = null" />

        <section v-if="render" class="studio-card" aria-labelledby="studio-preview">
          <h2 id="studio-preview">{{ w('stepPreview') }}</h2>
          <p v-if="render.state !== 'ready'" role="status">{{ w(`render-${render.state}`, { n: render.place }) }}</p>
          <template v-else>
            <video v-if="render.video" :key="render.video" :src="render.video" :aria-label="w('preview')" controls playsinline preload="metadata" />
            <p v-if="render.endsAt" class="studio-hint">{{ w('keptUntil', { date: date(render.endsAt) }) }}</p>
            <button v-if="!again" type="button" class="studio-quiet" @click="again = true">{{ w('another') }}</button>
          </template>
        </section>

        <StudioPublish
          v-if="render?.state === 'ready'"
          :key="render.id"
          :render="render"
          :connected="account.tiktok"
          @sent="sent"
          @unsure="unsure"
          @disconnected="disconnected"
          @signed-out="account = null"
        />
        <StudioPublications :publications="publications" :username="username" @changed="readBoth().catch(fail)" />
      </template>
    </main>

    <footer>
      <p>{{ w('runBy') }}</p>
      <ul>
        <li><a :href="edition.terms">{{ w('terms') }}</a></li>
        <li><a :href="edition.privacy">{{ w('privacy') }}</a></li>
        <li><a href="mailto:contact@revue-de-presse.org">{{ w('report') }}</a></li>
      </ul>
    </footer>
  </div>
</template>

<style>
.studio, .studio * { box-sizing: border-box; }
.studio { max-width: calc(568px + 2 * var(--separation-2)); margin: 0 auto; padding: 1.5rem var(--separation-2) 4rem; color: var(--color-content-text); font: 1rem/1.5 Roboto, 'Roboto Fallback', sans-serif; }
.studio h1, .studio h2, .studio h3 { font-family: Signika, 'Signika Fallback', sans-serif; line-height: 1.25; margin: 0 0 0.75rem; }
.studio h1 { font-size: 1.75rem; margin-top: 1rem; }
.studio h2 { font-size: 1.25rem; }
.studio h3 { font-size: 1rem; margin-top: 1.25rem; }
.studio-card > h3:first-child { margin-top: 0; }
:where(.studio) p { margin: 0 0 0.75rem; }
:where(.studio) a { color: var(--color-brand); }
:where(.studio) :is(ul, ol) { margin: 0 0 1rem; padding: 0; list-style: none; }
.studio-lead { font-size: 1.125rem; }
.studio-card { background: var(--color-white); border: 1px solid var(--color-border); border-radius: 14px; padding: 1.25rem; margin: 1.25rem 0; }
.studio-rule { border-left: 4px solid var(--color-brand); padding: 0.25rem 0 0.25rem 0.75rem; }
.studio-problem { background: color-mix(in srgb, var(--color-error) 22%, var(--color-white)); border-radius: 10px; padding: 0.625rem 0.75rem; }
.studio-hint { display: block; font-size: 0.875rem; color: var(--color-light-grey); }
.studio-row { display: flex; flex-wrap: wrap; gap: 0.75rem; align-items: center; margin-bottom: 0.75rem; }
.studio-row p { margin: 0; }
.studio-language { justify-content: flex-end; }
.studio input:not([type='checkbox'], [type='radio']), .studio select, .studio textarea { display: block; font: inherit; color: inherit; background: var(--color-white); border: 1px solid var(--color-border); border-radius: 10px; padding: 0.5rem 0.625rem; min-height: 2.75rem; max-width: 100%; }
.studio-field, .studio textarea { display: block; width: 100%; }
.studio-field input { width: 100%; }
.studio fieldset { border: 0; margin: 1.25rem 0; padding: 0; min-width: 0; }
.studio legend { padding: 0; font-weight: 600; margin-bottom: 0.25rem; }
.studio-tick { display: flex; gap: 0.75rem; align-items: flex-start; padding: 0.5rem 0; }
.studio input[type='checkbox'], .studio input[type='radio'] { flex: none; width: 1.25rem; height: 1.25rem; margin: 0.125rem 0 0; accent-color: var(--color-brand); }
.studio-nested { margin-left: 2rem; }
.studio button { font: inherit; border-radius: 999px; padding: 0.5rem 1rem; min-height: 2.75rem; cursor: pointer; }
.studio-field { margin-bottom: 0.75rem; }
.studio form .studio-go { margin-bottom: 0.75rem; }
.studio-go { color: var(--color-white); background: var(--color-brand); border: 1px solid var(--color-brand); }
.studio-go:hover:not(:disabled) { background: var(--color-brand-hover); }
.studio-quiet { color: var(--color-brand); background: var(--color-white); border: 1px solid var(--color-border); }
.studio-quiet[aria-pressed='true'] { border: 2px solid var(--color-brand); font-weight: 600; }
.studio button:disabled, .studio button[aria-disabled='true'] { opacity: 0.55; cursor: not-allowed; }
.studio :focus-visible { outline: 3px solid var(--color-brand); outline-offset: 2px; }
.studio-publications > li { border-top: 1px solid var(--color-taupe-grey); padding: 0.5rem 0; }
.studio main { min-height: 100svh; }
.studio-state { display: grid; margin-top: 0.75rem; font-size: 0.875rem; }
.studio-state > *, .studio-state::after { grid-area: 1 / 1; margin: 0; }
.studio-state::after { content: attr(data-longest); visibility: hidden; }
.studio-state > :empty { display: none; }
.studio-loading::before { content: ''; display: inline-block; width: 1em; height: 1em; margin-right: 0.5rem; vertical-align: -0.125em; border: 2px solid var(--color-border); border-top-color: var(--color-brand); border-radius: 50%; animation: studio-turn 1s linear infinite; }
@keyframes studio-turn { to { transform: rotate(1turn); } }
@media (prefers-reduced-motion: reduce) { .studio-loading::before { animation: none; } }
.studio-count { display: inline-block; min-width: 4ch; font-variant-numeric: tabular-nums; }
.studio-room { min-height: 100svh; }
.studio-waiting .studio-pick { filter: grayscale(1); opacity: 0.55; }
.studio-waiting .studio-pick label { cursor: progress; }
.studio-blank { height: 4.25rem; background: var(--color-white); border: 1px solid var(--color-border); border-radius: var(--radius-default); opacity: 0.55; }
.studio-picks { display: grid; gap: var(--separation-1); }
.studio-pick { min-width: 0; }
.studio-pick-row { display: grid; grid-template-columns: auto minmax(0, 1fr); background: var(--color-white); border: 1px solid var(--color-border); border-radius: var(--radius-default); }
.studio-pick-row > label { display: grid; place-items: center; min-width: 2.75rem; cursor: pointer; }
.studio-pick-row:has(:checked) { border-color: var(--color-brand); box-shadow: inset 0 0 0 1px var(--color-brand); }
.studio .studio-fold { display: flex; gap: 0.5rem; align-items: center; width: 100%; padding: 0.625rem 0.75rem 0.625rem 0; color: inherit; background: none; border: 0; border-radius: var(--radius-default); text-align: left; }
.studio-fold-words { flex: 1; min-width: 0; }
.studio-fold-words > * { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; overflow-wrap: anywhere; }
.studio-stories .studio-fold-title { font-weight: 600; }
.studio-fold svg { flex: none; }
.studio-fold[aria-expanded='true'] svg { transform: rotate(180deg); }
.studio-unfolded { margin: var(--separation-1) 0 var(--separation-2); }
.studio-notice { grid-column: 2; min-height: 2lh; margin: 0; padding-right: 0.75rem; font-size: 0.875rem; font-weight: 600; color: var(--color-brand); }
.studio-comment { grid-column: 2; justify-self: start; padding: 0.25rem 0 0.75rem; }
.studio summary { cursor: pointer; padding: 0.625rem 0; font-weight: 600; }
.studio-words { white-space: pre-line; overflow-wrap: anywhere; }
.studio-order { counter-reset: place; }
.studio-order li { display: flex; gap: 0.5rem; align-items: center; padding: 0.25rem 0; counter-increment: place; }
.studio-order li::before { content: counter(place) '.'; }
.studio-order li > span { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.studio-creator { display: flex; flex-wrap: wrap; gap: 0.75rem; align-items: center; }
.studio-creator p { margin: 0; flex: 1; }
.studio-creator img { border-radius: 50%; }
.studio video { display: block; width: min(100%, 20rem); aspect-ratio: 9 / 16; margin: 0 auto 0.75rem; background: var(--color-black); border-radius: 14px; }
.studio-unseen { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
</style>
