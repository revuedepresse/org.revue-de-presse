<template>
  <div class="rdp-metrics-bar">
    <span
      class="rdp-metrics-bar__pill rdp-metrics-bar__pill--repost"
      role="img"
      :aria-label="
        t(
          'metrics.reposts.aria-label',
          {
            count: reposts,
          },
          locale ?? getLocale()
        )
      "
      ><span class="rdp-metrics-bar__icon rdp-metrics-bar__icon--repost"
        ><Icon name="retweet" :size="16" :decorative="true"></Icon></span
      ><span :class="countClass('repost')" v-bind="countAttrs('repost')">{{
        formatCount(reposts, locale ?? getLocale())
      }}</span></span
    ><span
      class="rdp-metrics-bar__pill rdp-metrics-bar__pill--like"
      role="img"
      :aria-label="
        t(
          'metrics.likes.aria-label',
          {
            count: likes,
          },
          locale ?? getLocale()
        )
      "
      ><span class="rdp-metrics-bar__icon rdp-metrics-bar__icon--like"
        ><Icon name="like-metric" :size="16" :decorative="true"></Icon></span
      ><span :class="countClass('like')" v-bind="countAttrs('like')">{{
        formatCount(likes, locale ?? getLocale())
      }}</span></span
    >
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref, watch } from "vue";

import { t, getLocale } from "../utils/i18n";
import { formatCount } from "../utils/intl";
import type { Locale } from "../utils/i18n";
import Icon from "./Icon.vue";

type MetricsBarProps = {
  replies: number;
  reposts: number;
  likes: number;
  locale?: Locale;
  /** Identifier of the post these counts belong to. Given one, each count
   *  takes a view-transition name, so a count that changes while the post
   *  keeps its rank is animated rather than swapped silently. */
  transitionKey?: string;
};

const props = defineProps<MetricsBarProps>();

// Must compare before the render it describes: hence flush "sync". A steady
// count keeps its transition name — a pair is what an animation needs — and is
// held still by its class instead.
const rose = ref({ repost: false, like: false });
let previous: { reposts: number; likes: number } | null = null;

watch(
  () => [props.reposts, props.likes] as const,
  ([reposts, likes]) => {
    rose.value = {
      repost: previous !== null && reposts > previous.reposts,
      like: previous !== null && likes > previous.likes,
    };
    previous = { reposts, likes };
  },
  { immediate: true, flush: "sync" },
);

const countClass = (metric: "repost" | "like") => [
  "rdp-metrics-bar__count",
  `rdp-metrics-bar__count--${metric}`,
  rose.value[metric] ? "" : "rdp-metrics-bar__count--steady",
];

const hydrated = ref(false);
onMounted(() => {
  hydrated.value = true;
});

const countAttrs = (metric: "repost" | "like") =>
  props.transitionKey === undefined || !hydrated.value
    ? {}
    : { style: { viewTransitionName: `rdp-count-${metric}-${props.transitionKey}` } };
</script>