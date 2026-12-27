import { describe, expect, it } from 'vitest';
import { readableText } from './publication-text';

describe('a publication reads as it was written', () => {
  it('turns the typographic spaces a number is set with into ordinary ones', () => {
    expect(readableText('1\u200a297 décès')).toBe('1 297 décès');
    expect(readableText('1\u202f297 €')).toBe('1 297 €');
    expect(readableText('deux\u00a0mots')).toBe('deux mots');
  });

  it('repairs an escape the capture leaked instead of the space it stood for', () => {
    // A hair space written as \u200a and parsed as \u20 + "0a" leaves the hex
    // behind: "1 0a297" is the number 1 297 with its space spelled out.
    expect(readableText('Selon l’assurance maladie, 1 0a297 décès')).toBe(
      'Selon l’assurance maladie, 1 297 décès',
    );
    expect(readableText('2 02f500 personnes')).toBe('2 500 personnes');
  });

  it('leaves text that says what it means alone', () => {
    expect(readableText('18h00, 1297 décès, 0a is not a number')).toBe(
      '18h00, 1297 décès, 0a is not a number',
    );
  });
});
