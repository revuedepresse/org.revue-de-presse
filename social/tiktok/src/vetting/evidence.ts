import { TIKTOK, type PlatformDescriptor } from './platforms.ts';

// Pages an outlet is likely to declare its accounts on, tried in this order.
export const DECLARATION_PATHS = ['/', '/about', '/about-us', '/contact'];

export type Declaration = {
  username: string;
  declaredOn: string;
  inSameAs: boolean;
};

export type Resolution = {
  username: string;
  exists: boolean;
  authorName?: string;
};

export type Evidence = {
  publisherHandle: string;
  website: string | null;
  // 'handle' when the address is the handle itself, 'mapping' when it was
  // looked up; a looked-up address counts only once a page confirms it.
  websiteSource?: 'handle' | 'mapping';
  websiteNamesPublisher?: boolean;
  /** Whether any page actually read named the publisher. */
  pagesNamedPublisher?: boolean;
  declarations: Declaration[];
  resolutions: Resolution[];
  pagesRead: string[];
  pagesFailed: string[];
};

export function usernamesIn(html: string, descriptor: PlatformDescriptor = TIKTOK): string[] {
  const found = new Set<string>();
  for (const [, username] of html.matchAll(descriptor.profileLink)) {
    if (username !== undefined) found.add(username.replace(/\.$/, '').toLowerCase());
  }
  return [...found];
}

// schema.org puts an organisation's own profiles in sameAs, which is a
// stronger claim than a link anywhere on the page.
export function sameAsUsernames(html: string, descriptor: PlatformDescriptor = TIKTOK): string[] {
  const found = new Set<string>();
  for (const [, block] of html.matchAll(/"sameAs"\s*:\s*(\[[^\]]*\])/g)) {
    for (const username of usernamesIn(block ?? '', descriptor)) found.add(username);
  }
  return [...found];
}
