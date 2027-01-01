<template>
    <div class="rdp-bsky-post-frame"   >
  <template v-if="!hideMetrics">
    <div class="rdp-bsky-post__metrics" aria-hidden="false"   ><slot name="rank"></slot><MetricsBar  :replies="post.metrics.replies" :reposts="post.metrics.reposts" :likes="post.metrics.likes" :locale="locale" :transitionKey="metricsTransitionKey"  ></MetricsBar></div>
  </template>

  <article class="rdp-bsky-post" data-testid="post-card"   ><a class="rdp-bsky-post__bluesky" aria-label="Bluesky" rel="noreferrer nofollow noopener" target="_blank" :href="publicationUrl"  ><svg viewBox="0 0 600 530" width="20" height="20" fill="currentColor" aria-hidden="true"   ><path d="M135.72 44.03C202.216 93.951 273.74 195.17 300 249.49c26.262-54.316 97.782-155.54 164.28-205.46C512.26 8.009 590-19.862 590 68.825c0 17.712-10.155 148.79-16.111 170.07-20.703 73.984-96.144 92.854-163.25 81.433 117.3 19.964 147.14 86.092 82.697 152.22-122.39 125.59-175.91-31.511-189.63-71.766-2.514-7.38-3.69-10.832-3.708-7.896-.017-2.936-1.193.516-3.707 7.896-13.714 40.255-67.233 197.36-189.63 71.766-64.444-66.128-34.605-132.26 82.697-152.22-67.108 11.421-142.55-7.45-163.25-81.433C20.158 217.613 10 86.535 10 68.825c0-88.687 77.742-60.816 125.72-24.795z"   ></path></svg></a><header class="rdp-bsky-post__header"   ><a class="rdp-bsky-post__avatar" rel="noreferrer nofollow noopener" target="_blank" :aria-label="post.authorName" :href="profileUrl"  >
  <span class="rdp-bsky-post__initial" data-test="post-face-initial" aria-hidden="true"   >{{faceInitial}}</span>

  <template v-if="!!post.authorAvatarUrl && !lostFace">
    <img ref="face" alt="" width="48" height="48" :loading="leading ? 'eager' : 'lazy'" decoding="async" :src="post.authorAvatarUrl" :data-shown="faceShown ? 'true' : 'false'" @load="faceShown = true" @error="lostFace = true"   />
  </template>

  </a><a class="rdp-bsky-post__author" rel="noreferrer nofollow noopener" target="_blank" :href="profileUrl"  ><strong    >{{post.authorName}}</strong><span class="rdp-bsky-post__handle"   >{{t('bluesky.handle.prefix')}}{{post.authorHandle}}</span></a></header><p class="rdp-bsky-post__body" :lang="post.lang ?? undefined"  ><template :key="index" v-for="(seg, index) in bodySegments">

  <template v-if="seg.kind === 'text'">{{seg.value}}</template>



  <template v-if="seg.kind === 'quote'">
    <q    >{{seg.value}}</q>
  </template>



  <template v-if="seg.kind === 'decoration'">
    <span aria-hidden="true"   >{{seg.value}}</span>
  </template>



  <template v-if="seg.kind === 'mention'">
    <a class="rdp-bsky-post__body-link rdp-bsky-post__body-link--mention" rel="noreferrer nofollow noopener" target="_blank" :href="seg.href"  >{{seg.value}}</a>
  </template>



  <template v-if="seg.kind === 'url'">
    <a class="rdp-bsky-post__body-link rdp-bsky-post__body-link--url" rel="noreferrer nofollow noopener" target="_blank" :href="seg.href"  >{{seg.value}}</a>
  </template>


    </template></p>
  <template v-if="!!cardAddress">
    <a class="rdp-bsky-post__card-link" rel="noreferrer nofollow noopener" target="_blank" :href="cardAddress"  ><span class="rdp-bsky-post__card-title"   >{{cardTitle}}</span>
    <template v-if="!!cardHost">
      <span class="rdp-bsky-post__card-host"   >{{cardHost}}</span>
    </template>
    </a>
  </template>

  <template v-if="post.illustrations && post.illustrations.length > 0">
    <ul class="rdp-bsky-post__illustrations" data-test="illustrations">
      <li
        v-for="(illustration, place) in post.illustrations"
        :key="illustration.src"
        class="rdp-bsky-post__illustration"
        :class="
          illustration.width && illustration.height
            ? ''
            : 'rdp-bsky-post__illustration--unshaped'
        "
        v-bind="
          illustration.blur
            ? { style: { backgroundImage: `url(${illustration.blur})` } }
            : {}
        "
      >
        <img
          ref="pictures"
          :src="illustration.src"
          :srcset="unresized.has(illustration.src) ? undefined : illustration.srcset"
          :sizes="illustration.srcset && !unresized.has(illustration.src) ? pictureSizes : undefined"
          @error="keepWhole(illustration.src)"
          :alt="illustration.alt"
          :width="illustration.width ?? 1000"
          :height="illustration.height ?? 524"
          :loading="leading ? 'eager' : 'lazy'"
          :fetchpriority="leading && place === 0 ? 'high' : undefined"
          decoding="async"
        />
      </li>
    </ul>
  </template>
  <template v-else-if="!!post.hasMedia">
    <MediaPlaceholder  :width="270" :height="160"  ></MediaPlaceholder>
  </template>

  <footer class="rdp-bsky-post__footer"   ><a class="rdp-bsky-post__timestamp-link" rel="noreferrer nofollow noopener" target="_blank" :href="publicationUrl"  ><time class="rdp-bsky-post__timestamp"   >{{written}}</time></a></footer></article></div>
  </template>


  <script setup lang='ts'>
    import { computed, onMounted, ref, watch } from "vue"


  import  { displayUrl, isTruncatedUrl, urlHost } from '../utils/display-url';
import  { blueskyProfile } from '../utils/bluesky';
import  { httpAddress } from '../utils/http-address';
import  { refinePostText } from '../utils/post-text';
import  { postPermalink } from '../utils/post-permalink';
import  { faceLoads } from '../utils/faces';
import  { LONE_PICTURE, PICTURE_AMONG_OTHERS } from '../utils/picture-sizes';
import  { t, getLocale } from '../utils/i18n';
import  { formatDate, formatTime, homeTimeZone } from '../utils/intl';
import  MetricsBar from './MetricsBar.vue';
import  MediaPlaceholder from './MediaPlaceholder.vue';
import type { Locale } from '../utils/i18n';




export type { BlueskyPost } from '../types';
import type { BlueskyPost } from '../types';
type BlueskyPostCardProps = {
post: BlueskyPost;
locale?: Locale;
/** When true, hides the replies/reposts/likes bar above the card. Used by the chat "sources citées" panel. */
hideMetrics?: boolean;
/** The first post of a list: its pictures are on screen from the start. */
leading?: boolean;
/** Passed to the metrics bar so each count can animate when it changes. */
metricsTransitionKey?: string;
}
type Segment = {
kind: 'text' | 'mention' | 'url' | 'quote' | 'decoration';
value: string;
href: string;
}

    const props = defineProps<BlueskyPostCardProps>()










// A picture that never arrived leaves the plain disc rather than a broken
// image: an address an outlet no longer serves is common in a year's record.
const lostFace = ref(false);

// The disc stands in its place until the picture is in, so a face arriving
// late comes in over its source's initial instead of over nothing.
const faceShown = ref(false);

const face = ref<HTMLImageElement | null>(null);

// A resized copy that fails gives way to the picture itself.
const pictures = ref<HTMLImageElement[]>([]);
const unresized = ref(new Set<string>());
const keepWhole = (src: string) => { unresized.value.add(src); };
const pictureSizes = computed(() =>
  (props.post.illustrations?.length ?? 0) > 1 ? PICTURE_AMONG_OTHERS : LONE_PICTURE,
);

// The edition's zone until the card is mounted, then the reader's own: the
// server and the first render in the browser have to write the same hour.
const zone = ref<string | undefined>(homeTimeZone(props.locale ?? getLocale()));

onMounted(() => {
  // A picture the browser already holds fired its load event before this
  // card was hydrated, so the handler on the element waits for an event
  // that has been and gone: ask the element instead of waiting for it.
  if (face.value?.complete && face.value.naturalWidth > 0) faceShown.value = true;
  zone.value = undefined;
  pictures.value.forEach((picture) => {
    const src = picture.getAttribute('src');
    if (src !== null && picture.currentSrc !== '' && picture.complete && picture.naturalWidth === 0) keepWhole(src);
  });
});

const faceInitial = computed(() => (props.post.authorName.trim()[0] ?? '?').toUpperCase());

watch(
  () => props.post.authorAvatarUrl,
  async (url) => {
    faceShown.value = false;
    lostFace.value = url !== undefined && url !== '' && !(await faceLoads(url));
  },
  { immediate: true },
);

const written = computed(() => {
  const locale = props.locale ?? getLocale();
  if (props.post.dayOnly) return formatDate(props.post.publishedAt, 'longDay', locale);
  const day = formatDate(props.post.publishedAt, 'longDay', locale, zone.value);
  return `${formatTime(props.post.publishedAt, locale, zone.value)} · ${day}`;
});

const profileUrl = computed(() => {
return blueskyProfile(props.post.authorHandle);
})
const publicationUrl = computed(() =>
  postPermalink(props.post.publicationUrl, props.post.authorHandle),
);
const cardAddress = computed(() => httpAddress(props.post.linkUrl));
const cardHost = computed(() =>
  cardAddress.value === undefined ? '' : urlHost(cardAddress.value),
);
const cardTitle = computed(() => {
  const title = props.post.linkTitle;

  if (title !== undefined && title !== '') return title;

  return cardAddress.value === undefined ? '' : displayUrl(cardAddress.value);
});
const bodySegments = computed(() => {
const text = props.post.body ?? '';
const out: Segment[] = [];
const re = /(https?:\/\/[^\s]+|@[A-Za-z0-9._-]+(?:\.[A-Za-z]{2,})?|[A-Za-z0-9.-]+\.[A-Za-z]{2,}\/[^\s]*)/g;
let last = 0;
let m: RegExpExecArray | null = re.exec(text);
while (m !== null) {
if (m.index > last) {
  out.push({
    kind: 'text',
    value: text.slice(last, m.index),
    href: ''
  });
}
const matched = m[0];
if (matched.charAt(0) === '@') {
  const handle = matched.slice(1).replace(/[.,;:!?)]+$/, '');
  out.push({
    kind: 'mention',
    value: `@${handle}`,
    href: blueskyProfile(handle)
  });
  const trailing = matched.length - 1 - handle.length;
  if (trailing > 0) {
    out.push({
      kind: 'text',
      value: matched.slice(matched.length - trailing),
      href: ''
    });
  }
} else if (isTruncatedUrl(matched)) {
  out.push({
    kind: 'text',
    value: matched,
    href: ''
  });
} else if (/^https?:\/\//i.test(matched)) {
  const trimmed = matched.replace(/[.,;:!?)]+$/, '');
  const trailing = matched.length - trimmed.length;
  out.push({
    kind: 'url',
    value: displayUrl(trimmed),
    href: trimmed
  });
  if (trailing > 0) {
    out.push({
      kind: 'text',
      value: matched.slice(matched.length - trailing),
      href: ''
    });
  }
} else {
  const trimmed = matched.replace(/[.,;:!?)]+$/, '');
  const trailing = matched.length - trimmed.length;
  out.push({
    kind: 'url',
    value: displayUrl(trimmed),
    href: `https://${trimmed}`
  });
  if (trailing > 0) {
    out.push({
      kind: 'text',
      value: matched.slice(matched.length - trailing),
      href: ''
    });
  }
}
last = m.index + matched.length;
m = re.exec(text);
}
if (last < text.length) {
out.push({
  kind: 'text',
  value: text.slice(last),
  href: ''
});
}
const refined: Segment[] = [];
for (const seg of out) {
if (seg.kind === 'text') {
  for (const piece of refinePostText(seg.value)) {
    refined.push({
      kind: piece.kind,
      value: piece.value,
      href: ''
    });
  }
} else {
  refined.push(seg);
}
}
return refined;
})
  </script>