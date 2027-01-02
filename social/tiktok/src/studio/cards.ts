import { z } from 'zod';
import { handleToDisplayName } from '@revue-de-presse/social-shared/displayNames';

const Card = z.object({
  name: z.string(),
  handle: z.string(),
  avatar: z.string().nullable(),
  at: z.coerce.date(),
  metrics: z.object({ replies: z.number(), reposts: z.number(), likes: z.number() }),
  text: z.string(),
  outlet: z.string(),
  headline: z.string().nullable(),
  pictures: z.array(z.object({ url: z.string(), alt: z.string(), width: z.number().optional(), height: z.number().optional() })).max(4),
});

export const Job = z.object({ id: z.uuid(), claim: z.string().min(1), list: z.string(), cards: z.array(Card).min(1).max(10) });

export type Card = z.infer<typeof Card>;
export type Job = z.infer<typeof Job>;

export class PictureError extends Error {}

const PICTURES = 'https://cdn.bsky.app/img/';
const TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const MOST_BYTES = 5_000_000;

const ADDRESS = /^@?[a-z0-9-]+(\.[a-z0-9-]+)+$/i;

// TikTok refuses web addresses in a video, and a handle reads as one.
export function authorOf(card: Card): string {
  const name = card.name.trim();

  return name === '' || ADDRESS.test(name) ? handleToDisplayName(name.replace(/^@/, '') || card.handle) : name;
}

export const handleOf = (card: Card): string => card.handle.split('.')[0];

export const outletOf = (card: Card): string => handleToDisplayName(card.outlet);

/** The picture as a data address, so that the page it goes in needs no network. */
export async function fetchPicture(url: string, fetcher: typeof fetch = fetch): Promise<string> {
  if (!new URL(url).href.startsWith(PICTURES)) {
    throw new PictureError('a picture from elsewhere');
  }
  const answer = await fetcher(url, { redirect: 'error', signal: AbortSignal.timeout(20_000) });
  const type = (answer.headers.get('content-type') ?? '').split(';')[0].trim();
  if (!answer.ok || answer.body === null || !TYPES.includes(type)) {
    throw new PictureError(`not a picture: ${answer.status} ${type}`);
  }

  const parts: Uint8Array[] = [];
  let size = 0;
  for await (const part of answer.body as unknown as AsyncIterable<Uint8Array>) {
    size += part.byteLength;
    if (size > MOST_BYTES) {
      throw new PictureError('a picture too heavy');
    }
    parts.push(part);
  }

  return `data:${type};base64,${Buffer.concat(parts).toString('base64')}`;
}
