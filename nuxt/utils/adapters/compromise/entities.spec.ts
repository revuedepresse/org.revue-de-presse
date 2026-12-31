import { describe, expect, it } from 'vitest';
import { customEntityRecognizer } from '../custom/entities';
import { compromiseEntityRecognizer } from './entities';

const texts = [
  'Alice Smith works at Acme in Paris.',
  'Alice Smith visits Paris.',
  'Acme opens an office in Paris.',
];

describe('compromiseEntityRecognizer', () => {
  it('recognizes entities through the library and indexes article rows', () => {
    expect(compromiseEntityRecognizer.recognize(texts[0]!)).toEqual(
      expect.arrayContaining(['Alice Smith', 'Acme', 'Paris']),
    );
    const rows = compromiseEntityRecognizer.index(texts, { floor: 2 });
    expect(rows.length).toBeGreaterThan(0);
    rows.forEach((row) => {
      expect(row.articles).toBe(row.seen.length);
      expect(row.articles).toBeGreaterThanOrEqual(2);
    });
    expect(compromiseEntityRecognizer.index(texts, { floor: 2 })).toEqual(rows);
  });

  it('matches known names at whole boundaries and prefers the longest name', () => {
    const known = new Set(['Paris', 'Cour des comptes']);

    expect(compromiseEntityRecognizer.recognize('Parisien', known)).not.toContain('Paris');
    expect(compromiseEntityRecognizer.recognize('Paris', known)).toContain('Paris');
    expect(
      compromiseEntityRecognizer.recognize('Saisine de la Cour des comptes.', known),
    ).toContain('Cour des comptes');
  });

  it('records the current French output difference without claiming parity', () => {
    const text = 'Saisine de la Cour des comptes.';
    expect(customEntityRecognizer.recognize(text)).toContain('Cour des comptes');
    expect(compromiseEntityRecognizer.recognize(text)).toEqual(['Cour']);
  });
});
