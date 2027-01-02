<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { sourcesOf } from '@design-system/utils/sources';
import {
  cardOf, dayAndHourOf, FIRST_DAY, inPlace, MOST_DAYS, moved, STUDIO_LISTS,
  type Offer, type Offered, type OwnPost, type Render, type Story, type StudioList,
} from '~/utils/studio';
import StudioPick from '~/components/studio/StudioPick.vue';
import StudioStories from '~/components/studio/StudioStories.vue';
import { problemIn } from '~/composables/useStudio';

const emit = defineEmits<{ made: [render: Render]; unsure: [code: string]; 'signed-out': [] }>();
const { language, w, ask, problem } = useStudio();

const today = dayAndHourOf(Date.now() / 1_000, 'Europe/Paris').day;
const day = ref(today);
const typed = ref(today);
const list = ref<StudioList>('fr');
const offer = ref<Offered | null>(null);
const chosen = ref<OwnPost[]>([]);
const ownsPictures = ref(false);
const loading = ref(false);
const making = ref(false);
const failure = ref<string | null>(null);
const makingFailure = ref<string | null>(null);
// Stories ticked before their post exists, and those whose post came since.
const asked = ref(new Map<string, 'wanted' | 'added'>());
const refused = ref<string | null>(null);
const view = ref<'posts' | 'stories' | null>(null);
// Room kept under the lists from a request until the next pick, so that what
// arrives moves nothing on screen.
const holdsRoom = ref(true);

const names = new Map(['fr', 'coop-medias', 'us'].flatMap((name) => sourcesOf(name).roster).map((row) => [row.handle, row.displayName]));
const outlet = (handle: string): string => names.get(handle) ?? handle;
const aboutOf = ({ story }: OwnPost): string => [w('about'), outlet(story.outlet), story.headline === null ? '' : `— ${story.headline}`].join(' ').trim();
const short = (post: OwnPost): string => (post.text.length > 60 ? `${post.text.slice(0, 57)}…` : post.text);

const missing = computed(() => Math.max(0, (offer.value?.fewest ?? 0) - chosen.value.length));
const full = computed(() => chosen.value.length >= (offer.value?.most ?? 0));
const hasPictures = computed(() => chosen.value.some((post) => post.pictures > 0));
const isChosen = (post: OwnPost): boolean => chosen.value.some(({ uri }) => uri === post.uri);

const isStale = computed(() => offer.value !== null && (offer.value.day !== day.value || offer.value.list !== list.value));
const waits = computed(() => loading.value || isStale.value);
const isLast = computed(() => offer.value?.days === MOST_DAYS);
const cannotAdd = computed(() => offer.value === null || waits.value || isLast.value);
const shown = computed(() => view.value ?? (offer.value?.posts.length === 0 ? 'stories' : 'posts'));

const state = computed((): string => {
  if (loading.value) return w('loadingPosts');
  if (offer.value === null || failure.value !== null) return '';
  const found = w('found', { n: offer.value.posts.length, days: offer.value.days });
  if (full.value) return `${found} ${w('fullVideo', { most: offer.value.most })}`;
  if (isLast.value) return `${found} ${w('lastDay', { days: MOST_DAYS })}`;

  return offer.value.posts.length < offer.value.most ? `${found} ${w('addDay')}` : found;
});

// The longest line the state can hold, which sets its height at any width.
const longest = computed((): string => {
  const most = offer.value?.most ?? 10;
  const endings = [w('fullVideo', { most }), w('lastDay', { days: MOST_DAYS }), w('addDay')].map((ending) => `${w('found', { n: most, days: MOST_DAYS })} ${ending}`);

  return [w('loadingPosts'), ...endings].reduce((one, other) => (other.length > one.length ? other : one));
});

let latest = 0;
async function read(days: number): Promise<Offered> {
  const query = { day: day.value, list: list.value, days };
  const once = async (): Promise<Offered> => ({ ...(await ask<Offer>('posts', { query })), ...query });
  try {
    return await once();
  } catch (error) {
    // Bluesky is slow to gather a day it was not asked for lately, and quick after that.
    if (!['no-answer', 'bluesky-unavailable'].includes(problemIn(error))) throw error;

    return await once();
  }
}

async function look(days: number): Promise<void> {
  const turn = (latest += 1);
  loading.value = true;
  failure.value = null;
  holdsRoom.value = true;
  try {
    const answer = await read(days);
    if (turn !== latest) return;
    const before = isStale.value ? [] : (offer.value?.posts ?? []);
    offer.value = { ...answer, posts: inPlace(before, answer.posts) };
    chosen.value = chosen.value.flatMap((post) => answer.posts.find(({ uri }) => uri === post.uri) ?? []);
    addWanted(answer.posts);
  } catch (error) {
    if (turn !== latest) return;
    const code = problemIn(error);
    if (code === 'signed-out') emit('signed-out');
    else failure.value = code === 'no-answer' ? 'notLoaded' : code;
  } finally {
    if (turn === latest) loading.value = false;
  }
}

const again = (): Promise<void> => look(isStale.value ? 1 : (offer.value?.days ?? 1));
function addDay(): void {
  if (!cannotAdd.value && offer.value) void look(offer.value.days + 1);
}

function pick(post: OwnPost): void {
  refused.value = null;
  if (waits.value) return;
  holdsRoom.value = false;
  if (full.value && !isChosen(post)) {
    refused.value = post.uri;

    return;
  }
  asked.value.delete(post.story.url);
  chosen.value = isChosen(post) ? chosen.value.filter(({ uri }) => uri !== post.uri) : [...chosen.value, post];
}

function want(story: Story): void {
  if (waits.value) return;
  refused.value = null;
  if (!asked.value.delete(story.url)) asked.value.set(story.url, 'wanted');
}

// The posts written since about the stories that were ticked.
function addWanted(posts: OwnPost[]): void {
  for (const [url, state] of asked.value) {
    const post = posts.find(({ story }) => story.url === url);
    if (state !== 'wanted' || !post || full.value) continue;
    if (!isChosen(post)) chosen.value = [...chosen.value, post];
    asked.value.set(url, 'added');
  }
}

async function shift(event: Event, index: number, by: -1 | 1): Promise<void> {
  const button = event.currentTarget;
  chosen.value = moved(chosen.value, index, by);
  await nextTick();
  if (button instanceof HTMLElement) button.focus();
}

async function make(): Promise<void> {
  if (offer.value === null || waits.value) return;
  const { day: from, days, list: of } = offer.value;
  making.value = true;
  makingFailure.value = null;
  try {
    emit('made', await ask<Render>('renders', {
      method: 'POST',
      body: {
        day: from, days, list: of,
        uris: chosen.value.map(({ uri }) => uri), ownsPictures: hasPictures.value && ownsPictures.value,
      },
    }));
  } catch (error) {
    const code = problemIn(error);
    if (code === 'no-answer' || code === 'render-pending') emit('unsure', code);
    else if (code === 'signed-out') emit('signed-out');
    else makingFailure.value = code;
  } finally {
    making.value = false;
  }
}

// A date typed by hand passes through other dates, and through none.
let settling: ReturnType<typeof setTimeout> | undefined;
watch(typed, (next) => {
  clearTimeout(settling);
  settling = setTimeout(() => {
    if (next >= FIRST_DAY && next <= today) day.value = next;
  }, 400);
});
onBeforeUnmount(() => clearTimeout(settling));

watch([day, list], () => {
  chosen.value = [];
  asked.value = new Map();
  refused.value = null;
  void look(1);
});
void look(1);
</script>

<template>
  <section aria-labelledby="studio-posts">
    <div class="studio-card">
      <h2 id="studio-posts">{{ w('stepPosts') }}</h2>
      <div class="studio-row">
        <label>{{ w('day') }} <input v-model="typed" type="date" required :min="FIRST_DAY" :max="today" /></label>
        <label>
          {{ w('list') }}
          <select v-model="list">
            <option v-for="name in STUDIO_LISTS" :key="name" :value="name">{{ w(`list-${name}`) }}</option>
          </select>
        </label>
      </div>
      <p class="studio-hint">{{ w('postsHint') }}</p>

      <div class="studio-row">
        <button type="button" class="studio-quiet" :aria-disabled="cannotAdd" aria-describedby="studio-state" @click="addDay">{{ w('earlier') }}</button>
        <button type="button" class="studio-quiet" :aria-disabled="loading" @click="loading || again()">{{ w('check') }}</button>
      </div>
      <div class="studio-state" :data-longest="longest">
        <p id="studio-state" role="status" :class="{ 'studio-loading': loading }">{{ state }}</p>
        <p v-if="failure" class="studio-problem" role="alert">{{ problem(failure) }}</p>
      </div>
    </div>

    <div class="studio-lists" :class="{ 'studio-room': holdsRoom }">
      <div class="studio-row" role="group" :aria-label="w('show')">
        <button type="button" class="studio-quiet" :aria-pressed="shown === 'posts'" @click="view = 'posts'">{{ w('yourPosts') }} <span class="studio-count">({{ offer?.posts.length ?? '…' }})</span></button>
        <button type="button" class="studio-quiet" :aria-pressed="shown === 'stories'" @click="view = 'stories'">{{ w('stories') }} <span class="studio-count">({{ offer?.stories.length ?? '…' }})</span></button>
      </div>

      <ul v-if="offer === null && loading" class="studio-picks" aria-hidden="true">
        <li v-for="n in 6" :key="n" class="studio-blank" />
      </ul>
      <div v-else-if="offer" :aria-busy="waits" :class="{ 'studio-waiting': waits }">
        <template v-if="shown === 'posts'">
          <p v-if="offer.posts.length === 0">{{ w('noPosts') }}</p>
          <ul v-else class="studio-picks studio-posts">
            <StudioPick
              v-for="post in offer.posts"
              :key="post.uri"
              :post="cardOf(post)"
              :locale="language === 'fr' ? 'fr-FR' : 'en-GB'"
              :title="post.text"
              :note="aboutOf(post)"
              :label="w('pick', { post: short(post) })"
              :checked="isChosen(post)"
              :disabled="waits"
              :notice="refused === post.uri ? w('refused') : undefined"
              :hide-metrics="post.metrics === undefined"
              @pick="pick(post)"
            />
          </ul>
        </template>
        <template v-else>
          <p class="studio-hint">{{ w('storiesHint', { fewest: offer.fewest, most: offer.most }) }}</p>
          <StudioStories :stories="offer.stories" :list="offer.list" :outlet="outlet" :posts="offer.posts" :chosen="chosen" :asked="asked" :refused="refused" :waits="waits" @pick="pick" @want="want" />
        </template>
      </div>
    </div>

    <div v-if="offer" class="studio-card">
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

      <button type="button" class="studio-go" :disabled="making || waits || missing > 0" @click="make">{{ making ? w('working') : w('make') }}</button>
      <p v-if="makingFailure" class="studio-problem" role="alert">{{ problem(makingFailure) }}</p>
    </div>
  </section>
</template>
