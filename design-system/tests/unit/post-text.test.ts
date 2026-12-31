import { describe, expect, it } from 'vitest';
import { stylesFor } from './_styles';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
import { refinePostText } from '../../src/utils/post-text';

// Two criteria about text the site reproduces rather than writes.
//
// 9.4 asks that each short citation use a <q>. Two posts in five quote
// someone between guillemets and nothing on the page was a <q>.
//
// 13.6 asks that cryptic content either have its meaning available or, when
// decorative, be hidden from assistive technologies. Nearly one post in two
// carries an emoji. They are not all alike: an arrow standing in for "see the
// link" repeats what the sentence and the link already say, while an emoji
// like a heart has a name every screen reader announces — its meaning is
// already available by an accessibility-supported method, and inventing an
// alternative would put words in the author's mouth. So arrows are hidden and
// the rest is left to be announced.

describe('quotations inside reproduced post text', () => {
  it('marks a quoted sentence as a quotation, without its guillemets', () => {
    const pieces = refinePostText('Il a dit : « la nuit a été plus longue que prévu ».');

    const quote = pieces.find((p) => p.kind === 'quote');
    expect(quote?.value).toBe('la nuit a été plus longue que prévu');
    expect(pieces.map((p) => p.value).join('')).not.toContain('«');
  });

  it('leaves a quoted name alone, because a name is not a citation', () => {
    const pieces = refinePostText('« Le Canard » publie une vidéo.');

    expect(pieces.every((p) => p.kind === 'text')).toBe(true);
    expect(pieces.map((p) => p.value).join('')).toContain('« Le Canard »');
  });

  it('leaves an unmatched guillemet alone', () => {
    const pieces = refinePostText('Il ouvre « sans jamais refermer la citation ici');

    expect(pieces.every((p) => p.kind === 'text')).toBe(true);
  });
});

describe('cryptic content inside reproduced post text', () => {
  it('hides an arrow that only points at the link', () => {
    const pieces = refinePostText('Notre enquête ➡ https://example.org');

    expect(pieces.some((p) => p.kind === 'decoration' && p.value.includes('➡'))).toBe(true);
  });

  it('hides a pointing hand the same way', () => {
    expect(refinePostText('À lire 👉 ici').some((p) => p.kind === 'decoration')).toBe(true);
  });

  it('leaves an expressive emoji to be announced', () => {
    const pieces = refinePostText('Au revoir William Sheller 🖤');

    expect(pieces.every((p) => p.kind === 'text')).toBe(true);
    expect(pieces.map((p) => p.value).join('')).toContain('🖤');
  });
});

describe('text the criteria do not touch', () => {
  it('returns plain text as one piece', () => {
    const pieces = refinePostText('Une phrase ordinaire.');

    expect(pieces).toEqual([{ kind: 'text', value: 'Une phrase ordinaire.' }]);
  });

  it('never loses or reorders a character it does not deliberately drop', () => {
    const src = 'Avant ➡ « une citation assez longue pour compter » après 🖤';
    const rebuilt = refinePostText(src)
      .map((p) => (p.kind === 'quote' ? `« ${p.value} »` : p.value))
      .join('');

    expect(rebuilt).toBe(src);
  });
});

describe('the post card renders those pieces as markup', () => {
  const card = () =>
    readFileSync(
      join(dirname(fileURLToPath(import.meta.url)), '../../src/components/BlueskyPostCard.vue'),
      'utf8'
    );

  it('puts a citation in a <q>', () => {
    expect(card()).toMatch(/<q\s*>/);
  });

  it('hides a decoration from assistive technologies', () => {
    const s = card();
    const branch = s.slice(s.indexOf("seg.kind === 'decoration'"));
    expect(branch.slice(0, 220)).toMatch(/aria-hidden="true"/);
  });

  it('spells out the guillemets rather than trusting the user agent locale', () => {
    expect(stylesFor('BlueskyPostCard')).toMatch(/quotes:/);
  });

  it('feeds its text through the refiner', () => {
    expect(card()).toMatch(/refinePostText/);
  });
});

// The card cuts a post into segments at each mention and link, then refines
// the plain-text ones. A segment therefore ends exactly where a mention
// begins, which turned the single space in "with @laist.com" into a trailing
// space at the end of a string — and it was stripped, so the card read
// "with@laist.com". Only a space a newline follows is trailing; a space at
// the end of a segment is the one holding two words apart.
describe('refinePostText keeps the space before a mention', () => {
  const textOf = (raw: string): string =>
    refinePostText(raw)
      .map((piece) => piece.value)
      .join('');

  it('keeps the space a segment ends on', () => {
    expect(textOf('officials failed to stop it.\n\nwith ')).toBe(
      'officials failed to stop it.\n\nwith ',
    );
  });

  it('keeps it after a sentence too, as in "en chef @someone"', () => {
    expect(textOf('en chef ')).toBe('en chef ');
  });

  it('still strips the spaces that padded a line end', () => {
    expect(textOf('one   \ntwo\t\nthree')).toBe('one\ntwo\nthree');
  });
});

describe('a quotation mark that is never closed', () => {
  it('costs no more than the text is long', () => {
    const value = `«${'\n'.repeat(2_000)}`;
    const from = performance.now();

    expect(refinePostText(value)).toEqual([{ kind: 'text', value }]);
    expect(performance.now() - from).toBeLessThan(200);
  });

  it('still lifts a quotation out of the room left inside its marks', () => {
    expect(refinePostText('« \n la nuit a été longue \n »')).toEqual([
      { kind: 'quote', value: 'la nuit a été longue' },
    ]);
  });
});
