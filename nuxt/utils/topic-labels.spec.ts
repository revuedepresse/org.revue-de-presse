import { describe, expect, it } from 'vitest';
import { bareWord, labelRegions, namesOf, regroupByLabel, titled, vettedTerms } from './topic-labels';

const handles = ['bonpote.com', 'streetpress.com', 'arte.tv'];
const vocabulary = new Map([
  ['train', 400],
  ['trains', 300],
  ['incendie', 200],
  ['incendies', 180],
  ['paris', 900],
  ['pari', 3],
  ['frais', 120],
  ['climat', 300],
  ['climatique', 420],
]);
const vetting = { handles, vocabulary };

describe('bareWord', () => {
  it('drops the elision a French article leaves on a word', () => {
    expect(bareWord('l’agriculture')).toBe('agriculture');
    expect(bareWord("l'article")).toBe('article');
    expect(bareWord('d’euros')).toBe('euros');
  });

  it('leaves a word that only looks elided alone', () => {
    expect(bareWord('aujourd’hui')).toBe('aujourd’hui');
    expect(bareWord('gaza')).toBe('gaza');
  });
});

describe('vettedTerms', () => {
  const first = (list: string[]): string | undefined => vettedTerms([list], vetting)[0]?.[0];

  it('refuses a word that names no subject', () => {
    expect(first(['lire', 'article', 'canicule'])).toBe('canicule');
  });

  it('refuses the handle of an outlet, which names who spoke, not what about', () => {
    expect(first(['bonpote', 'climat'])).toBe('climat');
  });

  it('refuses a word too common to tell two subjects apart', () => {
    expect(first(['loi', 'duplomb', 'pesticides'])).toBe('duplomb');
  });

  it('refuses a fragment of an address', () => {
    expect(first(['com', 'trains'])).toBe('train');
  });

  it('prefers the thing to the adjective made from it', () => {
    expect(first(['climatique', 'climat'])).toBe('climat');
  });

  it('shows a plural as the singular the corpus also writes', () => {
    expect(first(['incendies', 'pompiers'])).toBe('incendie');
  });

  it('leaves a name that merely ends in s alone, since the corpus never writes it cut', () => {
    expect(first(['paris', 'métro'])).toBe('paris');
    expect(vettedTerms([['budget', 'frais']], vetting)[0]).toEqual(['budget', 'frais']);
  });

  it('keeps a short word that is a subject of its own', () => {
    expect(first(['eau', 'lire', 'article'])).toBe('eau');
  });

  it('leaves a region nothing when no word of it survives', () => {
    expect(vettedTerms([['lire', 'article', 'selon', 'com']], vetting)[0]).toEqual([]);
  });
});

describe('labelRegions', () => {
  it('names each region with its best word', () => {
    expect(labelRegions([['gaza', 'israël'], ['canicule', 'chaleur']]).labels).toEqual([
      'gaza',
      'canicule',
    ]);
  });

  it('folds two regions that are plainly one subject', () => {
    const named = labelRegions([
      ['gaza', 'israël', 'palestinien'],
      ['gaza', 'israël', 'cisjordanie'],
    ]);
    expect(named.labels).toEqual(['gaza']);
    expect(named.group).toEqual([0, 0]);
  });

  it('keeps apart two regions that share only one word', () => {
    const named = labelRegions([
      ['femme', 'mère', 'portrait'],
      ['femme', 'viol', 'victime'],
    ]);
    expect(named.labels).toEqual(['femme', 'viol']);
    expect(named.group).toEqual([0, 1]);
  });

  it('drops a region no word could name', () => {
    const named = labelRegions([['gaza'], []]);
    expect(named.labels).toEqual(['gaza']);
    expect(named.group).toEqual([0, undefined]);
  });

  it('gives the word to the region that reads it as most its own', () => {
    // 'viol' is this region's own word and the other's fourth: the second
    // takes it, the first keeps what it leads with.
    const named = labelRegions([
      ['justice', 'plainte', 'avocat', 'viol'],
      ['viol', 'victime', 'plainte'],
    ]);
    expect(named.labels).toEqual(['justice', 'viol']);
  });
});

describe('regroupByLabel', () => {
  it('folds the articles of the regions that became one', () => {
    expect(regroupByLabel([0, 1, 2, 1], [0, 0, 1]).assignment).toEqual([0, 0, 1, 0]);
  });

  it('drops an article whose region no word could name', () => {
    expect(regroupByLabel([0, 1, 2], [0, undefined, 1]).assignment).toEqual([0, -1, 1]);
  });

  it('leaves an article the clustering already placed nowhere where it was', () => {
    expect(regroupByLabel([-1, 0], [0]).assignment).toEqual([-1, 0]);
  });
});

describe('labelRegions — a region with nothing of its own', () => {
  it('takes a broad word rather than losing the subject', () => {
    const named = labelRegions([['gaza']], [], [['guerre']]);
    expect(named.labels).toEqual(['gaza']);
    expect(labelRegions([[], ['gaza']], [], [['guerre'], []]).labels).toEqual(['gaza', 'guerre']);
  });

  it('joins the region that already carries the same subject under another name', () => {
    const named = labelRegions([['décès', 'victime'], []], [], [[], ['mort']]);
    expect(named.labels).toEqual(['décès']);
    expect(named.group).toEqual([0, 0]);
  });
});

describe('namesOf', () => {
  it('reads a word the corpus capitalises mid-sentence as a name', () => {
    const docs = [
      'les frappes sur Gaza continuent',
      'un convoi est entré dans Gaza ce matin',
      'la famine à Gaza selon l’ONU',
      'Gaza attend toujours une trêve',
    ];
    expect(namesOf(docs).has('gaza')).toBe(true);
  });

  it('leaves a word only capitalised where a sentence starts a common noun', () => {
    const docs = [
      'Police partout, justice nulle part',
      'la police a chargé le cortège',
      'une charge de la police devant la gare. Police et gendarmes mêlés',
      'des violences de la police',
      'la police municipale',
    ];
    expect(namesOf(docs).has('police')).toBe(false);
  });

  it('refuses to name a word on a single shout', () => {
    const docs = ['il faut sauver le CLIMAT', 'le climat se dérègle'];
    expect(namesOf(docs).has('climat')).toBe(false);
  });
});

describe('titled', () => {
  const names = new Set(['gaza', 'bolloré']);

  it('capitalises a name', () => {
    expect(titled('gaza', names)).toBe('Gaza');
    expect(titled('bolloré', names)).toBe('Bolloré');
  });

  it('leaves a common noun as the corpus writes it', () => {
    expect(titled('police', names)).toBe('police');
  });
});

describe('titled — names written in parts', () => {
  it('capitalises every part of a hyphenated name', () => {
    expect(titled('états-unis', new Set(['états-unis']))).toBe('États-Unis');
  });

  it('leaves a hyphenated common noun alone', () => {
    expect(titled('cessez-le-feu', new Set(['gaza']))).toBe('cessez-le-feu');
  });
});
