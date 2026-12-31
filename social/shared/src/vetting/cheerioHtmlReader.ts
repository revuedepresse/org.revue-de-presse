import * as cheerio from 'cheerio';
import type { CheerioAPI } from 'cheerio';

import { handleToMatchingName } from '@revue-de-presse/social-shared/displayNames';

import { registrableDomain, sameAsBlocks } from './evidence.ts';
import type { HtmlReader } from './htmlReader.ts';
import type { ProfileLinks } from './platforms.ts';

type DomNode = ReturnType<CheerioAPI['root']>[number]['children'][number];

// The strings a reader can match against, in document order: every attribute
// value and every text node, script and comment bodies included.
function contentPieces(html: string): string[] {
  const $ = cheerio.load(html);
  const pieces: string[] = [];
  const ahead: DomNode[] = [...$.root()[0].children].reverse();
  for (let node = ahead.pop(); node !== undefined; node = ahead.pop()) {
    if (node.type === 'text' || node.type === 'comment') {
      pieces.push(node.data);
      continue;
    }
    if ('attribs' in node) for (const value of Object.values(node.attribs)) pieces.push(value);
    if ('children' in node) {
      for (let at = node.children.length - 1; at >= 0; at -= 1) ahead.push(node.children[at]);
    }
  }
  return pieces;
}

function usernamesInPieces(pieces: readonly string[], descriptor: ProfileLinks): string[] {
  const found = new Set<string>();
  for (const piece of pieces) {
    for (const [, username] of piece.matchAll(descriptor.profileLink)) {
      if (username !== undefined) found.add(username.replace(/\.$/, '').toLowerCase());
    }
  }
  return [...found];
}

// Reads the parsed DOM rather than raw bytes: entities are decoded, and tag or
// attribute names are not part of the matching haystack.
export const cheerioHtmlReader: HtmlReader = {
  usernamesIn(html, descriptor) {
    return usernamesInPieces(contentPieces(html), descriptor);
  },

  sameAsUsernames(html, descriptor) {
    const found = new Set<string>();
    for (const piece of contentPieces(html)) {
      // Never JSON.parse: a malformed block is still read, as with the raw regex.
      for (const block of sameAsBlocks(piece)) {
        for (const username of usernamesInPieces([block], descriptor)) found.add(username);
      }
    }
    return [...found];
  },

  pageDeclaresWebsite(html, website) {
    const domain = registrableDomain(website);
    if (domain.length < 4) return false;

    // A domain is matched whole, as in the raw-HTML reading.
    const escaped = domain.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pattern = new RegExp(`(?<![A-Za-z0-9-])${escaped}(?![A-Za-z0-9-]|\\.[A-Za-z])`, 'i');
    return contentPieces(html).some((piece) => pattern.test(piece));
  },

  pageNamesPublisher(html, publisherHandle) {
    const name = handleToMatchingName(publisherHandle).toLowerCase();
    if (name.length < 4) return false;

    const flattened = contentPieces(html).join(' ').toLowerCase().replace(/[^a-z0-9]+/g, ' ');
    return flattened.includes(name.replace(/[^a-z0-9]+/g, ' ').trim());
  },
};
