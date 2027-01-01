// The keywords both editions follow, as each one's map spells them: French
// first, then English. A keyword absent from here has no counterpart.

import type { Locale } from '@revue-de-presse/addresses';

export const KEYWORD_COUNTERPARTS: readonly (readonly [french: string, english: string])[] = [
  ['Trump', 'Trump'],
  ['Gaza', 'Gaza'],
  ['Iran', 'Iran'],
  ['Russie', 'Russian'],
  ['enfants', 'children'],
  ['climat', 'climate'],
  ['eau', 'water'],
  ['données', 'data'],
  ['intelligence', 'artificial'],
  ['dessin', 'Cartoon'],
  ['tribunal', 'court'],
  ['travail', 'workers'],
  ['manifestants', 'protest'],
  ['élections', 'vote'],
  ['décès', 'died'],
];

/** The same keyword in the edition crossed to, or undefined when it has none. */
export const counterpartKeyword = (word: string, to: Locale): string | undefined => {
  const [from, into] = to === 'en-US' ? ([0, 1] as const) : ([1, 0] as const);

  return KEYWORD_COUNTERPARTS.find((pair) => pair[from] === word)?.[into];
};
