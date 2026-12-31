import type { SocialPlatform } from '@revue-de-presse/social-shared/revueDePresseClient';

/** How links to a site's profiles are recognised; global, capturing the username. */
export type ProfileLinks = { profileLink: RegExp };

export type PlatformDescriptor = {
  platform: SocialPlatform;
  /** Global; captures the username of a profile link. */
  profileLink: RegExp;
  oembedUrlFor: (username: string) => string;
  /** Reads the body of a successful oEmbed reply. */
  readResolution: (body: unknown) => { exists: boolean; authorName?: string };
  resolutionProvesAbsence: boolean;
  corroboratesByName: boolean;
  /**
   * Where the profile itself is served, when it may be read as evidence in
   * its own right. Absent means the platform offers no such page.
   */
  profilePageUrlFor?: (username: string) => string;
  /** A site whose usernames are this platform's too: whoever holds one holds the other. */
  sharesHandlesWith?: ProfileLinks;
};

// A post, a reel or a story is linked under a path of its own, never a username.
export const INSTAGRAM: ProfileLinks = {
  profileLink:
    /(?<![A-Za-z0-9-])instagram\.com\\?\/(?!(?:p|reels?|stories|explore|share|tv)\\?\/)([A-Za-z0-9_.]{1,30})(?![A-Za-z0-9_.])/gi,
};

export const TIKTOK: PlatformDescriptor = {
  platform: 'tiktok',
  // A link to one video is no claim on its author's profile.
  profileLink: /tiktok\.com\/@([A-Za-z0-9_.]{1,24})(?![A-Za-z0-9_.]|\\?\/(?:video|photo)\b)/g,
  oembedUrlFor: (username) =>
    `https://www.tiktok.com/oembed?url=${encodeURIComponent(`https://www.tiktok.com/@${username}`)}`,
  readResolution: (body) => {
    const { author_name: authorName } = body as { author_name?: unknown };
    return { exists: true, ...(typeof authorName === 'string' ? { authorName } : {}) };
  },
  resolutionProvesAbsence: true,
  corroboratesByName: true,
};

export const THREADS: PlatformDescriptor = {
  platform: 'threads',
  // A link to one post is no claim on its author's profile.
  profileLink: /(?<![A-Za-z0-9-])threads\.(?:net|com)\/@([A-Za-z0-9_.]{1,30})(?![A-Za-z0-9_.]|\/post\/)/g,
  oembedUrlFor: (username) =>
    `https://graph.threads.net/v1.0/oembed?url=${encodeURIComponent(`https://www.threads.com/@${username}`)}`,
  readResolution: () => ({ exists: true }),
  // A refused profile may well exist.
  resolutionProvesAbsence: false,
  corroboratesByName: false,
  profilePageUrlFor: (username) => `https://www.threads.com/@${username}`,
  sharesHandlesWith: INSTAGRAM,
};

export const DESCRIPTORS: readonly PlatformDescriptor[] = [TIKTOK, THREADS];
