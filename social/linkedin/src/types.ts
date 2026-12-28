import type {
  LegacyPublisherListId,
  PublisherListId,
} from '@revue-de-presse/addresses/publisher-lists';
import type { Highlight as ApiHighlight } from '@revue-de-presse/social-shared/revueDePresseClient';
import type { Locale } from '@revue-de-presse/social-shared/publisherLocale';

// The publisher lists the API ranks a top 10 for (`?list=`); one LinkedIn
// post and one newsletter each.
// The lists this publisher posts to, narrowed from the site's own vocabulary.
export type PublisherList = Extract<
  PublisherListId | LegacyPublisherListId,
  'fr' | 'coop-medias' | 'us'
>;

export const PUBLISHER_LISTS: readonly PublisherList[] = ['fr', 'coop-medias', 'us'];

// What the API answers with, plus the display name this publisher resolves
// separately and prints instead of the handle.
export type Highlight = ApiHighlight & { displayName?: string };

export type TokenFile = {
  access_token: string;
  access_token_expires_at: number;
  refresh_token: string;
  refresh_token_expires_at: number;
  rotated_at: number;
};

export type StateEntry = {
  date: string;
  postUrn: string;
  postedAt: string;
  // Absent from entries written before there was more than one list: those
  // are French media posts.
  list?: PublisherList;
};

export type StateFile = {
  lastPostedDate: string | null;
  history: StateEntry[];
};

export type Config = {
  linkedinClientId: string;
  linkedinClientSecret: string;
  linkedinRedirectUri: string;
  linkedinOrganizationUrn: string;
  linkedinVersion: string;
  linkedinTokenFile: string;
  linkedinStateFile: string;
  linkedinRefreshTokenEnv: string | null;
  linkedinRotatedRefreshTokenFile: string | null;
  apiBaseUrl: string;
  apiClientSecret: string;
  logLevel: string;
  tz: string;
  // The review link and the closing hashtag, in each edition's own language:
  // an English post carries neither a French tag nor a French store page.
  postFooterUrls: Record<Locale, string>;
  postHashtags: Record<Locale, string>;
  blueskyPublicApiUrl: string;
  // Lists posted each morning; the others are built but not posted.
  publishLists: PublisherList[];
  // Partial: a list with no newsletter of its own has no entry, and the
  // renderers already leave the sign-up line out when there is no address.
  newsletterUrls: Partial<Record<PublisherList, string>>;
};
