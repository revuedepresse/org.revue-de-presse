import nlp from 'compromise';
import {
  indexEntities,
  MARKERS,
  NEVER,
  type EntityRecognizer,
  type RecognizeEntities,
} from '../../ports/entities';

const IGNORED = new Set([...MARKERS, ...NEVER]);

const tidy = (raw: string): string =>
  raw
    .replace(/\s+/gu, ' ')
    .replace(/^[\s"'«»“”‘’(),;:.!?…-]+|[\s"'«»“”‘’(),;:.!?…-]+$/gu, '')
    .trim();

const escape = (name: string): string => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const KNOWN_PATTERNS = new WeakMap<ReadonlySet<string>, RegExp>();

const knownPattern = (known: ReadonlySet<string>): RegExp => {
  const existing = KNOWN_PATTERNS.get(known);
  if (existing !== undefined) return existing;

  const names = [...known]
    .filter((name) => name.length > 0)
    .sort((a, b) => b.length - a.length)
    .map(escape);
  const pattern = names.length === 0
    ? /(?!)/gu
    : new RegExp(`(?<![\\p{L}\\p{N}_])(?:${names.join('|')})(?![\\p{L}\\p{N}_])`, 'gu');
  KNOWN_PATTERNS.set(known, pattern);
  return pattern;
};

export const recognizeCompromise: RecognizeEntities = (text, known) => {
  const document = nlp(text);
  const candidates = [
    ...document.match('#ProperNoun+').out('offset'),
    ...document.match('#Acronym+').out('offset'),
    ...document.people().out('offset'),
    ...document.places().out('offset'),
    ...document.organizations().out('offset'),
  ]
    .map((row) => ({ name: tidy(row.text), start: row.offset.start }))
    .sort((a, b) => a.start - b.start || b.name.length - a.name.length);

  if (known !== undefined) {
    const pattern = knownPattern(known);
    pattern.lastIndex = 0;
    for (const match of text.matchAll(pattern)) {
      candidates.push({ name: match[0], start: match.index ?? 0 });
    }
  }

  const found: string[] = [];
  const seen = new Set<string>();
  for (const candidate of candidates.sort((a, b) => a.start - b.start || b.name.length - a.name.length)) {
    const name = candidate.name;
    if (name.length < 2 || !/^\p{Lu}/u.test(name) || !/\p{L}/u.test(name)) continue;
    const words = name.split(' ');
    if (words.every((word) => IGNORED.has(word.toLowerCase()))) continue;
    if (seen.has(name)) continue;
    seen.add(name);
    found.push(name);
  }
  return found;
};

export const compromiseEntityRecognizer: EntityRecognizer = {
  recognize: recognizeCompromise,
  index: (texts, options) => indexEntities(texts, recognizeCompromise, options),
};
