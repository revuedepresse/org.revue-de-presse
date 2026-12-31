// The English dictionaries are read by people who do not read French. A key
// left in French there reaches the page as French, which is how an English
// map came to point at the "Mots-clefs" tab and an English review to call
// itself "l’année 2026".

import { describe, expect, it } from 'vitest';
import fr from '../../src/locales/fr-FR.json';
import enUS from '../../src/locales/en-US.json';
import enGB from '../../src/locales/en-GB.json';

const DICTS = { 'en-US': enUS, 'en-GB': enGB } as Record<string, Record<string, string>>;

// Words and marks that only French would put in a sentence. A brand, a
// handle or a proper noun is none of them.
const FRENCH =
  /(^|[\s(«"'’])(le|la|les|un|une|des|du|de|au|aux|et|ou|est|sont|avec|pour|dans|sur|par|sans|ce|cette|ces|son|sa|ses|leur|qui|que|dont|plus|moins|tous|toutes|chaque|année|semaine|mois|jour|jours|mots?-clefs?|médias?|presse|relais|aucun|rien|voir|lire)([\s,.;:!?»"'’]|$)/i;

describe('the English dictionaries', () => {
  for (const [name, dict] of Object.entries(DICTS)) {
    it(`carries every key the French one does, in ${name}`, () => {
      expect(Object.keys(fr).filter((key) => !(key in dict))).toEqual([]);
    });

    it(`says nothing in French in ${name}`, () => {
      // A French name is not a French sentence: the site's own, a street
      // address and an authority's legal name stay as they are in English
      // prose, so they are taken out before the sentence is read.
      const NAMES = [
        /revue[- ]de[- ]presse(\.org)?/gi,
        /\d+ rue [^,]+,/gi,
        /Commission Nationale Informatique et Libertés/gi,
        /Le Monde diplomatique/gi,
      ];
      const withoutTheBrand = (said: string): string =>
        NAMES.reduce((text, name) => text.replace(name, 'a name'), said);

      const guilty = Object.entries(dict)
        .filter(([, said]) => typeof said === 'string' && FRENCH.test(withoutTheBrand(said)))
        .map(([key, said]) => `${key}: ${said}`);

      expect(guilty, 'these read as French in an English edition').toEqual([]);
    });
  }
});
