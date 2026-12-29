export const POST_LIMIT = 500;

// Headroom below POST_LIMIT, applied to both characters and bytes.
const SAFETY_MARGIN = 20;
const LIMIT = POST_LIMIT - SAFETY_MARGIN;

const segmenter = new Intl.Segmenter('en', { granularity: 'grapheme' });

const countGraphemes = (text: string): number => [...segmenter.segment(text)].length;

export function postLength(text: string): { chars: number; bytes: number } {
  return { chars: countGraphemes(text), bytes: Buffer.byteLength(text, 'utf8') };
}

// Bound is POST_LIMIT minus SAFETY_MARGIN, on both characters and bytes.
export function fits(text: string): boolean {
  const { chars, bytes } = postLength(text);

  return chars <= LIMIT && bytes <= LIMIT;
}

export class PostTooLong extends Error {
  constructor(message = 'fixed part of the post exceeds the limit') {
    super(message);
    this.name = 'PostTooLong';
  }
}

const compose = (fixed: string, elastic: string, join: string): string =>
  elastic === '' ? fixed : `${fixed}${join}${elastic}`;

// Cut points are the ends of words (a non-space followed by a space), longest first.
function wordEndsDescending(elastic: string): number[] {
  const ends = [...elastic.matchAll(/(?<=\S)(?=\s)/g)].map((m) => m.index ?? 0);

  return ends.reverse();
}

// Shortens `elastic` from the tail, on word boundaries, until the composed post fits.
// Falls back to `fixed` alone (dropping the join) when no word of `elastic` fits.
// `trimmed` counts graphemes removed from `elastic`; the dropped join is not counted.
export function trimToFit(
  fixed: string,
  elastic: string,
  join: string,
): { text: string; trimmed: number } {
  const whole = compose(fixed, elastic, join);
  if (fits(whole)) return { text: whole, trimmed: 0 };
  if (!fits(fixed)) throw new PostTooLong();

  for (const end of [...wordEndsDescending(elastic), 0]) {
    const kept = elastic.slice(0, end);
    const text = compose(fixed, kept, join);
    if (fits(text)) {
      return { text, trimmed: countGraphemes(elastic) - countGraphemes(kept) };
    }
  }

  return { text: fixed, trimmed: countGraphemes(elastic) };
}
