import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(__dirname, '../..');
const sheet = readFileSync(join(root, 'src/styles/components.css'), 'utf8');
const tokens = readFileSync(join(root, 'src/tokens/tokens.css'), 'utf8');
const fr = JSON.parse(readFileSync(join(root, 'src/locales/fr-FR.json'), 'utf8'));

const px = (name: string): number => {
  const found = new RegExp(`${name}:\\s*([0-9.]+)px`).exec(tokens);
  return found ? Number(found[1]) : Number.NaN;
};

// The original app's right-hand column, the width a card is read at there.
const CARD_COLUMN = 600;

describe('the shapes of the review', () => {
  it('rounds a corner just enough to soften it', () => {
    expect(px('--radius-default')).toBeLessThanOrEqual(3);
    expect(px('--radius-selectable')).toBeLessThanOrEqual(3);
    expect(px('--radius-date-picker')).toBeLessThanOrEqual(3);
  });

  it('rounds nothing in the review more than the tokens do', () => {
    const rounder = /border-radius:\s*([0-9.]+)rem/g;
    const rems = [...sheet.matchAll(rounder)].map((found) => Number(found[1]));
    for (const rem of rems) expect(rem).toBeLessThanOrEqual(0.2);
  });

  it('reads a publication at the width the daily review reads it', () => {
    expect(sheet).toMatch(
      new RegExp(
        `\\.rdp-topic-map__publication \\{[^}]*max-inline-size:\\s*${CARD_COLUMN}px`,
      ),
    );
    expect(sheet).toMatch(
      new RegExp(`\\.rdp-presses__articles > li \\{[^}]*max-inline-size:\\s*${CARD_COLUMN}px`),
    );
  });

  it('centres those cards under what they belong to', () => {
    const centred = /\.rdp-topic-map__publication \{[^}]*margin-inline:\s*auto/;
    expect(sheet).toMatch(centred);
    expect(sheet).toMatch(/\.rdp-presses__articles > li \{[^}]*margin-inline:\s*auto/);
  });

  it('draws no line between two cards: the gap already parts them', () => {
    const between = [
      /\.rdp-topic-map__publication \+ \.rdp-topic-map__publication \{[^}]*\}/,
      /\.rdp-presses__articles > li \+ li \{[^}]*\}/,
    ];
    for (const rule of between) {
      const found = rule.exec(sheet);
      expect(found, String(rule)).not.toBeNull();
      expect(found?.[0]).not.toMatch(/border-block-start:\s*[^;]*solid/);
    }
  });

  it('rounds no control into a pill', () => {
    const pills = [
      /\.rdp-choice-bar \{[^}]*border-radius:\s*999px/,
      /\.rdp-topic-map__keyword \{[^}]*border-radius:\s*999px/,
    ];
    for (const pill of pills) expect(sheet).not.toMatch(pill);
  });

  it('sets back the words beside an outlet’s face, never the face', () => {
    const row = /\.rdp-topic-map__row-outlets \{[^}]*\}/.exec(sheet);
    expect(row?.[0]).not.toMatch(/opacity/);
    expect(sheet).toMatch(/\.rdp-topic-map__carrier-tally \{[^}]*opacity/);
  });

  it('counts keywords under a family, not subjects', () => {
    expect(fr['topic-map.family.subjects']).toContain('mots-clefs');
    expect(fr['topic-map.family.subjects']).not.toContain('sujets');
  });
});
