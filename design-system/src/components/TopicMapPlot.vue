<template>
  <figure class="rdp-topic-map" role="group" :aria-labelledby="`${figureId}-caption`">
    <figcaption class="rdp-topic-map__caption" :id="`${figureId}-caption`">
      {{ caption }}
    </figcaption>

    <p class="rdp-topic-map__ground">
      {{ t('topic-map.ground', { articles: exact(articles), regions }) }}
    </p>

    <svg
      v-if="dots.length > 0"
      class="rdp-topic-map__plot"
      viewBox="0 0 100 100"
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
      focusable="false"
    >
      <line
        v-for="tie in ties"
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
        v-for="link in links"
        :key="`${link.from}-${link.to}`"
        class="rdp-topic-map__link"
        :x1="link.x1"
        :y1="link.y1"
        :x2="link.x2"
        :y2="link.y2"
      ></line>
      <circle
        v-for="(dot, order) in dots"
        :key="dot.id"
        data-test="dot"
        class="rdp-topic-map__dot"
        :class="named !== undefined && named !== dot.id ? 'rdp-topic-map__dot--aside' : ''"
        :cx="dot.cx"
        :cy="dot.cy"
        :r="dot.r"
        :style="{ animationDelay: `${(order % 12) * 60}ms` }"
        @mouseenter="named = dot.id"
        @mouseleave="named = undefined"
      >
        <title>{{ dot.label }} — {{ count(dot.articles) }}</title>
      </circle>

      <g
        v-for="mark in marks"
        :key="mark.handle"
        data-test="outlet"
        class="rdp-topic-map__outlet"
        :class="named !== undefined && named !== mark.handle ? 'rdp-topic-map__outlet--aside' : ''"
        @mouseenter="named = mark.handle"
        @mouseleave="named = undefined"
      >
        <title>{{ mark.handle }} — {{ count(mark.articles) }}</title>
        <image
          v-if="mark.avatar && !broken.has(mark.handle)"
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

      <g v-if="!!pointed" data-test="dot-label" class="rdp-topic-map__dot-label">
        <text
          :x="labelAt.x"
          :y="labelAt.y"
          :text-anchor="labelAt.anchor"
          class="rdp-topic-map__dot-name"
        >{{ pointed.name }}</text>
        <text
          :x="labelAt.x"
          :y="labelAt.y + 4"
          :text-anchor="labelAt.anchor"
          class="rdp-topic-map__dot-tally"
        >{{ t('topic-map.dot-tally', { articles: count(pointed.articles) }) }}</text>
      </g>
    </svg>

    <p class="rdp-topic-map__note">{{ t('topic-map.note') }}</p>
    <p class="rdp-topic-map__elsewhere">{{ t('topic-map.elsewhere') }}</p>
  </figure>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { t, type Locale } from '../utils/i18n';
import { formatCount, formatExactCount } from '../utils/intl';

type Dot = { id: number; label: string; cx: number; cy: number; r: number; articles: number };

type Link = { from: number; to: number; x1: number; y1: number; x2: number; y2: number };

type Mark = {
  handle: string;
  cx: number;
  cy: number;
  r: number;
  articles: number;
  avatar?: string;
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
  locale?: Locale;
}>();

const count = (n: number): string => formatCount(n, props.locale ?? 'fr-FR');
const exact = (n: number): string => formatExactCount(n, props.locale ?? 'fr-FR');

// Which region the pointer rests on. The drawing is decoration: this names a
// region for a reader who can see it, and the table beside it — in the
// subjects tab — states the same for everyone.
const named = ref<number | string | undefined>(undefined);

// A handful of the stored avatar addresses have gone stale on the CDN; an
// outlet whose face 404s keeps a plain mark rather than an empty hole.
const broken = reactive(new Set<string>());

// A subject or an outlet: both are named the same way, and the drawing holds
// one name at a time.
const pointed = computed(() => {
  const dot = props.dots.find((entry) => entry.id === named.value);
  if (dot) return { name: dot.label, articles: dot.articles, cx: dot.cx, cy: dot.cy, r: dot.r };
  const mark = (props.marks ?? []).find((entry) => entry.handle === named.value);
  if (mark)
    return { name: mark.handle, articles: mark.articles, cx: mark.cx, cy: mark.cy, r: mark.r };
  return undefined;
});

// A tie is lit when either of its ends is the thing being pointed at, so a
// reader sees at once which press carried a subject, and which subjects a
// title covered.
const lit = (tie: Tie): boolean => named.value === tie.handle || named.value === tie.to;

// The name sits above its dot, and flips to the inside of whichever edge the
// dot is near so it never runs off the drawing.
const labelAt = computed(() => {
  const dot = pointed.value;
  if (!dot) return { x: 0, y: 0, anchor: 'middle' as const };
  const above = dot.cy - dot.r - 3;
  return {
    x: Math.min(Math.max(dot.cx, 2), 98),
    y: above < 8 ? dot.cy + dot.r + 6 : above,
    anchor: dot.cx < 18 ? ('start' as const) : dot.cx > 82 ? ('end' as const) : ('middle' as const),
  };
});
</script>
