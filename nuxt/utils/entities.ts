// Named entities, found without a model.
//
// A name is a name: unlike a topic keyword it does not change meaning with
// context, which is what makes this precise where the keyword classifier is
// not. The cost is that entities answer "who and what", not "about what".

const UPPER = 'A-ZÀ-ÖØ-Þ';
const LOWER = 'a-zà-öø-ÿ';

// Lowercase words that join the parts of a name: "Cour des comptes". A
// capitalised joiner such as the "Le" of "Marine Le Pen" needs no entry here,
// being a capitalised word like any other.
const PARTICLES = ['de', 'des', 'du', "d['’]", 'la', 'le', 'les', 'van', 'von'];

// Capitalised but never an entity on their own.
const NEVER = new Set([
  'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche',
  'janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août',
  'septembre', 'octobre', 'novembre', 'décembre',
  'nord', 'sud', 'est', 'ouest',
  'le', 'la', 'les', 'un', 'une', 'des', 'ce', 'cette', 'ces', 'il', 'elle',
  'ils', 'elles', 'on', 'nous', 'vous', 'je', 'tu', 'mais', 'donc', 'or',
  'car', 'et', 'ou', 'si', 'alors', 'ainsi', 'depuis', 'après', 'avant',
  'pour', 'par', 'avec', 'sans', 'dans', 'sur', 'sous', 'entre', 'vers',
  'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'deux',
  'plus', 'moins', 'très', 'tout', 'tous', 'toute', 'toutes', 'quand',
  'comment', 'pourquoi', 'selon', 'chez', 'face', 'quel', 'quelle', 'leur',
  'son', 'sa', 'ses', 'notre', 'votre', 'cet', 'au', 'aux', 'du', 'de',
  'encore', 'aussi', 'déjà', 'enfin', 'voici', 'voilà', 'non', 'oui',
  'en', 'y', 'ne', 'que', 'qui', 'dont', 'où', 'c’est', "c'est", 'n’est',
  "n'est", 'il y a', 'cela', 'ça', 'ceci', 'celui', 'celle', 'ceux',
  'pendant', 'contre', 'malgré', 'grâce', 'jusqu’à', "jusqu'à", 'dès',
]);

// Newswire furniture an outlet prefixes its post with. Capitalised, repeated
// across thousands of posts, and about nothing.
const MARKERS = new Set([
  'alerte', 'info', 'urgent', 'live', 'direct', 'exclusif', 'edito', 'édito',
  'tribune', 'reportage', 'enquete', 'enquête', 'video', 'vidéo', 'photo',
  'podcast', 'episode', 'épisode', 'newsletter', 'analyse', 'decryptage',
  'décryptage', 'entretien', 'interview', 'chronique', 'billet', 'point',
  'flash', 'breaking', 'thread', 'nouveau', 'nouvelle', 'suivre', 'lire',
  'revue', 'dossier', 'opinion', 'editorial', 'éditorial', 'extrait',
]);

// What may be trimmed off the front of a candidate: markers and prepositions,
// never determiners. "Les Jours" keeps its article, because the name the
// outlet publishes under is what the outlet filter matches on; folding "La
// France" into "France" is canonicalisation's job, where the bare form has to
// be in evidence first.
const TRIMMABLE = new Set([
  ...[
    'en', 'dans', 'sur', 'sous', 'pour', 'par', 'avec', 'sans', 'chez',
    'vers', 'depuis', 'selon', 'contre', 'entre', 'malgré', 'pendant',
    'après', 'avant', 'jusqu’à', "jusqu'à", 'dès', 'à',
  ],
]);

// One capitalised word, however it continues: Macron, CNews, RN, Saint-Denis.
const WORD_SRC = `[${UPPER}][${LOWER}${UPPER}'’-]*`;
const WORD = new RegExp(WORD_SRC, 'gu');

// A run of capitalised words, lowercase particles allowed between them, with
// at most one lowercase tail after de/des/du so "Cour des comptes" stays whole.
const CANDIDATE = new RegExp(
  `${WORD_SRC}` +
    `(?:[ \u00a0](?:(?:${PARTICLES.join('|')})[ \u00a0])?${WORD_SRC})*` +
    `(?:[ \u00a0](?:de|des|du|d['’])[ \u00a0][${LOWER}]+)?`,
  'gu',
);

const SENTENCE_START = /(?:^|[.!?…]["»'’\s]*)\s*$/u;

const tidy = (raw: string): string => raw.replace(/\s+/g, ' ').replace(/[,;:.]+$/, '').trim();

// Every entity a text names, each once, in the order they appear.
//
// `known` carries names already seen mid-sentence elsewhere in the corpus. A
// headline opening "Gaza : ..." is a place, not a sentence opening, but only
// the corpus can say so — one document cannot.
export const entitiesOf = (text: string, known?: ReadonlySet<string>): string[] => {
  const found: string[] = [];
  const seen = new Set<string>();

  for (const match of text.matchAll(CANDIDATE)) {
    const name = tidy(match[0]);
    if (name.length < 2) continue;

    const words = name.match(WORD) ?? [];
    if (words.length === 0) continue;

    // Drop the leading run of markers and function words — "ALERTE INFO Gaza"
    // is Gaza behind two markers, "En Bretagne" is Bretagne behind one. Only
    // the leading run: "France Info" is a broadcaster, not France behind a
    // marker, and the lowercase tail of "Cour des comptes" must survive.
    let drop = 0;
    while (
      drop < words.length &&
      (MARKERS.has((words[drop] ?? '').toLowerCase()) ||
        TRIMMABLE.has((words[drop] ?? '').toLowerCase()))
    ) {
      drop += 1;
    }
    if (drop === words.length) continue;

    const head = words[drop] as string;
    const trimmed = drop === 0 ? name : name.slice(name.indexOf(head, 0)).trim();
    const kept = words.slice(drop);

    // A single capitalised word that opens a sentence may just be a sentence
    // opening. Only a multi-word name, one found mid-sentence, or one that
    // had a marker in front of it, is kept.
    const opensSentence =
      drop === 0 && SENTENCE_START.test(text.slice(0, match.index ?? 0));
    if (kept.length === 1 && opensSentence && !known?.has(trimmed)) {
      const elsewhere = new RegExp(`[^.!?…]\\s${trimmed}\\b`, 'u').test(text);
      if (!elsewhere) continue;
    }

    if (kept.every((word) => NEVER.has(word.toLowerCase()))) continue;
    if (seen.has(trimmed)) continue;

    seen.add(trimmed);
    found.push(trimmed);
  }

  return found;
};

export type EntityRow = {
  name: string;
  // How many articles name it, which is what weight means here — not mentions.
  articles: number;
  // The indexes of those articles, so a graph can be built without re-reading.
  seen: number[];
};

// Every entity carried by at least `floor` articles, widest first. Below the
// floor an entity is one outlet's one story, not a thread through the period.
export const entityIndex = (
  texts: string[],
  { floor = 5, known }: { floor?: number; known?: ReadonlySet<string> } = {},
): EntityRow[] => {
  // First pass: the names each text can vouch for on its own. Second pass
  // re-reads with those in hand, so a name that opens one headline is taken
  // when another text wrote it mid-sentence. `known` adds the names a wider
  // corpus vouched for, for a caller reading one slice of it at a time.
  const vouched = new Set<string>(known ?? []);
  for (const text of texts) for (const name of entitiesOf(text)) vouched.add(name);

  const seen = new Map<string, number[]>();

  texts.forEach((text, index) => {
    for (const name of entitiesOf(text, vouched)) {
      const rows = seen.get(name) ?? [];
      rows.push(index);
      seen.set(name, rows);
    }
  });

  return [...seen.entries()]
    .filter(([, rows]) => rows.length >= floor)
    .map(([name, rows]) => ({ name, articles: rows.length, seen: rows }))
    .sort((a, b) => b.articles - a.articles || a.name.localeCompare(b.name));
};
