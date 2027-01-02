import { CAPTURE_FOOTROOM_PX, CAPTURE_HEADROOM_PX } from '../render/scrollChoreo.ts';
import { authorOf, handleOf, outletOf, type Card } from './cards.ts';
import type { DrawList, Locale, SitePost } from './siteCard.ts';

/** A card whose pictures were fetched: their addresses are data. */
export type ReadyCard = Card;
export type Looks = { style: string; icons: string; font?: string };

// What the site's page leaves around its list on a phone as wide as the video.
const STYLE = `
  body { margin: 0; background: var(--color-taupe-grey); font-family: Roboto, sans-serif; }
  main { box-sizing: border-box; padding: calc(${CAPTURE_HEADROOM_PX}px + var(--separation-2)) 30px calc(64px + ${CAPTURE_FOOTROOM_PX}px); }
  .rdp-bsky-post__avatar img { opacity: 1 !important; }
  .rdp-bsky-post__card-host { display: none; }
`;

export const localeOf = (list: string): Locale => (list === 'us' ? 'en-US' : 'fr-FR');

// TikTok refuses web addresses in a video: the outlet is named in their place.
const postOf = (card: ReadyCard, place: number): SitePost => ({
  id: String(place),
  authorName: authorOf(card),
  authorHandle: handleOf(card),
  authorAvatarUrl: card.avatar ?? undefined,
  body: card.text.replace(/\n{3,}/g, '\n\n').trim(),
  publishedAt: card.at,
  metrics: card.metrics,
  illustrations: card.pictures.map(({ url, ...rest }) => ({ ...rest, src: url, full: url })),
  linkUrl: 'https://bsky.app/',
  linkTitle: card.headline === null ? outletOf(card) : `${outletOf(card)} — ${card.headline}`,
  publicationUrl: 'https://bsky.app/',
});

export async function cardPage(cards: readonly ReadyCard[], locale: Locale, draw: DrawList, looks: Looks): Promise<string> {
  const face = looks.font === undefined ? '' : `@font-face { font-family: Roboto; src: url(data:font/woff2;base64,${looks.font}) format('woff2'); }`;

  return `<!doctype html><html lang="${locale.slice(0, 2)}"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'">
<style>${face}${looks.style}${STYLE}</style></head><body><div hidden>${looks.icons}</div><main>${await draw(cards.map(postOf), locale)}</main></body></html>`;
}
