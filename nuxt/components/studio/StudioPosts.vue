<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { sourcesOf } from '@design-system/utils/sources';
import {
  cardOf, dayAndHourOf, FIRST_DAY, MOST_DAYS, moved, STUDIO_LISTS,
  type Offer, type OwnPost, type Render, type StudioList,
} from '~/utils/studio';
import StudioPick from '~/components/studio/StudioPick.vue';
import StudioStories from '~/components/studio/StudioStories.vue';
import { problemIn } from '~/composables/useStudio';

const emit = defineEmits<{ made: [render: Render]; unsure: [code: string]; 'signed-out': [] }>();
const { language, w, ask, problem } = useStudio();

const today = dayAndHourOf(Date.now() / 1_000, 'Europe/Paris').day;
const day = ref(today);
const list = ref<StudioList>('fr');
const days = ref(1);
const offer = ref<Offer | null>(null);
const chosen = ref<OwnPost[]>([]);
const ownsPictures = ref(false);
const busy = ref(false);
const failure = ref<string | null>(null);

const names = new Map(['fr', 'coop-medias', 'us'].flatMap((name) => sourcesOf(name).roster).map((row) => [row.handle, row.displayName]));
const outlet = (handle: string): string => names.get(handle) ?? handle;
const aboutOf = ({ story }: OwnPost): string => [w('about'), outlet(story.outlet), story.headline === null ? '' : `— ${story.headline}`].join(' ').trim();
const short = (post: OwnPost): string => (post.text.length > 60 ? `${post.text.slice(0, 57)}…` : post.text);

const missing = computed(() => Math.max(0, (offer.value?.fewest ?? 0) - chosen.value.length));
const full = computed(() => chosen.value.length >= (offer.value?.most ?? 0));
const hasPictures = computed(() => chosen.value.some((post) => post.pictures > 0));
const isChosen = (post: OwnPost): boolean => chosen.value.some(({ uri }) => uri === post.uri);

let latest = 0;
async function look(): Promise<void> {
  const asked = (latest += 1);
  busy.value = true;
  failure.value = null;
  try {
    const answer = await ask<Offer>('posts', { query: { day: day.value, list: list.value, days: days.value } });
    if (asked !== latest) return;
    offer.value = answer;
    chosen.value = chosen.value.flatMap((post) => answer.posts.find(({ uri }) => uri === post.uri) ?? []);
  } catch (error) {
    if (asked !== latest) return;
    offer.value = null;
    fail(error);
  } finally {
    if (asked === latest) busy.value = false;
  }
}

function fail(error: unknown): void {
  const code = problemIn(error);
  if (code === 'signed-out') emit('signed-out');
  else failure.value = code;
}

function pick(post: OwnPost): void {
  chosen.value = isChosen(post) ? chosen.value.filter(({ uri }) => uri !== post.uri) : [...chosen.value, post];
}

async function shift(event: Event, index: number, by: -1 | 1): Promise<void> {
  const button = event.currentTarget;
  chosen.value = moved(chosen.value, index, by);
  await nextTick();
  if (button instanceof HTMLElement) button.focus();
}

async function make(): Promise<void> {
  busy.value = true;
  failure.value = null;
  try {
    emit('made', await ask<Render>('renders', {
      method: 'POST',
      body: {
        day: day.value, days: days.value, list: list.value,
        uris: chosen.value.map(({ uri }) => uri), ownsPictures: hasPictures.value && ownsPictures.value,
      },
    }));
  } catch (error) {
    const code = problemIn(error);
    if (code === 'no-answer' || code === 'render-pending') emit('unsure', code);
    else fail(error);
  } finally {
    busy.value = false;
  }
}

watch([day, list], () => {
  days.value = 1;
  chosen.value = [];
});
watch([day, list, days], () => void look(), { immediate: true });
</script>

<template>
  <section aria-labelledby="studio-posts">
    <div class="studio-card">
      <h2 id="studio-posts">{{ w('stepPosts') }}</h2>
      <div class="studio-row">
        <label>{{ w('day') }} <input v-model.lazy="day" type="date" required :min="FIRST_DAY" :max="today" /></label>
        <label>
          {{ w('list') }}
          <select v-model="list">
            <option v-for="name in STUDIO_LISTS" :key="name" :value="name">{{ w(`list-${name}`) }}</option>
          </select>
        </label>
      </div>
      <p class="studio-hint">{{ w('postsHint') }}</p>

      <p v-if="failure" class="studio-problem" role="alert">{{ problem(failure) }}</p>
      <p role="status" class="studio-hint">{{ busy ? w('loading') : '' }}</p>

      <template v-if="offer">
        <p v-if="offer.posts.length === 0">{{ w('noPosts') }}</p>
        <div class="studio-row">
          <button v-if="days < MOST_DAYS && missing > 0" type="button" class="studio-quiet" :disabled="busy" @click="days += 1">{{ w('earlier') }}</button>
          <button type="button" class="studio-quiet" :disabled="busy" @click="look">{{ w('check') }}</button>
          <span v-if="days > 1" class="studio-hint">{{ w('daysAdded', { n: days }) }}</span>
        </div>
      </template>
    </div>

    <template v-if="offer">
      <template v-if="offer.posts.length">
        <h3>{{ w('yourPosts') }} ({{ offer.posts.length }})</h3>
        <ul class="studio-picks studio-posts">
          <StudioPick
            v-for="post in offer.posts"
            :key="post.uri"
            :post="cardOf(post)"
            :locale="language === 'fr' ? 'fr-FR' : 'en-GB'"
            :title="post.text"
            :note="aboutOf(post)"
            :label="w('pick', { post: short(post) })"
            :checked="isChosen(post)"
            :disabled="full && !isChosen(post)"
            hide-metrics
            @pick="pick(post)"
          />
        </ul>
      </template>

      <details :open="offer.posts.length === 0">
        <summary>{{ w('stories') }} ({{ offer.stories.length }})</summary>
        <p class="studio-hint">{{ w('storiesHint', { fewest: offer.fewest, most: offer.most }) }}</p>
        <StudioStories :stories="offer.stories" :list="list" :outlet="outlet" :posts="offer.posts" :chosen="chosen" :full="full" @pick="pick" />
      </details>

      <div class="studio-card">
        <template v-if="chosen.length">
          <h3>{{ w('chosen') }}</h3>
          <ol class="studio-order">
            <li v-for="(post, index) in chosen" :key="post.uri">
              <span>{{ short(post) }}</span>
              <button type="button" class="studio-quiet" :aria-disabled="index === 0" :aria-label="w('up', { post: short(post) })" @click="shift($event, index, -1)">↑</button>
              <button type="button" class="studio-quiet" :aria-disabled="index === chosen.length - 1" :aria-label="w('down', { post: short(post) })" @click="shift($event, index, 1)">↓</button>
            </li>
          </ol>
        </template>
        <p role="status">
          {{ missing > 0 ? w('missing', { n: missing, fewest: offer.fewest, most: offer.most }) : w('enough', { n: chosen.length, most: offer.most }) }}
        </p>

        <label v-if="hasPictures" class="studio-tick">
          <input v-model="ownsPictures" type="checkbox" />
          <span>{{ w('pictures') }}<span class="studio-hint">{{ w('picturesWithout') }}</span></span>
        </label>

        <button type="button" class="studio-go" :disabled="busy || missing > 0" @click="make">{{ busy ? w('working') : w('make') }}</button>
      </div>
    </template>
  </section>
</template>
