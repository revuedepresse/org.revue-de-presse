// What the studio's page knows by itself: the choices a person has to make,
// and the moment a local date and hour stand for.

import type { BlueskyPost } from '@design-system/components/BlueskyPostCard.vue';
import { avatarThumbnail } from './bluesky-posts';

export const PRIVACY_LEVELS = ['PUBLIC_TO_EVERYONE', 'MUTUAL_FOLLOW_FRIENDS', 'FOLLOWER_OF_CREATOR', 'SELF_ONLY'] as const;
export type PrivacyLevel = (typeof PRIVACY_LEVELS)[number];

export const STUDIO_LISTS = ['fr', 'coop-medias', 'fr-coop-medias', 'us'] as const;
export type StudioList = (typeof STUDIO_LISTS)[number];

export const FIRST_DAY = '2025-03-04';
export const MOST_DAYS = 7;
export const MOST_CHARACTERS = 2_200;
export const VIDEO_SECONDS = 60;
const SOONEST_SECONDS = 15 * 60;
const LATEST_SECONDS = 30 * 86_400;

export type Story = { url: string; outlet: string; headline: string | null; day: string };
export type OwnPost = {
  uri: string;
  name: string;
  handle: string;
  avatar: string | null;
  text: string;
  at: string;
  pictures: number;
  images: { url: string; alt: string; width?: number; height?: number }[];
  metrics?: BlueskyPost['metrics'];
  story: Story;
};
export type Offer = { fewest: number; most: number; stories: Story[]; posts: OwnPost[] };
/** An offer, and what was asked to get it. */
export type Offered = Offer & { day: string; days: number; list: StudioList };
export type StudioAccount = { did: string; handle: string; tiktok: boolean };
export type Render = {
  id: string;
  state: 'queued' | 'rendering' | 'ready' | 'failed' | 'gone';
  place: number;
  list: string;
  day: string;
  video: string | null;
  endsAt: number | null;
};
export type Creator = {
  /** Which TikTok account this is, to post to this one and no other. */
  account: string;
  nickname: string;
  username: string | null;
  avatar: string | null;
  privacyLevels: PrivacyLevel[];
  commentsOff: boolean;
  duetsOff: boolean;
  stitchesOff: boolean;
  mostSeconds: number;
};
export type Publication = {
  id: string;
  state: 'scheduled' | 'sending' | 'processing' | 'published' | 'failed' | 'refused' | 'cancelled' | 'missed' | 'uncertain';
  reason: string | null;
  scheduled: boolean;
  dueAt: number;
  zone: string;
  description: string;
  privacyLevel: PrivacyLevel | null;
  postId: string | null;
};

export type Choices = {
  description: string;
  privacyLevel: PrivacyLevel | null;
  allowsComments: boolean;
  allowsDuets: boolean;
  allowsStitches: boolean;
  commercial: boolean;
  ownBrand: boolean;
  brandedContent: boolean;
};

export const noChoices = (): Choices => ({
  description: '',
  privacyLevel: null,
  allowsComments: false,
  allowsDuets: false,
  allowsStitches: false,
  commercial: false,
  ownBrand: false,
  brandedContent: false,
});

/** Why a post cannot go out yet, as the code the API would refuse it with. */
export function missingChoice(choices: Choices, creator: Creator): string | null {
  if (creator.mostSeconds < VIDEO_SECONDS) return 'too-long';
  if (choices.description.length > MOST_CHARACTERS) return 'description-too-long';
  if (choices.privacyLevel === null) return 'choose-privacy';
  if (!creator.privacyLevels.includes(choices.privacyLevel)) return 'privacy-unavailable';
  if (choices.commercial && !choices.ownBrand && !choices.brandedContent) return 'disclosure-incomplete';
  if (choices.commercial && choices.brandedContent && choices.privacyLevel === 'SELF_ONLY') return 'branded-private';

  return null;
}

function wallClock(instant: number, zone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
  }).formatToParts(instant);
  const of = (type: string): string => parts.find((part) => part.type === type)?.value ?? '';

  return `${of('year')}-${of('month')}-${of('day')}T${of('hour')}:${of('minute')}`;
}

/**
 * The moment, in seconds, a date and an hour name in a zone. An hour a clock
 * change skips names none; one it repeats names the first.
 */
export function momentOf(day: string, hour: string, zone: string): number | null {
  const asked = `${day}T${hour}`;
  const asIfUtc = Date.parse(`${asked}:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(asked) || Number.isNaN(asIfUtc)) return null;

  const found = [-1, 1]
    .map((side) => {
      const near = asIfUtc + side * 86_400_000;

      return asIfUtc - (Date.parse(`${wallClock(near, zone)}:00Z`) - near);
    })
    .filter((instant) => wallClock(instant, zone) === asked);

  return found.length === 0 ? null : Math.min(...found) / 1_000;
}

export const dayAndHourOf = (seconds: number, zone: string): { day: string; hour: string } => {
  const [day = '', hour = ''] = wallClock(seconds * 1_000, zone).split('T');

  return { day, hour };
};

export const mayBeScheduled = (at: number, now: number): boolean => at >= now + SOONEST_SECONDS && at <= now + LATEST_SECONDS;

export const daysOfReach = (now: number, zone: string): { min: string; max: string } => ({
  min: dayAndHourOf(now + SOONEST_SECONDS, zone).day,
  max: dayAndHourOf(now + LATEST_SECONDS, zone).day,
});

export const composerFor = (story: Story): string => `https://bsky.app/intent/compose?text=${encodeURIComponent(`\n\n${story.url}`)}`;

/** A person's own post as the card every list of posts is made of. */
export const cardOf = (post: OwnPost): BlueskyPost => ({
  id: post.uri,
  authorName: post.name,
  authorHandle: post.handle,
  authorAvatarUrl: post.avatar === null ? undefined : (avatarThumbnail(post.avatar) ?? post.avatar),
  body: post.text,
  publishedAt: new Date(post.at),
  metrics: post.metrics ?? { replies: 0, reposts: 0, likes: 0 },
  illustrations: post.images.map(({ url, ...rest }) => ({ ...rest, src: url, full: url })),
  linkUrl: post.story.url,
  linkTitle: post.story.headline ?? undefined,
  publicationUrl: `https://bsky.app/profile/${post.handle}/post/${post.uri.split('/').pop()}`,
});

/** New posts after those already on the page, which keep their place. */
export function inPlace(before: OwnPost[], now: OwnPost[]): OwnPost[] {
  const found = new Map(now.map((post) => [post.uri, post]));
  const kept = before.flatMap(({ uri }) => found.get(uri) ?? []);
  const known = new Set(kept.map(({ uri }) => uri));

  return [...kept, ...now.filter(({ uri }) => !known.has(uri))];
}

export function moved<T>(items: readonly T[], from: number, by: -1 | 1): T[] {
  const to = from + by;
  if (to < 0 || to >= items.length) return [...items];
  const copy = [...items];
  copy.splice(to, 0, ...copy.splice(from, 1));

  return copy;
}

export const isSettling = (publication: Publication): boolean => ['sending', 'processing'].includes(publication.state);

export const videoOnTikTok = (username: string | null, postId: string | null): string | null =>
  username === null || postId === null ? null : `https://www.tiktok.com/@${encodeURIComponent(username)}/video/${postId}`;
