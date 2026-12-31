// A permalink can run past a hundred characters — the address of an article
// carries its whole title. A post card shows a readable form of it, while the
// link still points at the address itself.
//
// Cards sit in a grid of fixed-width columns, so a token longer than the
// column would either widen the card or spill out of it. Dropping the scheme
// and `www.` buys back a dozen characters, which is how a browser's address
// bar and Bluesky itself show links too.

export const URL_DISPLAY_MAX = 48;

type Shown = { host: string; rest: string };

// The host as the address resolves it, never as it is spelled: what stands
// before an @ is a name, not a place. The rest is kept as it was written.
function shownParts(url: string): Shown | undefined {
  const bare = url.replace(/^https?:\/\//i, '');
  try {
    const { host } = new URL(`https://${bare}`);
    const authority = /^[^/?#\\]*/.exec(bare)?.[0] ?? '';

    return { host: host.replace(/^www\./, ''), rest: bare.slice(authority.length) };
  } catch {
    return undefined;
  }
}

export function displayUrl(url: string): string {
  const { host, rest } = shownParts(url) ?? { host: '', rest: url };
  const path = rest.replace(/\/$/, '');

  if (host.length + path.length <= URL_DISPLAY_MAX) {
    return `${host}${path}`;
  }

  return `${host}${path.slice(0, Math.max(0, URL_DISPLAY_MAX - 1 - host.length))}…`;
}

export function isTruncatedUrl(candidate: string): boolean {
  return /(\.\.\.|…)$/.test(candidate.trim());
}

// The site an address points at, as a reader would name it. Shown under a
// link card's headline: when the anchor is the article's title, this is the
// only way to see where the link goes before following it.
export function urlHost(url: string): string {
  return shownParts(url)?.host ?? '';
}
