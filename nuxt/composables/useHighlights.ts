import { avatarThumbnail } from '../utils/bluesky-posts';
import type { Ref } from 'vue';
import { illustrationsOfStatus } from '~/utils/highlight-pictures';
import { isDefaultList, type PublisherListId } from '~/utils/publisher-lists';
import { httpAddress } from '@design-system/utils/http-address';
import type { BlueskyPost } from '@design-system/components/BlueskyPostCard.vue';
import { renderPostBody } from '../utils/clean-text';
import { formatYmd } from '../utils/dates';

// Shape returned by /api/twitter/highlights — observed payload:
//   { aggregates: [], statuses: [...], version: "v3.7.1" }
// Each status item:
//   {
//     screen_name: "franceculture.fr",
//     reposts: 80,
//     likes: 127,
//     avatar_url: "https://cdn.bsky.app/...",
//     text: "\"On pense au muguet…\"",   ← wrapped in literal quotes
//     publication_id: "at://did:plc:.../...",
//     date: "2026-05-01T04:00:00",
//     url: "https://bsky.app/profile/.../post/...",
//     status: { ...same fields again }
//   }
type RawStatus = {
  screen_name?: string;
  reposts?: number;
  likes?: number;
  replies?: number;
  avatar_url?: string;
  text?: string;
  publication_id?: string;
  date?: string;
  url?: string;
  link_url?: string | null;
  link_title?: string | null;
  status?: RawStatus;
  /**
   * What the post showed, as the API states it: read as it arrived rather
   * than trusted, so the members say what the API names, not what it
   * promises.
   */
  illustrations?: unknown;
};

function deriveAuthorName(handle?: string): string {
  if (!handle) return 'Inconnu';
  // "franceculture.fr" → "France Culture"; rough but readable for fallbacks.
  const stem = handle.replace(/\.[a-z.]+$/i, '');
  return stem.charAt(0).toUpperCase() + stem.slice(1);
}

function mapStatus(raw: RawStatus, fallbackDate: string, ownCopies: string, resizes: boolean): BlueskyPost {
  // Upstream nests the same fields under .status; flatten so the client can
  // address either shape.
  const item = raw.status ?? raw;
  const handle = item.screen_name ?? '';
  const id = item.publication_id ?? item.url ?? Math.random().toString(36).slice(2);
  const shown = illustrationsOfStatus(item, ownCopies, resizes);
  const avatar = httpAddress(item.avatar_url);
  return {
    id,
    authorName: deriveAuthorName(handle),
    authorHandle: handle,
    authorAvatarUrl: avatarThumbnail(avatar) ?? avatar,
    body: renderPostBody(item.text ?? ''),
    publishedAt: new Date(item.date ?? fallbackDate),
    metrics: {
      replies: item.replies ?? 0,
      reposts: item.reposts ?? 0,
      likes: item.likes ?? 0,
    },
    illustrations: shown,
    hasMedia: shown !== undefined,
    publicationUrl: httpAddress(item.url),
    linkUrl: httpAddress(item.link_url),
    // The card's headline arrives as the publisher wrote it, escapes and
    // all, exactly as the body does, so it is cleaned the same way.
    linkTitle: item.link_title ? renderPostBody(item.link_title) : undefined,
  };
}

const statusesOf = (raw: unknown): RawStatus[] => {
  const value = raw as { statuses?: RawStatus[] } | RawStatus[] | null;
  if (!value) return [];

  return Array.isArray(value) ? value : Array.isArray(value.statuses) ? value.statuses : [];
};

/** What /api/highlights answers: null when it could not be asked. */
export type HighlightsAnswer = { statuses?: RawStatus[] } | RawStatus[] | null;

/** Such an answer as the cards every list of posts is made of. */
export const cardsOfDay = (answer: HighlightsAnswer, day: string, ownCopies: string, resizes: boolean): BlueskyPost[] =>
  statusesOf(answer).map((status) => mapStatus(status, day, ownCopies, resizes));

export function useHighlights(
  date: Ref<Date>,
  list?: Ref<PublisherListId>,
  ranking?: Ref<string | undefined>,
) {
  const ownCopies = String(useRuntimeConfig().public.illustrationsBaseUrl ?? '');
  const resizes = useRuntimeConfig().public.resizesPictures === true;

  // Hits the Nitro proxy at /api/highlights — it forwards to
  // `${NUXT_API_BASE_URL}/api/highlights` with a short-lived Bearer token
  // minted server-side from NUXT_API_CLIENT_SECRET. Browser never sees the secret.
  const queryFor = computed(() => {
    const day = formatYmd(date.value);
    const selected = list?.value;

    return {
      startDate: day,
      endDate: day,
      ...(selected && !isDefaultList(selected) ? { list: selected } : {}),
      ...(ranking?.value ? { ranking: ranking.value } : {}),
    };
  });

  const { data, pending, error, refresh } = useFetch<unknown>('/api/highlights', {
    query: computed(() => {
      const day = formatYmd(date.value);
      const selected = list?.value;
      return {
        startDate: day,
        endDate: day,
        // The French media need no list: the API ranks them by default.
        ...(selected && !isDefaultList(selected) ? { list: selected } : {}),
        ...(ranking?.value ? { ranking: ranking.value } : {}),
      };
    }),
    default: () => null,
    // A single refused or slow request is not news a reader needs: ask again
    // before the page says the day could not be read.
    retry: 2,
    retryDelay: 500,
    watch: [date, ...(list ? [list] : []), ...(ranking ? [ranking] : [])],
  });

  // useFetch keys its cache by query, so a day that was never loaded starts
  // out empty. Keep the last posts on screen (dimmed by App while `loading`)
  // until the new day arrives, rather than flashing a spinner in between.
  const lastPosts = shallowRef<BlueskyPost[]>([]);

const signatureOf = (raw: unknown): string =>
  statusesOf(raw)
    .map((s) => `${s.publication_id ?? ''}:${s.reposts ?? 0}:${s.likes ?? 0}:${s.replies ?? 0}`)
    .join('|');

  const posts = computed<BlueskyPost[]>(() => {
    if (!data.value) return pending.value ? lastPosts.value : [];

    return cardsOfDay(statusesOf(data.value), formatYmd(date.value), ownCopies, resizes);
  });

  watch(
    posts,
    (next) => {
      if (next.length > 0) lastPosts.value = next;
    },
    { immediate: true },
  );

  // Fetches without applying, and hands back the applying. A view transition
  // aborts if its callback does not update the DOM promptly, so the network
  // has to happen before the transition starts, never inside it.
  const fetchQuietly = async (): Promise<{ changed: boolean; apply: () => void }> => {
    const fresh = await $fetch<unknown>('/api/highlights', { query: queryFor.value });

    return {
      changed: signatureOf(fresh) !== signatureOf(data.value),
      apply: () => {
        data.value = fresh;
      },
    };
  };

  return { posts, loading: pending, error, refresh, fetchQuietly };
}
