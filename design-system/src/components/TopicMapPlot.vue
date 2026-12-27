<template>
  <figure class="rdp-topic-map" role="group" :aria-labelledby="`${figureId}-caption`">
    <figcaption class="rdp-topic-map__caption rdp-topic-map__caption--quiet" :id="`${figureId}-caption`">
      {{ caption }}
    </figcaption>

    <p class="rdp-topic-map__ground">
      {{ t('topic-map.ground', { articles: exact(articles), regions }) }}
    </p>

    <div class="rdp-topic-map__controls-row">
      <ChoiceBar
        data-test="arrangement"
        class="rdp-topic-map__arrangement"
        :legend="t('topic-map.arrangement', {}, locale)"
        :chosen="how"
        :choices="arrangements"
        @choose="arrange"
      />
      <button
        type="button"
        data-test="replace"
        class="rdp-topic-map__replace"
        @click="replace"
      >
        {{ t('topic-map.replace') }}
      </button>
    </div>

    <svg
      v-if="dots.length > 0"
      :id="`${figureId}-plot`"
      :data-arrangement="how"
      ref="plot"
      class="rdp-topic-map__plot"
      :class="dragging !== undefined ? 'rdp-topic-map__plot--dragging' : ''"
      @pointermove="carry"
      @pointerup="letGo"
      @pointercancel="letGo"
      @pointerleave="over = undefined"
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
        <text
          class="rdp-topic-map__family-label"
          :x="family.name.x"
          :y="family.name.y"
          text-anchor="middle"
        >{{ family.label }}</text>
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
        v-for="(dot, order) in laidOutDots"
        :key="dot.id"
        data-test="dot"
        class="rdp-topic-map__dot"
        :class="rest(dot.id) ? 'rdp-topic-map__dot--aside' : ''"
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
        class="rdp-topic-map__label"
        :class="rest(name.id) ? 'rdp-topic-map__label--aside' : ''"
        :x="name.x"
        :y="name.y"
        text-anchor="middle"
      >{{ name.label }}</text>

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

    </svg>

    <TopicMapReading
      :at="reading"
      :cards="cards"
      :words="shown?.words"
      :press="shown?.press"
      :open="cards.length > 0"
      :pending="pending"
      :back-to="`${figureId}-plot`"
      :locale="locale"
    />

  </figure>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { enclosing, nameAt } from '../utils/family-ring';
import { fieldOf, spreadAcross, type Field } from '../utils/plot-field';
import { settle, step, type ForceNode } from '../utils/force-layout';
import { facesLost } from '../utils/faces';
import { t, type Locale } from '../utils/i18n';
import TopicMapReading from './TopicMapReading.vue';
import ChoiceBar from './ChoiceBar.vue';
import { ARRANGEMENTS, homesOf, type Arrangement } from '../utils/topic-map-arrangements';
import type { BlueskyPost } from './BlueskyPostCard.vue';
import { formatCount, formatExactCount } from '../utils/intl';

type Dot = {
  id: number;
  label: string;
  cx: number;
  cy: number;
  r: number;
  articles: number;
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
  figureId: string;
  caption: string;
  articles: number;
  regions: number;
  dots: Dot[];
  links: Link[];
  marks?: Mark[];
  ties?: Tie[];
  families?: Family[];
  // The articles the page fetched for the subject whose keyword was opened.
  publications?: { key: string; posts: BlueskyPost[] };
  pending?: boolean;
  locale?: Locale;
}>();

const emit = defineEmits<{ open: [{ key: string; subjects: number[] }] }>();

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

const placed = (key: string, fallback: { cx: number; cy: number }) =>
  live.value.get(key) ?? { x: fallback.cx, y: fallback.cy };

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

// How wide a family's name is in the drawing's units. Measured from the
// rendered labels: at 3.4px bold with its letter-spacing, a glyph averages
// 1.9 units, which is enough to keep a long name off the frame's edge.
const PER_GLYPH = 2.1;
// The name is drawn with a stroke behind it, which stands outside the
// glyphs on either side.
const GROUND = 1.5;
const roomFor = (label: string): number => label.length * PER_GLYPH + GROUND;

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
      ? [{ ...family, ...ring, name: nameAt(ring, field.value.width, roomFor(family.label)) }]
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

// A family's name is written first and holds its room: at 3.4px it is the
// larger of the two, and a subject's name crossing it loses both.
const FAMILY_SIZE = 3.4;

const names = computed(() => {
  const taken: NameBox[] = halos.value.map((family) => {
    const half = roomFor(family.label) / 2;
    return {
      x1: family.name.x - half,
      y1: family.name.y - FAMILY_SIZE,
      x2: family.name.x + half,
      y2: family.name.y + 1,
    };
  });
  const written: { id: number; label: string; x: number; y: number }[] = [];
  const byWeight = [...laidOutDots.value].sort((a, b) => b.articles - a.articles);
  for (const dot of byWeight) {
    const half = (dot.label.length * NAME_GLYPH) / 2;
    const y = dot.cy + dot.r + NAME_GAP + NAME_SIZE;
    const box: NameBox = { x1: dot.cx - half, y1: y - NAME_SIZE, x2: dot.cx + half, y2: y + 1 };
    if (taken.some((other) => clashes(other, box))) continue;
    taken.push(box);
    written.push({ id: dot.id, label: dot.label, x: dot.cx, y });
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

// Which arrangement the drawing is in. It is the reader's view of the same
// subjects, so it lives here rather than in the address.
const how = ref<Arrangement>('reading');

const arrangements = computed(() =>
  ARRANGEMENTS.map((key) => ({ key, label: t(`topic-map.arrangement.${key}`, {}, props.locale) })),
);

const arrange = (key: string): void => {
  how.value = (ARRANGEMENTS.find((candidate) => candidate === key) ?? 'reading') as Arrangement;
  build();
  warm();
};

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
      homeX: standing(mark.handle, mark).x,
      homeY: standing(mark.handle, mark).y,
      r: mark.r,
    })),
  ];
  springs = [
    ...props.links.map((link) => ({ a: keyOfDot(link.from), b: keyOfDot(link.to) })),
    ...(props.ties ?? []).map((tie) => ({ a: keyOfMark(tie.handle), b: keyOfDot(tie.to) })),
  ];
  publish();
};

const stillness = (): boolean =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const run = (): void => {
  if (typeof requestAnimationFrame !== 'function') return;
  cancelAnimationFrame(frame);
  const tick = (): void => {
    step(bodies, springs, heat, field.value);
    publish();
    heat = Math.max(0, heat - 0.004);
    if (heat > 0.02) frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
};

const warm = (): void => {
  heat = 1;
  if (stillness()) {
    // No animation for a reader who asked for less movement: the layout
    // arrives already settled.
    settle(bodies, springs, 160, field.value);
    publish();
    heat = 0;
    return;
  }
  run();
};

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
  () => [props.dots, props.marks, props.ties, props.links],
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

// Everything a reader moved goes home, which is where the projection put it.
const replace = (): void => {
  build();
  warm();
};

const count = (n: number): string => formatCount(n, props.locale ?? 'fr-FR');
const exact = (n: number): string => formatExactCount(n, props.locale ?? 'fr-FR');

// Which region the pointer rests on. The drawing is decoration: this names a
// region for a reader who can see it, and the table beside it — in the
// subjects tab — states the same for everyone.
const named = ref<number | string | undefined>(undefined);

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
  openPointed();
};

// A handful of the stored avatar addresses have gone stale on the CDN; an
// outlet whose face 404s keeps a plain mark rather than an empty hole.
const broken = reactive(new Set<string>());

// SVG reports nothing when a picture fails to arrive, so each face is asked
// for once and the ones that never come are drawn as plain discs.
const lost = ref(new Set<string>());

watch(
  () => laidOutMarks.value.map((mark) => mark.avatar ?? '').join('|'),
  async () => {
    lost.value = await facesLost(
      laidOutMarks.value.map((mark) => mark.avatar ?? ''),
      lost.value,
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
const KEYWORDS = /,\s*/;

// The words a subject goes by: the three it was clustered on where the
// record kept them, else the words of its name.
const keywordsOf = (dot: { keywords?: string[]; label: string }): string[] =>
  dot.keywords && dot.keywords.length > 0
    ? dot.keywords
    : dot.label
        .split(KEYWORDS)
        .map((word) => word.trim())
        .filter(Boolean);

const reading = computed(() => {
  const at = pointed.value;
  if (!at) return undefined;
  return {
    name: at.name,
    articles: at.articles,
    keywords: pointedDot.value ? keywordsOf(pointedDot.value) : [],
    about: at.about,
  };
});

const pointedDot = computed(() => laidOutDots.value.find((dot) => dot.id === named.value));

const keyOfSubject = (id: number): string => `sujet-${id}`;

const keyOfPress = (handle: string): string => `presse-${handle}`;

// The subjects an outlet carried, read from the ties the drawing holds.
const subjectsOfPress = (handle: string): number[] =>
  (props.ties ?? []).filter((tie) => tie.handle === handle).map((tie) => tie.to);

// The publications last handed back, with the words they were matched on,
// kept while the next node's travel: a list that empties and refills under
// the reader flickers at every press.
const held = ref<{ posts: BlueskyPost[]; words: string[]; press?: string } | undefined>(
  undefined,
);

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
        posts: sent.posts,
        words: wordsOfKey(sent.key),
        ...(pressOfKey(sent.key) ? { press: pressOfKey(sent.key) } : {}),
      };
    }
  },
  { immediate: true },
);

const shown = computed(() => {
  const at = named.value;
  if (typeof at === 'string' && props.publications?.key === keyOfPress(at)) {
    return { posts: props.publications.posts, words: [], press: at };
  }
  const dot = pointedDot.value;
  if (dot && props.publications?.key === keyOfSubject(dot.id)) {
    return { posts: props.publications.posts, words: [dot.label, ...keywordsOf(dot)] };
  }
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
