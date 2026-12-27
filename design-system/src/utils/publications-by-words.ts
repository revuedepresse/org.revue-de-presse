import type { BlueskyPost } from '../components/BlueskyPostCard.vue';

// A subject's name is the most distinctive term of a group of articles, not a
// search term: an article joins the group by what it is about, and may never
// say the word. The ones that do say it are the ones a reader expects to find
// when they press it, so they are read first.

const plain = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

// The separators a keyword's words are written with, wherever a label is
// read: the drawing split on commas and the table on commas, slashes and
// middle dots, which made the same keyword two different sets of words.
const SEPARATORS = /[,/·]+/;

export const wordsOfLabel = (label: string): string[] =>
  label
    .split(SEPARATORS)
    .map((word) => word.trim())
    .filter(Boolean);

export const saysWord = (body: string, word: string): boolean => {
  const needle = plain(word).trim();
  if (needle === '') return false;
  const hay = plain(body);
  let from = 0;
  for (;;) {
    const at = hay.indexOf(needle, from);
    if (at === -1) return false;
    const before = hay[at - 1] ?? ' ';
    const rest = hay.slice(at + needle.length);
    // A word inside another word is not the word — "louptitude" is not "loup"
    // — but its plural is: "des loups" names the wolf.
    const ends = /^[sx]?(?![\p{L}\p{N}])/u.test(rest);
    if (!/[\p{L}\p{N}]/u.test(before) && ends) return true;
    from = at + 1;
  }
};

export const partitionByWords = (
  cards: BlueskyPost[],
  words: string[],
): { named: BlueskyPost[]; others: BlueskyPost[] } => {
  const named: BlueskyPost[] = [];
  const others: BlueskyPost[] = [];
  for (const card of cards) {
    if (words.some((word) => saysWord(card.body, word))) named.push(card);
    else others.push(card);
  }
  return { named, others };
};
