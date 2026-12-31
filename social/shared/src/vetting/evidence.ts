import { handleToMatchingName } from '@revue-de-presse/social-shared/displayNames';

import type { PlatformDescriptor, ProfileLinks } from './platforms.ts';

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

export type Backlink = {
  username: string;
  /** Whether the profile's own page declares the publisher's address. */
  declaresWebsite: boolean;
  profileUrl: string;
};

export type SiblingHandle = {
  username: string;
  declaredOn: string;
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
  /** Profiles read from the platform's side; empty until one is probed. */
  backlinks: Backlink[];
  /** Handles the publisher links on the site this platform shares usernames with. */
  siblingHandles?: SiblingHandle[];
};

// The address a publisher is held under, as a profile would print it: no
// scheme, no www, no path. Comparing whole registrable domains keeps a
// profile naming "lemonde.fr" from confirming an entry for "monde.fr".
export function registrableDomain(website: string): string {
  return website
    .replace(/^[a-z]+:\/\//i, '')
    .replace(/^www\./i, '')
    .replace(/[/?#].*$/, '')
    .toLowerCase();
}

export function pageDeclaresWebsite(html: string, website: string): boolean {
  const domain = registrableDomain(website);
  if (domain.length < 4) return false;

  // A domain is matched whole. A dot may precede it, the publisher's own host
  // usually being a subdomain, but a letter or a hyphen may not: another
  // outlet owns "not-mediapart.fr". Nor may a further label follow it.
  const escaped = domain.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?<![A-Za-z0-9-])${escaped}(?![A-Za-z0-9-]|\\.[A-Za-z])`, 'i').test(html);
}

export function usernamesIn(html: string, descriptor: ProfileLinks): string[] {
  const found = new Set<string>();
  for (const [, username] of html.matchAll(descriptor.profileLink)) {
    if (username !== undefined) found.add(username.replace(/\.$/, '').toLowerCase());
  }
  return [...found];
}

/** The lists a page files under sameAs, each read once from its opening to its end. */
export function sameAsBlocks(text: string): string[] {
  const blocks: string[] = [];
  const opening = /"sameAs"\s*:\s*\[/g;
  while (opening.exec(text) !== null) {
    const from = opening.lastIndex;
    const end = text.indexOf(']', from);
    if (end === -1) break;
    blocks.push(text.slice(from, end));
    opening.lastIndex = end + 1;
  }
  return blocks;
}

// schema.org puts an organisation's own profiles in sameAs, which is a
// stronger claim than a link anywhere on the page.
export function sameAsUsernames(html: string, descriptor: PlatformDescriptor): string[] {
  const found = new Set<string>();
  for (const block of sameAsBlocks(html)) {
    for (const username of usernamesIn(block, descriptor)) found.add(username);
  }
  return [...found];
}

// A page confirms an address when it prints the publisher's name, which is
// what stops a wrong entry in the lookup from vetting another outlet's
// account.
export function pageNamesPublisher(html: string, publisherHandle: string): boolean {
  const name = handleToMatchingName(publisherHandle).toLowerCase();
  if (name.length < 4) return false;

  const flattened = html.toLowerCase().replace(/[^a-z0-9]+/g, ' ');
  return flattened.includes(name.replace(/[^a-z0-9]+/g, ' ').trim());
}
