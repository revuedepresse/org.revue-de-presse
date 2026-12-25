import { describe, expect, it } from 'vitest';
import { cleanQuote, plainText, QUOTE_LIMIT } from './quotes';

describe('cleanQuote', () => {
  it('drops the quotation marks wrapping the whole thing', () => {
    expect(cleanQuote('"Une phrase."')).toBe('Une phrase.');
  });

  it('leaves a quotation mark that belongs to the sentence', () => {
    expect(cleanQuote('Il a dit "non" hier.')).toBe('Il a dit "non" hier.');
  });

  it('unescapes the quotes and apostrophes the source escaped', () => {
    expect(cleanQuote('"\\"À cause de vous\\" dit la chaîne d\\\'extrême droite"')).toBe(
      '"À cause de vous" dit la chaîne d\'extrême droite',
    );
  });

  it('turns the literal newlines the source wrote into spaces', () => {
    expect(cleanQuote('Première ligne.\\n\\nSeconde ligne.')).toBe(
      'Première ligne. Seconde ligne.',
    );
  });

  it('turns a real newline into a space too', () => {
    expect(cleanQuote('Première ligne.\n\nSeconde ligne.')).toBe('Première ligne. Seconde ligne.');
  });

  it('removes the link the post trailed, which is not part of the sentence', () => {
    expect(
      cleanQuote(
        'La place Vauban clairsemée. Suivre le direct : https://www.liberation.fr/politique/en-direct-x_ZWR3#Echobox=1743935365',
      ),
    ).toBe('La place Vauban clairsemée. Suivre le direct :');
  });

  it('removes a bare www link as well', () => {
    expect(cleanQuote('Voir www.liberation.fr/politique/en-direct-x pour la suite')).toBe(
      'Voir pour la suite',
    );
  });

  it('keeps an emoji, which is something the outlet chose to write', () => {
    expect(cleanQuote('"🔴 La place Vauban clairsemée"')).toBe('🔴 La place Vauban clairsemée');
  });

  it('collapses the whitespace left behind', () => {
    expect(cleanQuote('Trop    d’espaces \t ici')).toBe('Trop d’espaces ici');
  });

  it('replaces a non-breaking space with an ordinary one', () => {
    expect(cleanQuote('Valérie Pécresse désavouée\u00a0: la Région')).toBe(
      'Valérie Pécresse désavouée : la Région',
    );
  });

  it('cuts a long quote on a word, not mid-word', () => {
    const long = `${'mot '.repeat(120)}fin`;
    const cut = cleanQuote(long);
    expect(cut.length).toBeLessThanOrEqual(QUOTE_LIMIT + 1);
    expect(cut.endsWith('…')).toBe(true);
    expect(cut).not.toMatch(/mo…$/);
  });

  it('leaves a quote that already fits alone, with no ellipsis', () => {
    expect(cleanQuote('Court.')).toBe('Court.');
  });

  it('drops the arrow left pointing at a link that is gone', () => {
    expect(cleanQuote('Les dictateurs façonnent les esprits. ➡ https://x.fr/a')).toBe(
      'Les dictateurs façonnent les esprits.',
    );
  });

  it('drops a trailing pointing hand too', () => {
    expect(cleanQuote('À lire 👉 www.liberation.fr/a')).toBe('À lire');
  });

  it('keeps an arrow that sits inside the sentence', () => {
    expect(cleanQuote('Paris ➡ Marseille en train')).toBe('Paris ➡ Marseille en train');
  });

  it('is empty when nothing readable survives', () => {
    expect(cleanQuote('"https://example.com/x"')).toBe('');
    expect(cleanQuote('   ')).toBe('');
  });
});

describe('plainText', () => {
  it('undoes the same escaping as a quote', () => {
    expect(plainText('"Première ligne.\\nSeconde ligne."')).toBe(
      'Première ligne. Seconde ligne.',
    );
  });

  it('strips the link a post points at itself with', () => {
    expect(plainText('Un titre https://example.org/article')).toBe('Un titre');
  });

  it('keeps a long text whole, where a quote would be cut to fit a card', () => {
    const long = `${'Mot '.repeat(120)}fin.`;
    expect(plainText(long).endsWith('fin.')).toBe(true);
    expect(plainText(long).length).toBeGreaterThan(QUOTE_LIMIT);
    expect(cleanQuote(long).length).toBeLessThanOrEqual(QUOTE_LIMIT + 1);
  });

  it('gives nothing back for a post that was only a link', () => {
    expect(plainText('https://example.org/article')).toBe('');
  });
});

describe('plainText, on the escaping the source adds beyond line breaks', () => {
  it('decodes a hex-escaped character', () => {
    expect(plainText('Mort de Nahel M.\\xa0: le policier')).toBe('Mort de Nahel M. : le policier');
  });

  it('decodes a unicode-escaped character', () => {
    expect(plainText('une d\\u00e9cision')).toBe('une décision');
  });

  it('drops the stray backslash the source puts before the next character', () => {
    expect(plainText('le policier «\\xa0\\a bien eu l\\u2019intention')).toBe(
      'le policier « a bien eu l’intention',
    );
  });

  it('undoes a line break the source escaped twice', () => {
    // 84 of the 13 153 collected posts arrive this way: `\\n` at a sentence
    // boundary, never a path.
    expect(plainText('Première phrase. ' + '\\\\n' + ' Seconde phrase.')).toBe(
      'Première phrase. Seconde phrase.',
    );
  });

  it('keeps one backslash where the source escaped a backslash', () => {
    expect(plainText('un chemin C:\\\\Windows')).toBe('un chemin C:\\Windows');
  });

  it('leaves a decoded character alone instead of reading it as an escape again', () => {
    // \\x5c is a backslash: decoding it must not turn the "n" after it into a
    // line break.
    expect(plainText('un\\x5cn deux')).toBe('un\\n deux');
  });
});
