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

      <g v-if="!!pointed" data-test="dot-label" class="rdp-topic-map__dot-label">
        <text
          :x="labelAt.x"
          :y="labelAt.y"
          :text-anchor="labelAt.anchor"
          class="rdp-topic-map__dot-name"
        >{{ pointed.label }}</text>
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
import { computed, ref } from 'vue';
import { t, type Locale } from '../utils/i18n';
import { formatCount, formatExactCount } from '../utils/intl';

type Dot = { id: number; label: string; cx: number; cy: number; r: number; articles: number };

type Link = { from: number; to: number; x1: number; y1: number; x2: number; y2: number };

const props = defineProps<{
  figureId: string;
  caption: string;
  articles: number;
  regions: number;
  dots: Dot[];
  links: Link[];
  locale?: Locale;
}>();

const count = (n: number): string => formatCount(n, props.locale ?? 'fr-FR');
const exact = (n: number): string => formatExactCount(n, props.locale ?? 'fr-FR');

// Which region the pointer rests on. The drawing is decoration: this names a
// region for a reader who can see it, and the table beside it — in the
// subjects tab — states the same for everyone.
const named = ref<number | undefined>(undefined);

const pointed = computed(() => props.dots.find((dot) => dot.id === named.value));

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
