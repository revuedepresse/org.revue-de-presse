// One word for a subject, and only a word that says something.
//
// The clustering names a region by its most distinctive terms, which reads
// as a bag: "transports, train, com, trains, bonpote" — an address fragment,
// the plural of a word already there, and the handle of the outlet that
// wrote most of it. A map is read at a glance, so a region gets one word,
// kept only if it could be the title of the subject.

// Words that appear in any news and name no subject of their own. The
// clustering's own stopword list keeps grammar out; this keeps out prose
// that is about nothing in particular.
const NOTHING_IN_PARTICULAR = new Set(
  (
    'article articles lire lecture jour jours journée semaine mois soir matin ' +
    'nuit selon personnes personne nombre propos produits conditions pouvoir ' +
    'politique président présidente ministre pays ville monde homme hommes ' +
    'gens chose choses fois temps vie part cas point points question questions ' +
    'exemple suite cours place raison moment état états groupe membres série ' +
    'épisode live direct récap unes avez échappé auxquelles soutenir abonnez ' +
    'abonnement newsletter compte social réseaux podcast édition numéro ' +
    'retrouvez découvrez voici nouveau nouvel nouvelle nouvelles ancien grand ' +
    'grande petit petite premier première dernier dernière prochain prochaine ' +
    'million millions milliard milliards euros euro dollars rencontre ' +
    'france français française françaises vidéo photo photos image contre ' +
    'images reportage enquête entretien interview analyse chronique tribune ' +
    'débat affaire dossier histoire rapport étude information informations ' +
    'elle elles lui eux autres mêmes aujourd’hui hier demain avait annoncé ' +
    'libre poste matinale antenne antennes'
  ).split(' '),
);

// A word too widely shared to tell one subject from another: it would name
// several regions at once, which is the thing a label must not do.
const TOO_BROAD = new Set(
  (
    'loi lois mort morts morte mortes tué tués tuée tuées droit droits ' +
    'public publique publics société national nationale internationale ' +
    'europe européen européenne américain américaine mondial proposition ' +
    'conseil cour juge juges militant militants militante militantes ' +
    'adopté adoptée adoptés condamné condamnée condamnés décédé décédée ' +
    'annoncé annoncée accusé accusée élu élue signé signée âge'
  ).split(' '),
);

// Address fragments the tokeniser keeps: handles are domain-shaped.
const ADDRESS = new Set('com fr net org www http https bsky app info'.split(' '));

// Bylines and signatures this corpus carries into its own vocabulary: a
// cartoonist signs every drawing, a host opens every live. They name who
// made the post, which is what a label must not say. Corpus-specific, and
// deliberately short: a name earns a place here only by naming a region.
const SIGNATURES = new Set(
  ('soulcié soulcie rodho couty chappatte besse marionlpz aupostienne ' +
    'auposte deranque brahim bagayoko arte cnews bfmtv mediapart').split(' '),
);

// A first name names a person, and the surname beside it already does that
// better: "françois" is the pope, Bolloré and Bayrou at once. Corpus-specific,
// like the signatures above.
const FIRST_NAMES = new Set(
  ('françois vincent olivier jordan nicolas emmanuel marine quentin julien ' +
    'sébastien viktor marion saïda saida nejma brigitte donald bally ' +
    'jean pierre marie sophie thomas laurent philippe').split(' '),
);

// Three-letter words that are subjects in their own right; every other word
// that short is a fragment of a name or an address.
const SHORT_SUBJECTS = new Set('eau air gaz art ong onu otan rsa smic'.split(' '));

// The few words this corpus uses for one subject under two names. A region
// that falls back on "mort" is reporting the same deaths as the one that
// leads with "décès", and two labels for it would read as two subjects.
const SYNONYMS = new Map([
  ['mort', 'décès'],
  ['morts', 'décès'],
  ['décédé', 'décès'],
]);

const key = (word: string): string => stemOf(SYNONYMS.get(word) ?? word);

const ELISION = /^(?:[ldjnscmt]|qu|jusqu|lorsqu|puisqu)['’]/i;

// How far down a region's terms a label may be taken from.
const HORIZON = 8;

// Endings that make an adjective of a thing: between "climatique" and
// "climat", the thing is the subject and the adjective only describes it.
const ADJECTIVE = /(?:ique|iques|elle|elles|iel|ielle|ale|ales|aux|aire|aires|if|ive|ives|eux|euse|euses|ien|ienne|iennes|ais|aise|aises|ole|oles|able|ables|ier|ière)$/;


// "l’agriculture" is agriculture; "aujourd’hui" is one word, not "hui".
export const bareWord = (term: string): string => {
  const bare = term.replace(ELISION, '');
  if (bare.length < 3) return term;
  if (!/^[\p{L}-]+$/u.test(bare)) return term;
  if (term.toLowerCase().startsWith('aujourd')) return term;
  return bare;
};

// Plurals and feminines folded onto one key, so a word and its own plural
// are one candidate rather than two.
export const stemOf = (word: string): string =>
  word
    .replace(/(?:aux|eaux)$/, 'al')
    .replace(/eux$/, 'eu')
    .replace(/(?:ères|ère)$/, 'er')
    .replace(/(?:ennes|enne)$/, 'en')
    .replace(/(?:ières|ière)$/, 'ier')
    .replace(/[sx]$/, '');

export type VettingOptions = {
  // How far down a list of terms a name may be taken from.
  horizon?: number;
  // Publisher handles, so a label never names who published rather than
  // what was published about.
  handles?: string[];
  // How often the corpus writes each word, which is how a plural is told
  // from a name that merely ends in s: the corpus writes "train" beside
  // "trains" and never writes "pari" beside "paris".
  vocabulary?: Map<string, number>;
};

const handleWords = (handles: string[]): Set<string> => {
  const words = new Set<string>();
  for (const handle of handles) {
    for (const part of handle.toLowerCase().split('.')) {
      if (part.length > 2) words.add(part);
    }
  }
  return words;
};

// A plural shown as its singular, but only where the corpus writes that
// singular often enough for it to be a word: "incendies" is an incendie,
// "paris" is not a pari.
const singular = (word: string, vocabulary: Map<string, number>): string => {
  if (word.length < 5 || !word.endsWith('s')) return word;
  if (word.endsWith('ss') || word.endsWith('ès')) return word;
  const bare = word.slice(0, -1);
  const written = vocabulary.get(bare) ?? 0;
  return written > 0 && written * 2 >= (vocabulary.get(word) ?? 0) ? bare : word;
};

const admissible = (word: string, forbidden: Set<string>): boolean => {
  if (word.length < 4 && !SHORT_SUBJECTS.has(word)) return false;
  if (!/^[\p{L}][\p{L}-]*$/u.test(word)) return false;
  if (ADDRESS.has(word) || NOTHING_IN_PARTICULAR.has(word)) return false;
  if (TOO_BROAD.has(word) || SIGNATURES.has(word) || FIRST_NAMES.has(word)) return false;
  if (forbidden.has(word)) return false;
  return true;
};

// A word broad enough to name several regions is kept apart: it is a last
// resort for a region that would otherwise have no name at all, which is
// worse — a subject of the year lost for want of a word.
export const fallbackTerms = (
  terms: string[][],
  { handles = [], vocabulary = new Map() }: VettingOptions = {},
): string[][] => {
  const forbidden = handleWords(handles);
  return terms.map((list) =>
    list
      .slice(0, HORIZON)
      .map((term) => bareWord(term).toLowerCase())
      .filter(
        (word) =>
          TOO_BROAD.has(word) &&
          word.length >= 4 &&
          !forbidden.has(word) &&
          !SIGNATURES.has(word) &&
          !FIRST_NAMES.has(word),
      )
      .map((word) => singular(word, vocabulary)),
  );
};

// Each region's terms, cleaned and ranked: elisions dropped, plurals folded
// onto the singular, adjectives behind the things they describe, and
// everything that names no subject gone.
export const vettedTerms = (
  terms: string[][],
  { handles = [], vocabulary = new Map(), horizon = HORIZON }: VettingOptions = {},
): string[][] => {
  const forbidden = handleWords(handles);

  return terms.map((list) => {
    const byStem = new Map<string, { word: string; score: number; describes: boolean }>();
    list.forEach((term, rank) => {
      const word = bareWord(term).toLowerCase();
      if (!admissible(word, forbidden)) return;
      const shown = singular(word, vocabulary);
      const stem = stemOf(word);
      // Past the horizon a term is no longer what the region is about: a
      // region whose leading terms are all housekeeping has no subject.
      if (rank >= horizon) return;
      const weight = list.length - rank;
      const describes = ADJECTIVE.test(word);
      const held = byStem.get(stem);
      if (held) {
        // A word and its plural are one candidate, not two votes.
        if (weight > held.score) {
          held.score = weight;
          held.word = shown;
          held.describes = describes;
        }
        return;
      }
      byStem.set(stem, { word: shown, score: weight, describes });
    });

    // A thing before any adjective made from one: between "climatique" and
    // "climat", the subject is the climate and the adjective describes it.
    return [...byStem.values()]
      .sort((a, b) => Number(a.describes) - Number(b.describes) || b.score - a.score)
      .map((entry) => entry.word);
  });
};

// How many of their leading words two regions share: two regions reading
// the same subject agree on more than the one word that names it.
const AGREEMENT = 6;
const SAME_SUBJECT = 2;

const shared = (a: string[], b: string[]): number => {
  const head = new Set(a.slice(0, AGREEMENT).map(stemOf));
  return b.slice(0, AGREEMENT).filter((word) => head.has(stemOf(word))).length;
};

export type Naming = {
  labels: string[];
  // Where each region went: an index into labels, or undefined when the
  // region holds no subject to name.
  group: (number | undefined)[];
};

// One word per region, each word used once.
//
// Two regions that lead with the same word and agree on another are one
// subject the clustering split, and they are folded together. Two that
// merely share a word are two subjects, and the one that reads it as most
// its own keeps it while the other takes its next word.
export const labelRegions = (
  vetted: string[][],
  weight: number[] = [],
  fallback: string[][] = [],
): Naming => {
  // The region that carried more of the year keeps a word two regions want:
  // "média" belongs to four hundred articles about the press, not to the
  // two hundred asking a reader to support one.
  const order = vetted
    .map((words, id) => ({ id, words }))
    .sort(
      (a, b) =>
        (b.words.length > 0 ? 1 : 0) - (a.words.length > 0 ? 1 : 0) ||
        (weight[b.id] ?? 0) - (weight[a.id] ?? 0),
    );

  const labels: string[] = [];
  // Owned by stem, not by spelling: "femme" and "femmes" would name two
  // regions a reader could not tell apart.
  const owner = new Map<string, number>();
  const members: number[][] = [];
  const group: (number | undefined)[] = vetted.map(() => undefined);

  for (const { id, words } of order) {
    let placed = false;
    for (const word of words) {
      const held = owner.get(key(word));
      if (held === undefined) {
        owner.set(key(word), labels.length);
        group[id] = labels.length;
        members[labels.length] = [id];
        labels.push(word);
        placed = true;
        break;
      }
      // Against every region already under that word, not only the first:
      // a subject split three ways agrees with one of its own halves.
      const agrees = (members[held] ?? []).some(
        (other) => shared(vetted[other] ?? [], words) >= SAME_SUBJECT,
      );
      if (agrees) {
        (members[held] ??= []).push(id);
        group[id] = held;
        placed = true;
        break;
      }
    }
    if (placed) continue;
    // Nothing of its own left: a broad word rather than no subject.
    for (const word of fallback[id] ?? []) {
      const under = owner.get(key(word));
      if (under !== undefined) {
        // The same subject under another name: it joins that region rather
        // than standing beside it as a near-copy.
        (members[under] ??= []).push(id);
        group[id] = under;
        break;
      }
      owner.set(key(word), labels.length);
      group[id] = labels.length;
      members[labels.length] = [id];
      labels.push(word);
      break;
    }
  }

  return { labels, group };
};

export const regroupByLabel = (
  assignment: number[],
  group: (number | undefined)[],
): { assignment: number[] } => ({
  assignment: assignment.map((id) => (id < 0 ? -1 : (group[id] ?? -1))),
});

// Enough occurrences for a capital to be a habit rather than an accident,
// and the share of them that has to carry it.
const NAME_EVIDENCE = 3;
const NAME_SHARE = 0.6;

const WORD = /[\p{L}][\p{L}'’-]*/gu;

// A capital says nothing where a sentence begins: only the ones a writer
// chose mid-sentence tell a name from a common noun.
const opensASentence = (text: string, at: number): boolean => {
  const before = text.slice(0, at).replace(/[\s"'“”«»(\[]+$/u, '');
  return before === '' || /[.!?:;…\n•–—-]$/u.test(before);
};

// The names the corpus itself writes with a capital: no list of places and
// people to keep, and a word the corpus treats as common stays common.
export const namesOf = (docs: string[]): Set<string> => {
  const census = new Map<string, { free: number; capital: number }>();
  for (const doc of docs) {
    for (const match of doc.matchAll(WORD)) {
      const written = match[0];
      if (written.length < 3) continue;
      if (opensASentence(doc, match.index ?? 0)) continue;
      const word = written.toLowerCase();
      const seen = census.get(word) ?? { free: 0, capital: 0 };
      seen.free += 1;
      if (written[0] !== word[0]) seen.capital += 1;
      census.set(word, seen);
    }
  }

  const names = new Set<string>();
  for (const [word, { free, capital }] of census) {
    if (free >= NAME_EVIDENCE && capital >= free * NAME_SHARE) names.add(word);
  }
  return names;
};

const capital = (word: string): string => word.charAt(0).toUpperCase() + word.slice(1);

// A name written in parts takes a capital on each of them: the corpus writes
// États-Unis, not États-unis.
export const titled = (word: string, names: Set<string>): string =>
  names.has(word) ? word.split('-').map(capital).join('-') : word;
