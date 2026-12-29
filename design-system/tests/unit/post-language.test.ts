import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

// Criterion 8.3 asks that a change of language be indicated. Sampling 197
// published posts across twenty days spread over the whole archive found no
// foreign-language passage at all — the site follows French media accounts,
// so the criterion is non applicable rather than failed.
//
// "None today" is not "none ever", though: the text is third-party and
// changes daily. The card carries the language when the post states one, so
// the day a foreign post appears the markup is already right. The field does
// not exist upstream yet — Bluesky records carry `langs`, the API does not
// pass it through — so this is the half that belongs to this repository.

const __dirname = dirname(fileURLToPath(import.meta.url));
const read = (c: string) =>
  readFileSync(join(__dirname, '../../src/components', `${c}.vue`), 'utf8');

describe('a post states its language when it has one (criterion 8.3)', () => {
  const source = () => read('BlueskyPostCard');

  it('the post type can carry a language', () => {
    // The type is declared in src/types.ts, where plain TypeScript can read
    // it; the card re-exports it under the name its callers already use.
    const declared = readFileSync(join(__dirname, '../../src/types.ts'), 'utf8');

    expect(declared).toMatch(/lang\?:\s*string;/);
    expect(source()).toMatch(/export type \{ BlueskyPost \} from '\.\.\/types';/);
  });

  it('the body renders it, and renders nothing when there is none', () => {
    // undefined rather than "" or "fr": a lang="" is invalid, and defaulting
    // to the page language would declare a change that is not one.
    expect(source()).toMatch(/:lang="post\.lang\s*\?\?\s*undefined"|:lang="post\.lang"/);
  });
});
