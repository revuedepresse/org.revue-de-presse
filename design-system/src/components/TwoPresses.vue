<script setup lang="ts">
import Tabs from './Tabs.vue';
import MetricsBar from './MetricsBar.vue';
import BlueskyPostCard, { type BlueskyPost } from './BlueskyPostCard.vue';
import ChoiceBar from './ChoiceBar.vue';
import { t } from '../utils/i18n';
import { FIELDS, TYPED, isIn } from '../utils/shortcut-keys';
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';

type Article = {
  handle: string;
  quote: string;
  href: string;
  day: string;
  avatar?: string;
  reposts: number;
  likes: number;
  card: BlueskyPost;
};
type Side = { label: string; tally: string; width: number; articles: Article[] };
type Period = {
  index: number;
  // How the address names it; see the page that owns the period.
  key: string;
  label: string;
  height: number;
  leader?: 0 | 1;
  title: string;
  // One per press: two side by side, or one on its own in an edition that
  // reads a single list.
  sides: Side[];
  verdict: string;
};

type View = { grain: string; label: string; periods: Period[] };

const props = defineProps<{
  heading: string;
  note: string;
  views: View[];
  // The reading the page wants open. Given one, the page owns it and keeps
  // it in the address; left out, the tabs keep it to themselves.
  reading?: string;
  // The years the review was collected for, and the one on screen: the
  // choice holds over every tab, since the whole review reads one year.
  years?: number[];
  year?: number;
  // How the periods are grouped. Given one, the page owns it and keeps it in
  // the address, so it survives a change of year; left out, the component
  // keeps it to itself.
  grain?: string;
  // The period to open on, by its key. Given one, the page owns the position
  // and keeps it in the address, so a week can be sent to somebody and Back
  // walks the weeks rather than leaving the review.
  period?: string;
}>();

const emit = defineEmits<{
  read: [string];
  moved: [string];
  year: [number];
  // The grain carries the period it lands on: the page writes both into the
  // address in one go, and a second write cannot drop the first.
  grain: [string, string | undefined];
}>();

// The room the drawing is given. Only the map can use the whole screen — a
// column of text read across a desktop is a worse read, not a better one —
// so leaving the map hands the room back.
const spread = ref(false);

// Closed on arrival: the method is read once, the review many times.
const aboutOpen = ref(false);

const opened = ref(props.reading ?? 'chronologie');

watch(
  () => props.reading,
  (now) => {
    if (now !== undefined) opened.value = now;
  },
);

watch(opened, (now) => {
  if (now !== 'carte') spread.value = false;
});

const read = (id: string): void => {
  if (props.reading === undefined) opened.value = id;
  emit('read', id);
};

const switchable = computed(() => (props.years ?? []).length > 1);

const yearChoices = computed(() =>
  (props.years ?? []).map((year) => ({ key: String(year), label: String(year) })),
);

const chooseYear = (id: string): void => {
  const year = Number(id);
  if (Number.isNaN(year) || year === props.year) return;
  emit('year', year);
};

const known = (which: string | undefined): string | undefined =>
  props.views.some((view) => view.grain === which) ? which : undefined;

const grain = ref(known(props.grain) ?? props.views[0]?.grain ?? 'week');

watch(
  () => props.grain,
  (asked) => {
    const next = known(asked);
    if (next !== undefined && next !== grain.value) grain.value = next;
  },
);
const view = computed(() => props.views.find((v) => v.grain === grain.value) ?? props.views[0]);
const periods = computed(() => view.value?.periods ?? []);

const whereIs = (key: string | undefined): number =>
  key === undefined ? -1 : periods.value.findIndex((period) => period.key === key);

const at = ref(Math.max(0, whereIs(props.period)));
const current = computed(() => periods.value[at.value]);

// The address asking for another period moves the reader there: that is what
// Back and Forward do, and what a link somebody sent opens on.
watch(
  () => props.period,
  (asked) => {
    const found = whereIs(asked);
    if (found >= 0 && found !== at.value) at.value = found;
  },
);

// A grain or a year change rebuilds the periods under us; a position kept
// from the list before would be a different week, or none.
watch(periods, () => {
  const found = whereIs(props.period);
  if (found >= 0) at.value = found;
  else at.value = Math.min(at.value, Math.max(0, periods.value.length - 1));
});

const go = (to: number): void => {
  const next = Math.min(Math.max(to, 0), periods.value.length - 1);
  if (next === at.value) return;
  at.value = next;
  const moved = periods.value[next];
  if (moved) emit('moved', moved.key);
};

// Changing grain keeps the reader near the same date rather than sending them
// back to the start of the collection.
const chooseGrain = (next: string): void => {
  const was = current.value?.label;
  grain.value = next;
  const moved = periods.value.findIndex((period) => period.label === was);
  at.value = moved >= 0 ? moved : Math.min(at.value, periods.value.length - 1);
  emit('grain', next, periods.value[at.value]?.key);
};

const shortcutsShown = ref(false);
const shortcutsDialog = ref<HTMLDialogElement | null>(null);

// showModal is what puts the sheet in the top layer, above the review frame
// that would otherwise clip it, and brings the backdrop, the focus handling
// and Escape with it. Where the method is missing the attribute still shows
// the sheet, which is the degradation, not the path a browser takes.
watch(shortcutsShown, (open) => {
  const sheet = shortcutsDialog.value;
  if (!sheet) return;
  if (open) {
    if (typeof sheet.showModal === 'function') sheet.showModal();
    else sheet.setAttribute('open', '');
    return;
  }
  if (typeof sheet.close === 'function') sheet.close();
  else sheet.removeAttribute('open');
});

// Only the keys that do something on the tab being read, then the ones that
// work on all of them.
const shortcuts = computed(() => {
  const escape = t('year-review.shortcuts.escape-key');
  const everywhere = {
    title: t('year-review.shortcuts.everywhere'),
    rows: [
      { does: t('year-review.shortcuts.show'), keys: ['?'] },
      { does: t('year-review.shortcuts.escape'), keys: [escape] },
    ],
  };
  if (opened.value === 'chronologie') {
    return [
      {
        title: t('year-review.timeline'),
        rows: [
          { does: t('year-review.shortcuts.previous'), keys: ['←'] },
          { does: t('year-review.shortcuts.next'), keys: ['→'] },
        ],
      },
      everywhere,
    ];
  }
  if (opened.value === 'carte') {
    return [
      {
        title: t('year-review.map'),
        rows: [
          { does: t('year-review.shortcuts.spread'), keys: ['F11'] },
          { does: t('year-review.shortcuts.narrow'), keys: [escape] },
        ],
      },
      everywhere,
    ];
  }
  return [
    {
      title: t('year-review.topics'),
      rows: [
        { does: t('year-review.shortcuts.next-keyword'), keys: ['J', '↓'] },
        { does: t('year-review.shortcuts.previous-keyword'), keys: ['K', '↑'] },
        { does: t('year-review.shortcuts.first-keyword'), keys: ['G G'] },
        { does: t('year-review.shortcuts.last-keyword'), keys: ['⇧ G'] },
        {
          does: t('year-review.shortcuts.open-keyword'),
          keys: [t('year-review.shortcuts.enter-key')],
        },
      ],
    },
    everywhere,
  ];
});

// Safari has no closedby: there, a press on the backdrop reaches the dialog
// itself, at a point outside its box.
const dismiss = (event: MouseEvent): void => {
  const sheet = shortcutsDialog.value;
  if (!sheet || event.target !== sheet || 'closedBy' in HTMLDialogElement.prototype) return;
  const box = sheet.getBoundingClientRect();
  const inside =
    event.clientX >= box.left &&
    event.clientX <= box.right &&
    event.clientY >= box.top &&
    event.clientY <= box.bottom;
  if (!inside) shortcutsShown.value = false;
};

const onKey = (event: KeyboardEvent): void => {
  if (event.defaultPrevented) return;

  const modified = event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;
  const walks = opened.value === 'chronologie' && !shortcutsShown.value;
  if (walks && !modified && !isIn(event, FIELDS)) {
    if (event.key === 'ArrowRight') go(at.value + 1);
    if (event.key === 'ArrowLeft') go(at.value - 1);
  }

  if (event.key === 'F11' && opened.value === 'carte' && !shortcutsShown.value) {
    // The page's own full screen rather than the browser's: what a reader
    // wants more of here is the map, not the window, and the browser's
    // version hides the address bar and the tabs for no gain.
    event.preventDefault();
    spread.value = !spread.value;
  }

  if (event.key === '?' && !isIn(event, TYPED)) {
    event.preventDefault();
    shortcutsShown.value = !shortcutsShown.value;
  }

  if (event.key === 'Escape') {
    // One step back at a time: the sheet first, the widened map only once
    // nothing is open over it. The sheet answers Escape itself, through its
    // close event, so this leaves the first press to it.
    if (shortcutsShown.value) shortcutsShown.value = false;
    else if (spread.value) spread.value = false;
  }
};

// On the document, so the keys answer before anything on the page is clicked.
onMounted(() => document.addEventListener('keydown', onKey));
onBeforeUnmount(() => document.removeEventListener('keydown', onKey));
</script>

<template>
  <main
    id="contenu-principal"
    class="rdp-presses"
    :class="spread ? 'rdp-presses--spread' : ''"
    data-test="weeks"
    tabindex="-1"
  >
    <header class="rdp-presses__head">
      <h1 class="rdp-presses__title">{{ heading }}</h1>
      <p class="rdp-presses__note">{{ note }}</p>
      <ChoiceBar
        v-if="switchable"
        data-test="year-switch"
        class="rdp-presses__years"
        :legend="t('year-review.year')"
        :chosen="String(year ?? '')"
        :choices="yearChoices"
        @choose="chooseYear"
      />
    </header>

    <Tabs
      :label="t('year-review.readings')"
      :tabs="[
        { id: 'chronologie', label: t('year-review.timeline') },
        { id: 'carte', label: t('year-review.map') },
        { id: 'sujets', label: t('year-review.topics') },
      ]"
      id-prefix="revue"
      :chosen="reading"
      @choose="read"
    >
      <template #chronologie>
        <p class="rdp-presses__position">{{ at + 1 }} / {{ periods.length }}</p>
        <fieldset class="rdp-presses__grains">
          <legend class="rdp-presses__grains-legend">{{ t('two-presses.grain') }}</legend>
          <label v-for="option in views" :key="option.grain" class="rdp-presses__grain">
            <input
              type="radio"
              name="rdp-presses-grain"
              :value="option.grain"
              :checked="option.grain === grain"
              @change="chooseGrain(option.grain)"
            />
            <span>{{ option.label }}</span>
          </label>
        </fieldset>
      <p class="rdp-presses__live" role="status">{{ current?.label }}</p>

      <div class="rdp-presses__strip">
        <ol class="rdp-presses__sparks" :style="{ '--weeks': periods.length }">
          <li v-for="(period, index) in periods" :key="period.title" class="rdp-presses__spark-slot">
            <button
              type="button"
              data-test="spark"
              tabindex="-1"
              class="rdp-presses__spark"
              :class="[
                period.leader === undefined ? '' : `rdp-presses__spark--${period.leader}`,
                index === at ? 'rdp-presses__spark--at' : '',
              ]"
              :style="{ '--spark-height': `${Math.max(period.height, 2)}%` }"
              :aria-current="index === at ? 'true' : undefined"
              :title="period.title"
              @click="go(index)"
            >
              <span class="rdp-presses__spark-name">{{ period.title }}</span>
            </button>
          </li>
        </ol>
        <input
          class="rdp-presses__slider"
          type="range"
          min="0"
          :max="periods.length - 1"
          :value="at"
          :aria-label="`${view?.label ?? ''} : ${current?.label ?? ''}`"
          @input="go(Number(($event.target as HTMLInputElement).value))"
        />
      </div>

      <section v-if="current" class="rdp-presses__week">
        <h2 class="rdp-presses__week-label">{{ current.label }}</h2>
        <p class="rdp-presses__verdict">{{ current.verdict }}</p>

        <div
          class="rdp-presses__columns"
          :class="current.sides.length < 2 ? 'rdp-presses__columns--alone' : ''"
        >
          <article
            v-for="(side, index) in current.sides"
            :key="side.label"
            class="rdp-presses__side"
            :class="`rdp-presses__side--${index}`"
          >
            <h3 class="rdp-presses__side-label">{{ side.label }}</h3>
            <p class="rdp-presses__tally">{{ side.tally }}</p>
            <div class="rdp-presses__track">
              <div class="rdp-presses__bar" data-test="bar" :style="{ '--bar-width': `${side.width}%` }" />
            </div>
            <ol class="rdp-presses__articles">
              <li v-for="article in side.articles" :key="article.href + article.quote">
                <BlueskyPostCard :post="article.card" />
              </li>
            </ol>
          </article>
        </div>

      </section>

      <nav class="rdp-presses__nav" :aria-label="t('year-review.steps')">
        <button
          type="button"
          class="rdp-presses__step"
          data-test="previous"
          :disabled="at === 0"
          @click="go(at - 1)"
        >
          {{ t(`two-presses.step.previous.${view?.grain === 'month' ? 'month' : 'week'}`) }}
        </button>
        <button
          type="button"
          class="rdp-presses__step"
          data-test="next"
          :disabled="at === periods.length - 1"
          @click="go(at + 1)"
        >
          {{ t(`two-presses.step.next.${view?.grain === 'month' ? 'month' : 'week'}`) }}
        </button>
      </nav>
      </template>

      <template #carte>
        <button
          v-if="opened === 'carte'"
          type="button"
          data-test="spread"
          class="rdp-presses__spread"
          :aria-pressed="spread ? 'true' : 'false'"
          @click="spread = !spread"
        >
          <svg
            class="rdp-presses__spread-mark"
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
            focusable="false"
          >
            <path
              v-if="spread"
              d="M10 4H8v4H4v2h6V4Zm4 0h2v4h4v2h-6V4Zm-4 16H8v-4H4v-2h6v6Zm4 0h2v-4h4v-2h-6v6Z"
            />
            <path v-else d="M4 4h6v2H6v4H4V4Zm10 0h6v6h-2V6h-4V4ZM4 14h2v4h4v2H4v-6Zm14 0h2v6h-6v-2h4v-4Z" />
          </svg>
          <span>{{ spread ? t('year-review.narrow') : t('year-review.spread') }}</span>
        </button>
        <slot name="map" />
      </template>

      <template #sujets>
        <slot name="topics" />
      </template>
    </Tabs>

    <button
      type="button"
      data-test="shortcuts-open"
      class="rdp-presses__shortcuts-open"
      aria-haspopup="dialog"
      :title="t('year-review.shortcuts.open')"
      :aria-label="t('year-review.shortcuts.open')"
      @click="shortcutsShown = true"
    >
      ?
    </button>

    <dialog
      ref="shortcutsDialog"
      data-test="shortcuts"
      class="rdp-presses__shortcuts"
      closedby="any"
      aria-labelledby="revue-raccourcis"
      @click="dismiss"
      @close="shortcutsShown = false"
    >
      <form method="dialog" class="rdp-presses__shortcuts-head">
        <h2 id="revue-raccourcis" class="rdp-presses__shortcuts-title">
          {{ t('year-review.shortcuts') }}
        </h2>
        <button
          type="submit"
          data-test="shortcuts-close"
          class="rdp-presses__shortcuts-close"
          :title="t('year-review.shortcuts.close')"
          :aria-label="t('year-review.shortcuts.close')"
          autofocus
        >
          <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
            <path d="m4 4 8 8m0-8-8 8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
          </svg>
        </button>
      </form>
      <div class="rdp-presses__shortcuts-body">
        <section
          v-for="group in shortcuts"
          :key="group.title"
          data-test="shortcuts-group"
          class="rdp-presses__shortcuts-group"
        >
          <h3 class="rdp-presses__shortcuts-heading">{{ group.title }}</h3>
          <dl class="rdp-presses__shortcuts-list">
            <div v-for="row in group.rows" :key="row.does" class="rdp-presses__shortcuts-row">
              <dt>{{ row.does }}</dt>
              <dd>
                <template v-for="(key, index) in row.keys" :key="key">
                  <template v-if="index > 0">{{ ` ${t('year-review.shortcuts.or')} ` }}</template>
                  <kbd>{{ key }}</kbd>
                </template>
              </dd>
            </div>
          </dl>
        </section>
      </div>
    </dialog>

    <section class="rdp-presses__about" data-test="about" aria-labelledby="revue-a-propos">
      <h2 id="revue-a-propos" class="rdp-presses__about-title">
        <button
          type="button"
          class="rdp-presses__about-toggle"
          data-test="about-toggle"
          :aria-expanded="aboutOpen ? 'true' : 'false'"
          aria-controls="revue-a-propos-note"
          @click="aboutOpen = !aboutOpen"
        >
          {{ t('year-review.about') }}
        </button>
      </h2>
      <div
        id="revue-a-propos-note"
        class="rdp-presses__about-note"
        data-test="about-fold"
        :hidden.attr="aboutOpen ? undefined : 'until-found'"
        @beforematch="aboutOpen = true"
      >
        <p>{{ t('year-review.about.source') }}</p>
        <p>{{ t('year-review.about.limit') }}</p>
        <p>{{ t('year-review.about.clusters') }}</p>
      </div>
    </section>

    <slot name="after" />
  </main>
</template>
