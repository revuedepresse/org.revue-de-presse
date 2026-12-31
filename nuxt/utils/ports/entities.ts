export type EntityRow = {
  name: string;
  // How many articles name it, which is what weight means here — not mentions.
  articles: number;
  // The indexes of those articles, so a graph can be built without re-reading.
  seen: number[];
};

export type EntityIndexOptions = {
  floor?: number;
  known?: ReadonlySet<string>;
};

export type RecognizeEntities = (text: string, known?: ReadonlySet<string>) => string[];

// Capitalised but never an entity on their own.
export const NEVER = new Set([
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
export const MARKERS = new Set([
  'alerte', 'info', 'urgent', 'live', 'direct', 'exclusif', 'edito', 'édito',
  'tribune', 'reportage', 'enquete', 'enquête', 'video', 'vidéo', 'photo',
  'podcast', 'episode', 'épisode', 'newsletter', 'analyse', 'decryptage',
  'décryptage', 'entretien', 'interview', 'chronique', 'billet', 'point',
  'flash', 'breaking', 'thread', 'nouveau', 'nouvelle', 'suivre', 'lire',
  'revue', 'dossier', 'opinion', 'editorial', 'éditorial', 'extrait',
]);

export interface EntityRecognizer {
  recognize(text: string, known?: ReadonlySet<string>): string[];
  index(texts: string[], options?: EntityIndexOptions): EntityRow[];
}

export const indexEntities = (
  texts: string[],
  recognize: RecognizeEntities,
  { floor = 5, known }: EntityIndexOptions = {},
): EntityRow[] => {
  // First pass: the names each text can vouch for on its own. Second pass
  // re-reads with those in hand, so a name that opens one headline is taken
  // when another text wrote it mid-sentence. `known` adds the names a wider
  // corpus vouched for, for a caller reading one slice of it at a time.
  const vouched = new Set<string>(known ?? []);
  for (const text of texts) for (const name of recognize(text)) vouched.add(name);

  const seen = new Map<string, number[]>();

  texts.forEach((text, index) => {
    for (const name of recognize(text, vouched)) {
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
