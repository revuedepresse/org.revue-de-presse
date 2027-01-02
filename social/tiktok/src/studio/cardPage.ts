import { authorOf, outletOf, type Card } from './cards.ts';

/** A card whose pictures were fetched: their addresses are data. */
export type ReadyCard = Card;

const ESCAPED: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escaped = (text: string): string => text.replace(/[&<>"']/g, (sign) => ESCAPED[sign]);

const STYLE = `
  * { box-sizing: border-box; margin: 0; }
  body { background: #e9eef0; color: #16232b; font: 25px/1.4 Roboto, 'Noto Sans', 'Noto Color Emoji', sans-serif; padding: 96px 24px 250px; }
  article { background: #fff; border-radius: 22px; padding: 28px; min-height: 400px; display: flex; flex-direction: column; gap: 18px; }
  article + article { margin-top: 28px; }
  h2 { font-size: 24px; line-height: 1.25; overflow-wrap: anywhere; }
  .words { white-space: pre-line; overflow-wrap: anywhere; }
  .pictures { display: grid; gap: 8px; grid-template-columns: 1fr 1fr; }
  .pictures img { width: 100%; height: 150px; object-fit: cover; border-radius: 12px; display: block; }
  .pictures img:only-child { grid-column: 1 / -1; height: 280px; object-fit: contain; background: #e9eef0; }
  .about { margin-top: auto; border-top: 2px solid #e9eef0; padding-top: 16px; font-size: 19px; line-height: 1.35; color: #47565f; overflow-wrap: anywhere; }
  .about strong { display: block; color: #16232b; }
`;

const article = (card: ReadyCard): string => `<article>
  <h2>${escaped(authorOf(card))}</h2>
  <p class="words">${escaped(card.text.replace(/\n{3,}/g, '\n\n').trim())}</p>
  ${card.pictures.length === 0 ? '' : `<div class="pictures">${card.pictures.map((p) => `<img src="${escaped(p.url)}" alt="">`).join('')}</div>`}
  <p class="about"><strong>${escaped(outletOf(card))}</strong>${card.headline === null ? '' : escaped(card.headline)}</p>
</article>`;

export function cardPage(cards: readonly ReadyCard[], font?: string): string {
  const face = font === undefined ? '' : `@font-face { font-family: Roboto; src: url(data:font/woff2;base64,${font}) format('woff2'); }`;

  return `<!doctype html><html><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'">
<style>${face}${STYLE}</style></head><body>${cards.map(article).join('\n')}</body></html>`;
}
