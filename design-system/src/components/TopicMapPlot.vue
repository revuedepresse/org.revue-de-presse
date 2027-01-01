<template>
  <figure class="rdp-topic-map" role="group" :aria-labelledby="`${figureId}-caption`">
    <figcaption class="rdp-topic-map__caption rdp-topic-map__caption--quiet" :id="`${figureId}-caption`">
      {{ caption }}
      <span class="rdp-topic-map__caption-alternative" data-test="table-elsewhere">{{
        t('topic-map.table-elsewhere', {}, locale)
      }}</span>
    </figcaption>


    <div class="rdp-topic-map__controls-row">
      <ChoiceBar
        data-test="arrangement"
        class="rdp-topic-map__arrangement"
        :legend="t('topic-map.arrangement', {}, locale)"
        :chosen="how"
        :choices="arrangements"
        @choose="arrange"
      />

      <ChoiceBar
        v-if="anyHolder"
        data-test="holding"
        class="rdp-topic-map__holding-choice"
        :legend="t('topic-map.holding', {}, locale)"
        :chosen="holding"
        :choices="holdings"
        @choose="showHolders"
      />
    </div>

    <svg
      v-if="dots.length > 0"
      :data-finish-ties="applied.has('ties') ? 'true' : 'false'"
      :data-finish-labels="applied.has('labels') ? 'true' : 'false'"
      :data-finish-rings="applied.has('rings') ? 'true' : 'false'"
      :data-finish-volume="applied.has('volume') ? 'true' : 'false'"
      :data-finish-regions="applied.has('regions') ? 'true' : 'false'"
      :data-finish-legend="applied.has('legend') ? 'true' : 'false'"
      :data-finish-spacing="applied.has('spacing') ? 'true' : 'false'"
      :id="`${figureId}-plot`"
      :data-arrangement="how"
      ref="plot"
      class="rdp-topic-map__plot"
      :class="dragging !== undefined ? 'rdp-topic-map__plot--dragging' : ''"
      @pointermove="carry"
      @pointerup="letGo"
      @pointercancel="letGo"
      @pointerleave="over = undefined"
      @click="pressedGround"
      :viewBox="`0 0 ${field.width} ${field.height}`"
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
      focusable="false"
    >
      <g
        v-for="family in halos"
        :key="family.id"
        data-test="family"
        class="rdp-topic-map__family"
      >
        <circle
          class="rdp-topic-map__family-ground"
          :cx="family.x"
          :cy="family.y"
          :r="family.r"
        ></circle>
      </g>
      <line
        v-for="tie in laidOutTies"
        :key="`${tie.handle}-${tie.to}`"
        data-test="tie"
        class="rdp-topic-map__tie"
        :class="lit(tie) ? 'rdp-topic-map__tie--lit' : ''"
        :x1="tie.x1"
        :y1="tie.y1"
        :x2="tie.x2"
        :y2="tie.y2"
      ></line>
      <line
        v-for="link in laidOutLinks"
        :key="`${link.from}-${link.to}`"
        class="rdp-topic-map__link"
        :x1="link.x1"
        :y1="link.y1"
        :x2="link.x2"
        :y2="link.y2"
      ></line>
      <circle
        v-for="dot in laidOutDots"
        :key="`target-${dot.id}`"
        data-test="target"
        class="rdp-topic-map__target"
        :cx="dot.cx"
        :cy="dot.cy"
        :r="targetFor(dot.r)"
        @mouseenter="point(dot.id)"
        @mouseleave="over = undefined"
        @click="read(dot.id)"
        @pointerdown.prevent="takeHold(keyOfDot(dot.id), $event)"
      ></circle>

      <circle
        v-for="(dot, order) in laidOutDots"
        :key="dot.id"
        data-test="dot"
        class="rdp-topic-map__dot"
        :data-read="chosen === dot.id ? 'true' : 'false'"
        :class="rest(dot.id) ? 'rdp-topic-map__dot--aside' : ''"
        :data-family-slot="familySlot(dot)"
        :data-volume="applied.has('volume') ? volumeStep(dot) : undefined"
        :cx="dot.cx"
        :cy="dot.cy"
        :r="dot.r"
        :style="{ '--dot-delay': `${(order % 12) * 60}ms` }"
        @mouseenter="point(dot.id)"
        @mouseleave="over = undefined"
        @click="read(dot.id)"
        @pointerdown.prevent="takeHold(keyOfDot(dot.id), $event)"
      >
      </circle>

      <text
        v-for="name in names"
        :key="`name-${name.id}`"
        data-test="label"
        :data-id="name.id"
        class="rdp-topic-map__label"
        :class="rest(name.id) ? 'rdp-topic-map__label--aside' : ''"
        :x="name.x"
        :y="name.y"
        text-anchor="middle"
        @mouseenter="point(name.id)"
        @mouseleave="over = undefined"
        @click="read(name.id)"
      >{{ name.label }}</text>


      <g v-if="holding === 'shown' && holderNodes.length > 0" class="rdp-topic-map__holders" data-test="holders">
        <g
          v-for="tie in holderTies"
          :key="tie.key"
          data-test="holding-tie"
          :data-kind="tie.kind"
        >
          <line
            class="rdp-topic-map__holding"
            :x1="tie.x1"
            :y1="tie.y1"
            :x2="tie.x2"
            :y2="tie.y2"
          />
          <title>{{ tie.says }}</title>
        </g>
      </g>

      <g
        v-for="mark in laidOutMarks"
        :key="mark.handle"
        data-test="outlet"
        class="rdp-topic-map__outlet"
        :class="rest(mark.handle) ? 'rdp-topic-map__outlet--aside' : ''"
        @mouseenter="point(mark.handle)"
        @mouseleave="over = undefined"
        @click="read(mark.handle)"
        @pointerdown.prevent="takeHold(keyOfMark(mark.handle), $event)"
      >
        <image
          v-if="mark.avatar && !broken.has(mark.handle) && !lost.has(mark.avatar)"
          class="rdp-topic-map__face"
          :href="mark.avatar"
          :x="mark.cx - mark.r"
          :y="mark.cy - mark.r"
          :width="mark.r * 2"
          :height="mark.r * 2"
          preserveAspectRatio="xMidYMid slice"
          @error="broken.add(mark.handle)"
        ></image>
        <circle
          v-else
          class="rdp-topic-map__faceless"
          :cx="mark.cx"
          :cy="mark.cy"
          :r="mark.r"
        ></circle>
        <circle
          class="rdp-topic-map__ring"
          :cx="mark.cx"
          :cy="mark.cy"
          :r="mark.r"
        ></circle>
      </g>

      <g v-if="holding === 'shown' && holderNodes.length > 0" class="rdp-topic-map__holders" data-test="holders">
        <g
          v-for="holder in holderNodes"
          :key="holder.id"
          data-test="holder"
          :data-kind="holder.kind"
          class="rdp-topic-map__holder"
          @mouseenter="point(holder.id)"
          @mouseleave="over = undefined"
          @click="readHolder(holder)"
          @pointerdown.prevent="takeHold(keyOfHolder(holder.id), $event)"
        >
          <rect
            class="rdp-topic-map__holder-mark"
            :x="holder.x - HOLDER_MARK / 2"
            :y="holder.y - HOLDER_MARK / 2"
            :width="HOLDER_MARK"
            :height="HOLDER_MARK"
            rx="0.6"
          />
          <text
            data-test="holder-name"
            class="rdp-topic-map__holder-name"
            :x="holder.x"
            :y="holder.y - 2.4"
            text-anchor="middle"
          >{{ holder.label }}</text>
          <title>{{ holderSays(holder) }}</title>
        </g>
      </g>

    </svg>

    <p class="rdp-topic-map__ground">
      {{ t('topic-map.ground', { articles: exact(articles), regions }) }}
    </p>

    <dl v-if="applied.has('legend')" class="rdp-topic-map__legend" data-test="map-legend">
      <div class="rdp-topic-map__legend-entry">
        <span class="rdp-topic-map__legend-mark rdp-topic-map__legend-mark--dot" aria-hidden="true"></span>
        <dd>{{ t('topic-map.legend.dot', {}, locale) }}</dd>
      </div>
      <div class="rdp-topic-map__legend-entry">
        <span class="rdp-topic-map__legend-mark rdp-topic-map__legend-mark--size" aria-hidden="true"></span>
        <dd>{{ t('topic-map.legend.size', {}, locale) }}</dd>
      </div>
      <template v-if="anyHolder">
        <div class="rdp-topic-map__legend-entry">
          <span class="rdp-topic-map__legend-mark rdp-topic-map__legend-mark--holder" aria-hidden="true"></span>
          <dd>{{ t('topic-map.legend.mark', {}, locale) }}</dd>
        </div>
        <div
          v-for="kind in kindsDrawn"
          :key="kind"
          class="rdp-topic-map__legend-entry"
          :data-kind="kind"
        >
          <span class="rdp-topic-map__legend-mark rdp-topic-map__legend-mark--tie" aria-hidden="true"></span>
          <dd>{{ t(`topic-map.holding.kind.${kind}`, {}, locale) }}</dd>
        </div>
      </template>
    </dl>


    <p
      v-for="(credit, at) in holderCredits"
      :key="`${credit.source} ${credit.asOf}`"
      class="rdp-topic-map__credit"
      data-test="holding-credit"
    >
      {{
        at === 0
          ? t('topic-map.holding.credit', { asOf: credit.asOf }, locale)
          : t('topic-map.holding.credit.older', credit, locale)
      }}
      <a :href="credit.source" rel="noreferrer nofollow noopener" target="_blank">{{
        t('topic-map.holding.credit.source', {}, locale)
      }}</a>
    </p>

    <TopicMapReading
      :at="reading"
      :cards="cards"
      :words="shown?.words"
      :press="shown?.press"
      :presses="shown?.presses"
      :holder="shown?.holder"
      :holder-page="shown?.holderPage"
      :subject-at="subjectAt"
      :open="cards.length > 0"
      :pending="pending"
      :asked="shown !== undefined"
      :year="year"
      :failed="failed"
      :attributed="reading?.articles"
      :back-to="`${figureId}-plot`"
      :locale="locale"
      @again="emit('again')"
    />

  </figure>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { creditsOf, financedTitles, HOLDER_MARK, holderMarks, type Holder, type HolderMark } from '../utils/holder-marks';
import { enclosing } from '../utils/family-ring';
import { fieldOf, spreadAcross, type Field } from '../utils/plot-field';
import { heatAt, SETTLING, type ForceNode, type LayoutEngine } from '../utils/ports/layout';
import { customLayoutEngine } from '../utils/adapters/custom/layout';
import { facesLost } from '../utils/faces';
import { t, type Locale, getLocale } from '../utils/i18n';
import { wordsOfLabel } from '../utils/publications-by-words';
import TopicMapReading from './TopicMapReading.vue';
import ChoiceBar from './ChoiceBar.vue';
import {
  finishesFor,
  FINISHES,
  FINISHES_BY_DEFAULT,
  type Finish,
} from '../utils/topic-map-finishes';
import {
  ARRANGEMENTS,
  ARRANGEMENTS_WITH_HOLDERS,
  homesOf,
  type Arrangement,
  type Holding,
} from '../utils/topic-map-arrangements';
import { holderHomes } from '../utils/holder-homes';
import type { BlueskyPost } from './BlueskyPostCard.vue';
import { formatCount, formatDate, formatExactCount } from '../utils/intl';

type Dot = {
  id: number;
  label: string;
  cx: number;
  cy: number;
  r: number;
  articles: number;
  // How many distinct titles carried it: the breadth beside the loudness.
  carriers?: number;
  family?: number;
  // The words it is matched on when its publications are read.
  keywords?: string[];
  // The press that carried it, widest first.
  outlets?: string[];
};

// A family of subjects: the level above a dot. It has no place of its own —
// it is drawn around wherever its subjects are at this moment.
type Family = { id: number; label: string; articles: number };

type Link = { from: number; to: number; x1: number; y1: number; x2: number; y2: number };

type Mark = {
  handle: string;
  cx: number;
  cy: number;
  r: number;
  articles: number;
  avatar?: string;
  // The subjects this outlet carried, widest first.
  subjects?: string[];
};

type Tie = { handle: string; to: number; x1: number; y1: number; x2: number; y2: number };

const props = defineProps<{
  /** The simulation to use; the custom engine when absent. */
  engine?: LayoutEngine;
  /** Which refinements to apply; every one of them when not said. */
  finishes?: Finish[];
  /** How the subjects are arranged; by proximity when not said. */
  arrangement?: Arrangement;
  /** Whether who holds the titles is drawn; it is when not said. */
  holding?: Holding;
  /** The address of the subjects reading, for a picked subject to lead to. */
  subjectsAt?: string;
  figureId: string;
  caption: string;
  articles: number;
  regions: number;
  dots: Dot[];
  links: Link[];
  marks?: Mark[];
  ties?: Tie[];
  // Who holds the titles drawn here, where the record says.
  holders?: Holder[];
  families?: Family[];
  // The articles the page fetched for the subject whose keyword was opened.
  publications?: { key: string; posts: BlueskyPost[] };
  // Passed through to the panel, which says what happened.
  year?: number;
  failed?: boolean;
  /** The key of the list being fetched, which an address may ask for before
   *  a reader has pointed at anything. */
  asking?: string;
  pending?: boolean;
  locale?: Locale;
}>();

const emit = defineEmits<{
  open: [{ key: string; subjects: number[] }];
  again: [];
  finishes: [Finish[]];
  arrange: [Arrangement];
  holding: [Holding];
}>();

const engine = computed<LayoutEngine>(() => props.engine ?? customLayoutEngine);

// Held here as well as announced, so the switches work on their own and a
// page that wants to remember the choice may still take it from the event.
const chosenFinishes = ref<ReadonlySet<Finish>>(
  props.finishes === undefined ? FINISHES_BY_DEFAULT : new Set(props.finishes),
);

watch(
  () => props.finishes,
  (said) => {
    chosenFinishes.value = said === undefined ? FINISHES_BY_DEFAULT : new Set(said);
  },
);

// What the view asks for, unless a caller insists. The switches are gone:
// a reader chooses a disposition and whether to see who holds what, and the
// finishes that suit those choices follow from them. A page that passes
// `finishes` explicitly still wins, so a deep link can say something else.
const applied = computed((): ReadonlySet<Finish> =>
  props.finishes === undefined
    ? finishesFor({ arrangement: how.value, holding: holding.value })
    : chosenFinishes.value,
);

const toggle = (finish: Finish, on: boolean): void => {
  const now = new Set(applied.value);

  if (on) now.add(finish);
  else now.delete(finish);

  chosenFinishes.value = now;
  emit('finishes', FINISHES.filter((one) => now.has(one)));
};

// The drawing the reader sees: the projection's own coordinates, relaxed so
// that marks stop covering one another, and moved by hand when a reader
// drags one. The projection remains the home every mark is sprung to.
const live = ref(new Map<string, { x: number; y: number }>());

// The box the figure holds, measured rather than assumed: the drawing is
// laid across whatever room the page gives it, and relaid when that changes.
const box = ref({ width: 0, height: 0 });
const field = computed<Field>(() => fieldOf(box.value.width, box.value.height));

// The projection's coordinates, spread over that room. Radii are left alone:
// a wider field means more space between the subjects, not bigger ones.
const across = (cx: number): number => spreadAcross(cx, field.value);
const spreadDots = computed(() => props.dots.map((dot) => ({ ...dot, cx: across(dot.cx) })));
const spreadMarks = computed(() =>
  (props.marks ?? []).map((mark) => ({ ...mark, cx: across(mark.cx) })),
);

const keyOfDot = (id: number): string => `s${id}`;
const keyOfMark = (handle: string): string => `o${handle}`;
const keyOfHolder = (id: string): string => `h${id}`;

const placed = (key: string, fallback: { cx: number; cy: number }) =>
  live.value.get(key) ?? { x: fallback.cx, y: fallback.cy };

// Field units: the field is 100 units tall at any screen size, so on a phone
// one unit is about 2.5 points.
const TARGET_FLOOR = 5;

const targetFor = (r: number): number => Math.max(r, TARGET_FLOOR);

const laidOutDots = computed(() =>
  spreadDots.value.map((dot) => {
    const at = placed(keyOfDot(dot.id), dot);
    return { ...dot, cx: at.x, cy: at.y };
  }),
);

const laidOutMarks = computed(() =>
  spreadMarks.value.map((mark) => {
    const at = placed(keyOfMark(mark.handle), mark);
    return { ...mark, cx: at.x, cy: at.y };
  }),
);


const holderSeats = computed((): HolderMark[] =>
  holderMarks(
    props.holders ?? [],
    laidOutMarks.value.map((mark) => ({ handle: mark.handle, x: mark.cx, y: mark.cy })),
    undefined,
    field.value,
  ),
);

// Where each holder is drawn: the simulation's place for it once it has one,
// so a holder a reader has moved stays where it was put.
const holderNodes = computed((): HolderMark[] =>
  holderSeats.value.map((holder) => {
    const at = placed(keyOfHolder(holder.id), { cx: holder.x, cy: holder.y });

    return { ...holder, x: at.x, y: at.y };
  }),
);

// Who holds a title is a second reading of the same drawing: it is offered
// rather than imposed, because it doubles what the map carries.
const holding = ref<Holding>(props.holding ?? 'shown');
const anyHolder = computed(() => (props.holders ?? []).length > 0);

const holdings = computed(() =>
  (['shown', 'hidden'] as const).map((key) => ({
    key,
    label: t(`topic-map.holding.${key}`, {}, props.locale),
    hint: t(`topic-map.holding.${key}.hint`, {}, props.locale),
    short: t(`topic-map.holding.${key}.short`, {}, props.locale),
  })),
);

const showHolders = (key: string): void => {
  holding.value = key === 'hidden' ? 'hidden' : 'shown';
  emit('holding', holding.value);
};

watch(
  () => props.holding,
  (said) => {
    holding.value = said ?? 'shown';
  },
);

const holderTies = computed(() =>
  holderNodes.value.flatMap((holder) =>
    holder.holds.flatMap((handle) => {
      const outlet = laidOutMarks.value.find((mark) => mark.handle === handle);

      if (outlet === undefined) return [];

      const chain = holder.through[handle] ?? [];

      return [
        {
          key: `${holder.id}-${handle}`,
          kind: holder.kind,
          says:
            chain.length === 0
              ? `${holder.label} → ${titleSaid(holder.id, handle)}`
              : `${holder.label} → ${chain.join(' → ')} → ${titleSaid(holder.id, handle)}`,
          x1: holder.x,
          y1: holder.y,
          x2: outlet.cx,
          y2: outlet.cy,
        },
      ];
    }),
  ),
);

const holderCredits = computed(() =>
  creditsOf(props.holders ?? []).map(({ source, asOf, holders }) => {
    // Split rather than parsed whole: `new Date('2024-12-17')` is UTC midnight,
    // which reads as November west of Greenwich.
    const [year, month, day] = asOf.split('-').map(Number);

    return {
      source,
      holders: holders.join(', '),
      asOf: formatDate(
        new Date(year ?? 0, (month ?? 1) - 1, day ?? 1),
        'monthYear',
        props.locale ?? getLocale(),
      ),
    };
  }),
);

// A title as its holder is said to reach it: funding is not owning.
const titleSaid = (id: string, handle: string): string =>
  financedTitles(props.holders ?? [], id).includes(handle)
    ? t('topic-map.holding.financed', { title: handle }, props.locale)
    : handle;

// What a holder holds, and through what, in the reader's own words.
const holderSays = (holder: HolderMark): string =>
  holder.holds
    .map((handle) => {
      const chain = holder.through[handle] ?? [];

      const title = titleSaid(holder.id, handle);

      return chain.length === 0 ? title : `${title} (via ${chain.join(' → ')})`;
    })
    .join(', ');

const whereDot = (id: number) => laidOutDots.value.find((dot) => dot.id === id);

const laidOutLinks = computed(() =>
  props.links.flatMap((link) => {
    const from = whereDot(link.from);
    const to = whereDot(link.to);
    if (!from || !to) return [];
    return [{ ...link, x1: from.cx, y1: from.cy, x2: to.cx, y2: to.cy }];
  }),
);

const laidOutTies = computed(() =>
  (props.ties ?? []).flatMap((tie) => {
    const from = laidOutMarks.value.find((mark) => mark.handle === tie.handle);
    const to = whereDot(tie.to);
    if (!from || !to) return [];
    return [{ ...tie, x1: from.cx, y1: from.cy, x2: to.cx, y2: to.cy }];
  }),
);

// Room between the outermost subject and its family's ring, so the ring
// reads as holding the subjects rather than touching them.
const FAMILY_ROOM = 2.4;


// A ring says "these subjects sit together". Arranged by volume they do not,
// so there is nothing for a ring to hold.
const RINGED: Arrangement[] = ['reading', 'families'];

const halos = computed(() =>
  (RINGED.includes(how.value) ? (props.families ?? []) : []).flatMap((family) => {
    const members = laidOutDots.value
      .filter((dot) => dot.family === family.id)
      .map((dot) => ({ x: dot.cx, y: dot.cy, r: dot.r }));
    const ring = enclosing(members, FAMILY_ROOM);
    return ring
      ? [{ ...family, ...ring }]
      : [];
  }),
);

// A subject's name, written under its node. Measured from the rendered
// labels at 2.6px: a glyph averages 1.35 units wide.
const NAME_SIZE = 2.6;
const NAME_GLYPH = 1.35;
const NAME_GAP = 1.2;

type NameBox = { x1: number; y1: number; x2: number; y2: number };

const clashes = (one: NameBox, other: NameBox): boolean =>
  one.x1 < other.x2 && other.x1 < one.x2 && one.y1 < other.y2 && other.y1 < one.y2;


const names = computed(() => {
  const taken: NameBox[] = [];
  const written: { id: number; label: string; x: number; y: number }[] = [];
  const byWeight = laidOutDots.value.toSorted((a, b) => b.articles - a.articles);
  const { width, height } = field.value;
  for (const dot of byWeight) {
    const half = (dot.label.length * NAME_GLYPH) / 2;
    const under = dot.cy + dot.r + NAME_GAP + NAME_SIZE;
    const over = dot.cy - dot.r - NAME_GAP;
    const y = under + 1 > height && over - NAME_SIZE >= 0 ? over : under;
    const x = Math.min(Math.max(dot.cx, half), Math.max(half, width - half));
    const placed = Math.min(Math.max(y, NAME_SIZE), height - 1);
    const box: NameBox = { x1: x - half, y1: placed - NAME_SIZE, x2: x + half, y2: placed + 1 };
    if (taken.some((other) => clashes(other, box))) continue;
    taken.push(box);
    written.push({ id: dot.id, label: dot.label, x, y: placed });
  }
  return written;
});

// The bodies the simulation moves, and the ties between them.
let bodies: ForceNode[] = [];
let springs: { a: string; b: string }[] = [];
let frame = 0;
let heat = 0;

const publish = (): void => {
  live.value = new Map(bodies.map((body) => [body.id, { x: body.x, y: body.y }]));
};

// Which arrangement the drawing is in. Held here as well as announced, so the
// drawing works on its own and a page may keep the choice in its address.
const asked = ref<Arrangement>(props.arrangement ?? 'reading');
const how = computed<Arrangement>(
  () => onOffer.value.find((candidate) => candidate === asked.value) ?? 'reading',
);

// Which weight the green reads. Volume is what the radius already says, so
// the drawing opens agreeing with itself; breadth is the question a reader
// asks next.
// One hue to a family, widest family first, so that the most of the drawing
// wears the hues standing clearest on the grey. Eleven is as far as the set
// goes: a twelfth cannot be told from the other eleven and stay visible on
// that ground at once, so the family carrying least takes the page's grey.
const FAMILY_SLOTS = 11;

const ranked = computed(() => {
  const families = props.families ?? [];
  const widest = families.toSorted(
    (one, other) => other.articles - one.articles || one.id - other.id,
  );
  return new Map(widest.slice(0, FAMILY_SLOTS).map((family, place) => [family.id, place + 1]));
});

const familySlot = (dot: { family?: number }): string | undefined => {
  if (dot.family === undefined) return undefined;
  const slot = ranked.value.get(dot.family);
  return slot === undefined ? undefined : String(slot);
};

const onOffer = computed(() => (anyHolder.value ? ARRANGEMENTS_WITH_HOLDERS : ARRANGEMENTS));

const arrangements = computed(() =>
  onOffer.value.map((key) => ({
    key,
    label: t(`topic-map.arrangement.${key}`, {}, props.locale),
    hint: t(`topic-map.arrangement.${key}.hint`, {}, props.locale),
    short: t(`topic-map.arrangement.${key}.short`, {}, props.locale),
  })),
);

const arrange = (key: string): void => {
  asked.value = onOffer.value.find((candidate) => candidate === key) ?? 'reading';
  build();
  warm();
  emit('arrange', how.value);
};

watch(
  () => props.arrangement,
  (said = 'reading') => {
    if (said === asked.value) return;
    asked.value = said;
    build();
    warm();
  },
);

const build = (): void => {
  const homes = homesOf(spreadDots.value, field.value, how.value);
  const homeOf = (dot: { id: number; cx: number; cy: number }) =>
    homes.get(dot.id) ?? { x: dot.cx, y: dot.cy };

  // A title stands among the subjects it is tied to, so it travels with them
  // rather than staying where the projection left it.
  const standing = (handle: string, fallback: { cx: number; cy: number }) => {
    const among = (props.ties ?? [])
      .filter((tie) => tie.handle === handle)
      .flatMap((tie) => {
        const dot = spreadDots.value.find((candidate) => candidate.id === tie.to);
        return dot ? [homeOf(dot)] : [];
      });
    if (among.length === 0) return { x: fallback.cx, y: fallback.cy };
    return {
      x: among.reduce((sum, at) => sum + at.x, 0) / among.length,
      y: among.reduce((sum, at) => sum + at.y, 0) / among.length,
    };
  };

  const byHolder =
    how.value === 'holders'
      ? holderHomes(
          props.holders ?? [],
          spreadMarks.value.map((mark) => mark.handle),
          field.value,
        )
      : new Map<string, { x: number; y: number }>();

  bodies = [
    ...spreadDots.value.map((dot) => ({
      id: keyOfDot(dot.id),
      x: dot.cx,
      y: dot.cy,
      homeX: homeOf(dot).x,
      homeY: homeOf(dot).y,
      r: dot.r,
    })),
    ...spreadMarks.value.map((mark) => ({
      id: keyOfMark(mark.handle),
      x: mark.cx,
      y: mark.cy,
      homeX: byHolder.get(mark.handle)?.x ?? standing(mark.handle, mark).x,
      homeY: byHolder.get(mark.handle)?.y ?? standing(mark.handle, mark).y,
      r: mark.r,
    })),
  ];
  for (const holder of holderSeats.value) {
    bodies.push({
      id: keyOfHolder(holder.id),
      x: holder.x,
      y: holder.y,
      homeX: holder.x,
      homeY: holder.y,
      r: HOLDER_MARK / 2,
    });
  }

  const drawn = new Set(laidOutMarks.value.map((mark) => mark.handle));

  springs = [
    ...props.links.map((link) => ({ a: keyOfDot(link.from), b: keyOfDot(link.to) })),
    ...(props.ties ?? []).map((tie) => ({ a: keyOfMark(tie.handle), b: keyOfDot(tie.to) })),
    // A holder is held beside the titles it holds, wherever those settle:
    // without this it keeps only the seat it was given and drifts away from
    // them as soon as an arrangement moves them.
    ...holderSeats.value.flatMap((holder) =>
      holder.holds
        .filter((handle) => drawn.has(handle))
        .map((handle) => ({ a: keyOfHolder(holder.id), b: keyOfMark(handle) })),
    ),
  ];
  const byKey = new Map(bodies.map((body) => [body.id, body]));

  anchored = holderSeats.value
    .map((holder) => ({
      holder: byKey.get(keyOfHolder(holder.id)),
      titles: holder.holds
        .map((handle) => byKey.get(keyOfMark(handle)))
        .filter((body): body is NonNullable<typeof body> => body !== undefined),
    }))
    .filter(
      (one): one is { holder: NonNullable<typeof one.holder>; titles: typeof one.titles } =>
        one.holder !== undefined && one.titles.length > 0,
    );

  publish();
};

// A holder's home is the middle of what it holds, read afresh each tick: a
// seat worked out once anchors it where its titles stood before the current
// arrangement moved them, and the home pull then holds it there against the
// ties, which are six times weaker.
const reseat = (): void => {
  for (const { holder, titles } of anchored) {
    holder.homeX = titles.reduce((sum, one) => sum + one.x, 0) / titles.length;
    holder.homeY = titles.reduce((sum, one) => sum + one.y, 0) / titles.length;
  }
};

const stillness = (): boolean =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const run = (): void => {
  if (typeof requestAnimationFrame !== 'function') return;
  cancelAnimationFrame(frame);
  const now = (): number =>
    typeof performance === 'object' && typeof performance.now === 'function'
      ? performance.now()
      : Date.now();
  const began = now();
  const tick = (): void => {
    const elapsed = now() - began;
    heat = heatAt(elapsed, SETTLING);
    reseat();
    engine.value.step(bodies, springs, heat, field.value, breathing.value);
    publish();
    if (elapsed < SETTLING) frame = requestAnimationFrame(tick);
    else heat = 0;
  };
  frame = requestAnimationFrame(tick);
};

const warm = (): void => {
  if (stillness()) {
    // No animation for a reader who asked for less movement: the layout
    // arrives already settled. reseat() must interleave, so this drives step.
    for (let tick = 0; tick < 160; tick += 1) {
      reseat();
      engine.value.step(bodies, springs, Math.max(0.05, 1 - tick / 160), field.value, breathing.value);
    }
    publish();
    heat = 0;
    return;
  }
  run();
};

let anchored: { holder: ForceNode; titles: ForceNode[] }[] = [];

// Which fifth of the subjects a subject's size puts it in: the shade says
// how much it carried, where before only its width did.
const volumeSteps = computed((): Map<number, number> => {
  const bySize = [...props.dots].toSorted((a, b) => a.r - b.r);
  const steps = new Map<number, number>();

  bySize.forEach((dot, rank) => {
    steps.set(dot.id, Math.min(5, 1 + Math.floor((rank / Math.max(1, bySize.length)) * 5)));
  });

  return steps;
});

const volumeStep = (dot: { id: number }): number => volumeSteps.value.get(dot.id) ?? 1;


/** The kinds of holder the drawing actually shows, for the legend to name. */
const kindsDrawn = computed((): string[] => [
  ...new Set((props.holders ?? []).map((holder) => holder.kind)),
]);

// Where the subject now open is read in full. The drawing names a subject
// in a word; its row carries the counts, the carriers and the keywords.
const subjectAt = computed((): string | undefined => {
  const dot = readDot.value;

  return props.subjectsAt === undefined || dot === undefined
    ? undefined
    : `${props.subjectsAt}#sujet-${dot.id}`;
});

// More room between marks when the reader asks for it.
const breathing = computed((): number => (applied.value.has('spacing') ? 2.2 : 1));

let watcher: ResizeObserver | undefined;

onMounted(() => {
  const held = plot.value;
  if (held && typeof ResizeObserver === 'function') {
    watcher = new ResizeObserver(([entry]) => {
      const seen = entry?.contentRect;
      if (!seen || seen.width === 0 || seen.height === 0) return;
      box.value = { width: seen.width, height: seen.height };
    });
    watcher.observe(held);
  }
  build();
  warm();
});

// A reader who widens the window is given the room, not a stretched picture:
// the subjects are laid out again across the field the new box stands for.
watch(field, () => {
  build();
  warm();
});

watch(
  () => [props.dots, props.marks, props.ties, props.links, props.engine],
  () => {
    build();
    warm();
  },
);

onBeforeUnmount(() => {
  watcher?.disconnect();
  if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(frame);
});

// Dragging. The viewBox follows the figure's own box, so a client coordinate
// becomes a user one through that box and the field it stands for.
const plot = ref<SVGSVGElement | undefined>(undefined);
const dragging = ref<string | undefined>(undefined);

const toUser = (event: PointerEvent): { x: number; y: number } | undefined => {
  const box = plot.value?.getBoundingClientRect();
  if (!box || box.width === 0 || box.height === 0) return undefined;
  return {
    x: ((event.clientX - box.left) / box.width) * field.value.width,
    y: ((event.clientY - box.top) / box.height) * field.value.height,
  };
};

const takeHold = (key: string, event: PointerEvent): void => {
  if (bodies.length === 0) build();
  const body = bodies.find((entry) => entry.id === key);
  if (!body) return;
  dragging.value = key;
  // A touch screen never hovers: the press that starts a drag is also what
  // names the mark, and the name stays until the next press elsewhere.
  named.value = key.startsWith('s') ? Number(key.slice(1)) : key.slice(1);
  body.held = true;
  body.pinned = true;
  (event.target as Element | null)?.setPointerCapture?.(event.pointerId);
};

const carry = (event: PointerEvent): void => {
  const key = dragging.value;
  if (key === undefined) return;
  const at = toUser(event);
  const body = bodies.find((entry) => entry.id === key);
  if (!at || !body) return;
  body.x = Math.min(Math.max(at.x, body.r), field.value.width - body.r);
  body.y = Math.min(Math.max(at.y, body.r), field.value.height - body.r);
  publish();
  heat = Math.max(heat, 0.6);
  run();
};

const letGo = (): void => {
  const key = dragging.value;
  if (key === undefined) return;
  const body = bodies.find((entry) => entry.id === key);
  if (body) body.held = false;
  dragging.value = undefined;
  warm();
};

const count = (n: number): string => formatCount(n, props.locale ?? getLocale());
const exact = (n: number): string => formatExactCount(n, props.locale ?? getLocale());

// Which region the pointer rests on. The drawing is decoration: this names a
// region for a reader who can see it, and the table beside it — in the
// subjects tab — states the same for everyone.
const named = ref<number | string | undefined>(undefined);

// What a press opened; `over` is where the pointer rests.
const chosen = ref<number | string | undefined>(undefined);

// What the pointer rests on right now. The panel keeps the last node read,
// which must not leave the rest of the map dimmed behind it.
const over = ref<number | string | undefined>(undefined);

const rest = (id: number | string): boolean => over.value !== undefined && over.value !== id;

// Pointing names a node and lights what it hangs on; it opens nothing. What
// the panel reads is a decision the reader makes by pressing.
const point = (id: number | string): void => {
  named.value = id;
  over.value = id;
};

const read = (id: number | string): void => {
  named.value = id;
  chosen.value = id;
  openPointed();
};

// A holder is read through the titles it holds: the subjects they carried,
// gathered, with the list narrowed afterwards to those titles alone.
const readHolder = (holder: HolderMark): void => {
  const subjects = [...new Set(holder.holds.flatMap((handle) => subjectsOfPress(handle)))];

  if (subjects.length === 0) return;

  openedHolder.value = holder.id;
  chosen.value = undefined;
  named.value = undefined;
  emit('open', { key: keyOfHeld(holder.id), subjects });
};

// A handful of the stored avatar addresses have gone stale on the CDN; an
// outlet whose face 404s keeps a plain mark rather than an empty hole.
const broken = reactive(new Set<string>());

// SVG reports nothing when a picture fails to arrive, so each face is asked
// for once and the ones that never come are drawn as plain discs.
const lost = reactive(new Set<string>());

watch(
  () => laidOutMarks.value.map((mark) => mark.avatar ?? '').join('|'),
  () => {
    void facesLost(
      laidOutMarks.value.map((mark) => mark.avatar ?? ''),
      lost,
      (url) => lost.add(url),
    );
  },
  { immediate: true },
);

// A subject or an outlet: both are named the same way, and the drawing holds
// one name at a time.
const pointed = computed(() => {
  const dot = laidOutDots.value.find((entry) => entry.id === named.value);
  if (dot)
    return {
      name: dot.label,
      articles: dot.articles,
      about: carriedBy(dot),
      cx: dot.cx,
      cy: dot.cy,
      r: dot.r,
    };
  const mark = laidOutMarks.value.find((entry) => entry.handle === named.value);
  if (mark)
    return {
      name: mark.handle,
      articles: mark.articles,
      about: covered(mark),
      cx: mark.cx,
      cy: mark.cy,
      r: mark.r,
    };
  return undefined;
});

// A tie is lit when either of its ends is the thing being pointed at, so a
// reader sees at once which press carried a subject, and which subjects a
// title covered.
const lit = (tie: Tie): boolean => named.value === tie.handle || named.value === tie.to;

// A lit tie says there is a link; it does not say to what, since a reader
// pointing at one end cannot read the name at the other. Each end therefore
// names the other in words, where the drawing can only gesture at it.
const SHOWN = 3;
const listed = (names: string[]): string => names.slice(0, SHOWN).join(', ');

const carriedBy = (dot: Dot): string =>
  dot.outlets && dot.outlets.length > 0
    ? t('topic-map.carried-by', { outlets: listed(dot.outlets) }, props.locale)
    : '';

const covered = (mark: Mark): string =>
  mark.subjects && mark.subjects.length > 0
    ? t('topic-map.covering', { subjects: listed(mark.subjects) }, props.locale)
    : '';

// What the reader last pointed at, held in the panel beside the drawing
// rather than in a card under the pointer: it stays when the pointer leaves,
// so its keywords can be walked to and opened.
// The words a keyword goes by: the ones it shows, and no others. The map is
// counted on these same words, by the same matcher.
const keywordsOf = (dot: { label: string }): string[] => wordsOfLabel(dot.label);

const reading = computed(() => {
  const at = subject.value;
  if (!at) return undefined;
  return {
    name: at.name,
    articles: at.articles,
    keywords: readDot.value
      ? keywordsOf(readDot.value)
      : pointedDot.value
        ? keywordsOf(pointedDot.value)
        : [],
    about: at.about,
  };
});

const pointedDot = computed(() => laidOutDots.value.find((dot) => dot.id === named.value));

// What the panel reads: the keyword whose publications are on screen —
// never the one being fetched, or the panel names one list while showing
// another. With none on screen, the press, and failing that the pointer.
const readKey = computed(() => {
  const listed = props.publications?.key;
  if (listed !== undefined) return listed;
  const press = chosen.value;
  if (typeof press === 'number') return keyOfSubject(press);
  if (typeof press === 'string') return keyOfPress(press);
  return props.asking ?? held.value?.key;
});

const readDot = computed(() => {
  const key = readKey.value;
  if (key === undefined) return undefined;
  return laidOutDots.value.find((dot) => keyOfSubject(dot.id) === key);
});

// Which holder a reader has opened, if any. Kept apart from the subject and
// the title a reader can open, because a holder is neither.
const openedHolder = ref<string | undefined>(undefined);

const readHeld = computed(() => {
  const key = props.publications?.key;
  const asking = props.asking === undefined ? undefined : heldOfKey(props.asking);
  const id = key === undefined ? (openedHolder.value ?? asking) : heldOfKey(key);

  return id === undefined ? undefined : holderNodes.value.find((one) => one.id === id);
});

const readMark = computed(() => {
  const key = readKey.value;
  const handle = key === undefined ? undefined : pressOfKey(key);
  if (handle === undefined) return undefined;
  return laidOutMarks.value.find((mark) => mark.handle === handle);
});

const subject = computed(() => {
  const holder = readHeld.value;
  if (holder) {
    return {
      name: holder.label,
      articles: 0,
      about: holder.holds.join(', '),
    };
  }
  const dot = readDot.value;
  if (dot) return { name: dot.label, articles: dot.articles, about: carriedBy(dot) };
  const mark = readMark.value;
  if (mark) return { name: mark.handle, articles: mark.articles, about: covered(mark) };
  return pointed.value;
});

// The word a keyword is drawn by is the largest thing on the map a finger
// can land on, and on a phone the only one worth aiming at. It answers over
// a box of its own, laid under the nodes so that a word crossing a
// neighbour's circle still leaves that circle its own presses.
// Words take no pointer events, so that one crossing a neighbour's circle
// leaves that circle its own presses: a press on no node is matched against
// their boxes instead.
const SPREAD = 4;

const wordAt = (x: number, y: number): number | string | undefined => {
  const drawn = plot.value?.querySelectorAll('[data-test="label"]');
  if (!drawn) return undefined;
  for (const word of drawn) {
    const box = word.getBoundingClientRect();
    if (box.width === 0) continue;
    const inside =
      x >= box.left - SPREAD &&
      x <= box.right + SPREAD &&
      y >= box.top - SPREAD &&
      y <= box.bottom + SPREAD;
    if (!inside) continue;
    const said = word.getAttribute('data-id');
    if (said === null) continue;
    const id = Number(said);
    return Number.isNaN(id) ? said : id;
  }
  return undefined;
};

// Only where nothing else answered: a press that landed on a node is that
// node's, and matching the words again over it opened whatever word happened
// to cross that spot a moment later.
const ANSWERS = '[data-test="dot"], [data-test="target"], [data-test="label"], [data-test="outlet"]';

const pressedGround = (event: MouseEvent): void => {
  const on = event.target as Element | null;
  if (on?.closest?.(ANSWERS)) return;
  const said = wordAt(event.clientX, event.clientY);
  if (said === undefined) return;
  read(said);
};

const keyOfSubject = (id: number): string => `sujet-${id}`;

const keyOfPress = (handle: string): string => `presse-${handle}`;

const keyOfHeld = (id: string): string => `detenteur-${id}`;

const heldOfKey = (key: string): string | undefined =>
  key.startsWith('detenteur-') ? key.slice('detenteur-'.length) : undefined;

// The subjects an outlet carried, read from the ties the drawing holds.
const subjectsOfPress = (handle: string): number[] =>
  (props.ties ?? []).filter((tie) => tie.handle === handle).map((tie) => tie.to);

// The publications last handed back, with the words they were matched on,
// kept while the next node's travel: a list that empties and refills under
// the reader flickers at every press.
const held = ref<
  | {
      key: string;
      posts: BlueskyPost[];
      words: string[];
      press?: string;
      presses?: string[];
      holder?: string;
      holderPage?: string;
    }
  | undefined
>(undefined);

const pressOfKey = (key: string): string | undefined =>
  key.startsWith('presse-') ? key.slice('presse-'.length) : undefined;

const wordsOfKey = (key: string): string[] => {
  const dot = laidOutDots.value.find((one) => keyOfSubject(one.id) === key);
  if (!dot) return [];
  return [dot.label, ...keywordsOf(dot)].filter((word) => word.trim() !== '');
};

watch(
  () => props.publications,
  (sent) => {
    if (sent && sent.posts.length > 0) {
      held.value = {
        key: sent.key,
        posts: sent.posts,
        words: wordsOfKey(sent.key),
        ...(pressOfKey(sent.key) ? { press: pressOfKey(sent.key) } : {}),
      };
    }
  },
  { immediate: true },
);

// One shape for every reading, so that asking a reading for a field another
// kind of reading carries is answered rather than refused.
type Reading = {
  posts: BlueskyPost[];
  words: string[];
  press?: string;
  presses?: string[];
  holder?: string;
  holderPage?: string;
};

const shown = computed((): Reading | undefined => {
  const holder = readHeld.value;
  if (holder && props.publications?.key === keyOfHeld(holder.id)) {
    return {
      posts: props.publications.posts,
      words: [],
      presses: holder.holds,
      holder: holder.label,
      ...(holder.wikipedia === undefined ? {} : { holderPage: holder.wikipedia }),
    };
  }
  const mark = readMark.value;
  if (mark && props.publications?.key === keyOfPress(mark.handle)) {
    return { posts: props.publications.posts, words: [], press: mark.handle };
  }
  const dot = readDot.value;
  if (dot && props.publications?.key === keyOfSubject(dot.id)) {
    return { posts: props.publications.posts, words: [dot.label, ...keywordsOf(dot)] };
  }
  // A list on its way is not travel: the keyword on screen has nothing to
  // show until it lands.
  if (props.pending) return undefined;
  return held.value;
});

const cards = computed(() => shown.value?.posts ?? []);


// The panel reads the publications of the node a reader pressed: a keyword's
// own, or everything one press carried of the keywords it stands among.
function openPointed(): void {
  const at = named.value;
  if (typeof at === 'string') {
    const subjects = subjectsOfPress(at);
    if (subjects.length === 0) return;
    emit('open', { key: keyOfPress(at), subjects });
    return;
  }
  const dot = pointedDot.value;
  if (!dot) return;
  emit('open', { key: keyOfSubject(dot.id), subjects: [dot.id] });
}
</script>
