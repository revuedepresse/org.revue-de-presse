// Nitro plugin that populates the feeds declared in utils/feeds.ts, one per
// publisher list. nuxt-module-feed fires `feed:generate` for every configured
// source; we dispatch by options.path and ask the API for that source's list.
//
// Field mapping:
//   title       ← screen_name
//   id          ← publication_id
//   link        ← url
//   description ← text                       (plain-text fallback for RSS 2.0 readers)
//   content     ← <img …/> + linkifyForFeed(text)  (HTML in <content:encoded>; the
//                                                   avatar is inlined at 48×48 to
//                                                   match the on-site Bluesky post
//                                                   card avatar size)
//
// Errors are swallowed (legacy used logger.error noop). On any failure the
// feed still renders with channel metadata and zero items rather than 5xx.

import { defineNitroPlugin } from 'nitropack/runtime/plugin';
import { ONE_SHORT_TRY, legacyStatusesOf, membersOf, messageOf, shapedLike, statusOf } from '../utils/upstream';
import { blueskyProfileUrl, smallAvatar } from '@revue-de-presse/addresses/bluesky-hosts';
import { isDefaultList, uidForList } from '../../utils/publisher-lists';
import type { NitroCtx } from 'nuxt-module-feed';
import { find } from 'linkifyjs';
import { httpAddress } from '@design-system/utils/http-address';
import { cleanForFeed } from '../../utils/clean-text';
import { yesterdayYmd } from '../../utils/dates';
import { publishedFeedSources, feedLink, feedSourceByPath } from '../../utils/feeds';
import type { PublisherListId } from '../../utils/publisher-lists';
import { logger } from '../utils/logger';

const log = logger.child({ plugin: 'feed' });

export type RawStatus = {
  screen_name?: string;
  publication_id?: string;
  url?: string;
  avatar_url?: string;
  text?: string;
  date?: string;
  link_url?: string | null;
  link_title?: string | null;
  status?: RawStatus;
};

export type FeedItem = {
  title: string;
  id: string;
  link: string;
  description: string;
  content: string;
  date: Date;
};

// On-site Bluesky post card renders the avatar at 48×48 (see
// design-system/src/components/BlueskyPostCard.vue). Keep the inline
// <img> in <content:encoded> at the same dimensions so feed readers show
// it consistently with the site.
const AVATAR_PX = 48;

// Bluesky CDN serves avatars in two sizes:
//   /img/avatar/plain/...           ~1000px, 150-300KB
//   /img/avatar_thumbnail/plain/... ~150px,  <15KB
// The feed only needs a small inline image, so we route to the thumbnail.
// Non-Bluesky URLs are passed through unchanged.
export const shrinkBlueskyAvatar = smallAvatar;

// Bluesky handles are domain-shaped (@franceculture.fr, @user.bsky.social),
// which linkifyjs's built-in mention plugin (Twitter-style @name) does not
// recognise. We detect handles with a small regex and let linkifyjs.find()
// take care of URL and email detection in the surrounding text. The
// `(?<!\w)` lookbehind keeps "foo@bar.com" out of handle detection so
// linkifyjs sees it as email instead.
const HANDLE_RE =
  /(?<!\w)@[a-zA-Z0-9][a-zA-Z0-9-]*(?:\.[a-zA-Z0-9][a-zA-Z0-9-]*)+/g;

const htmlEscape = (s: string): string =>
  s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

// Wraps URLs (bare or with scheme), emails, and Bluesky handles in <a> tags
// so they render as clickable links inside <content:encoded>. Handles target
// https://bsky.app/profile/{handle}; URL detection is delegated to linkifyjs.
// Plain text segments are HTML-escaped.
export const linkifyForFeed = (text: string): string => {
  if (!text) return '';

  type Span = { start: number; end: number; html: string };
  const spans: Span[] = [];

  let hm: RegExpExecArray | null;
  HANDLE_RE.lastIndex = 0;
  while ((hm = HANDLE_RE.exec(text)) !== null) {
    const handle = hm[0];
    spans.push({
      start: hm.index,
      end: hm.index + handle.length,
      html: `<a href="${blueskyProfileUrl(handle.slice(1))}">${handle}</a>`,
    });
  }

  for (const t of find(text)) {
    if (!t.isLink || t.start === undefined || t.end === undefined) continue;
    if (spans.some((s) => t.start! < s.end && t.end! > s.start)) continue;
    spans.push({
      start: t.start,
      end: t.end,
      html: `<a href="${htmlEscape(t.href)}">${htmlEscape(t.value)}</a>`,
    });
  }

  spans.sort((a, b) => a.start - b.start);

  let out = '';
  let pos = 0;
  for (const s of spans) {
    out += htmlEscape(text.slice(pos, s.start));
    out += s.html;
    pos = s.end;
  }
  out += htmlEscape(text.slice(pos));
  return out;
};

export const mapStatusToFeedItem = (raw: RawStatus): FeedItem => {
  const s = raw.status ?? raw;
  const text = cleanForFeed(s.text ?? '');
  const avatar = shrinkBlueskyAvatar(httpAddress(cleanForFeed(s.avatar_url ?? '')) ?? '');
  const img = avatar
    ? `<img src="${htmlEscape(avatar)}" width="${AVATAR_PX}" height="${AVATAR_PX}" alt="" /> `
    : '';
  return {
    title: cleanForFeed(s.screen_name ?? ''),
    id: s.publication_id ?? s.url ?? '',
    link: httpAddress(s.url) ?? '',
    description: text,
    content: img + linkifyForFeed(text) + cardAnchor(s),
    date: s.date ? new Date(s.date) : new Date(),
  };
};

// The article a post attaches as a link card. The item still points at the
// post — that is what it is — so the article is offered inside the content,
// on a line of its own, the way the card sits under the body on Bluesky.
const cardAnchor = (s: RawStatus): string => {
  const url = httpAddress(cleanForFeed(s.link_url ?? ''));
  if (url === undefined) {
    return '';
  }

  const label = cleanForFeed(s.link_title ?? '') || url;

  return `<p><a href="${htmlEscape(url)}">${htmlEscape(label)}</a></p>`;
};

// The upstream call a feed makes for one day. The list is named only when it
// is not the French media: the API ranks those without being asked, so the
// call stays compatible with API releases that predate the `list` parameter —
// the same rule the browser-facing proxy follows (server/api/highlights.get.ts).
export const buildUpstreamUrl = (
  apiBaseUrl: string,
  day: string,
  list: PublisherListId,
): URL => {
  const url = new URL('/api/highlights', apiBaseUrl);
  url.searchParams.set('distinctSources', '1');
  url.searchParams.set('includeRetweets', '1');
  url.searchParams.set('excludeMedia', '0');
  url.searchParams.set('startDate', day);
  url.searchParams.set('endDate', day);
  if (!isDefaultList(list)) {
    url.searchParams.set('list', uidForList(list));
  }
  return url;
};

export default defineNitroPlugin((nitroApp) => {
  // nuxt-module-feed serves /feed.xml as `application/rss+xml` without a
  // charset; some readers default to Latin-1 and mojibake every accent
  // (`é` -> `Ã©`). Pin charset=utf-8 just before the response flushes.
  nitroApp.hooks.hook('beforeResponse', (event) => {
    if (publishedFeedSources().some((source) => source.path === event.path)) {
      event.node.res.setHeader(
        'content-type',
        'application/rss+xml; charset=utf-8',
      );
    }
  });

  nitroApp.hooks.hook('feed:generate', async (ctx: NitroCtx) => {
    const source = feedSourceByPath(ctx.options.path);
    if (!source) return;

    const { feed } = ctx;

    feed.options = {
      id: feedLink(source),
      link: feedLink(source),
      title: source.title,
      description: source.description,
      copyright: '',
    };

    const config = useRuntimeConfig();
    const apiBaseUrl = config.apiBaseUrl as string | undefined;

    if (!apiBaseUrl) {
      log.warn({ feed: source.path }, 'NUXT_API_BASE_URL is not set; emitting empty feed.');
      return;
    }

    const day = yesterdayYmd();
    const url = buildUpstreamUrl(apiBaseUrl, day, source.list);

    const callOnce = async (token: string): Promise<unknown> =>
      $fetch<unknown>(url.toString(), {
        headers: { authorization: `Bearer ${token}`, accept: 'application/ld+json' },
        ...ONE_SHORT_TRY,
      });

    let upstream: unknown;
    try {
      const { getApiToken, refreshApiToken } = await import('../utils/apiToken');
      try {
        upstream = await callOnce(await getApiToken());
      } catch (err: unknown) {
        if (statusOf(err) === 401) {
          upstream = await callOnce(await refreshApiToken());
        } else {
          throw err;
        }
      }
    } catch (err) {
      log.warn(
        { day, feed: source.path, list: source.list, err: messageOf(err) },
        'upstream fetch failed; emitting empty feed',
      );
      return;
    }

    // Adapt Hydra collection → legacy RawStatus[] so mapStatusToFeedItem stays unchanged.
    const members = shapedLike<HydraHighlight>(membersOf(upstream));
    const statuses: RawStatus[] = members.length > 0
      ? members.map((h: HydraHighlight): RawStatus => ({
          screen_name: h.screenName,
          publication_id: h.publicationId,
          url: h.url,
          avatar_url: h.avatarUrl ?? null,
          text: h.text,
          date: h.date,
          link_url: h.linkUrl ?? null,
          link_title: h.linkTitle ?? null,
        }))
      : legacyStatusesOf<RawStatus>(upstream);

    for (const raw of statuses) {
      feed.addItem(mapStatusToFeedItem(raw));
    }
  });
});
