import natural from 'natural';
import { ENCLITIC, STOP, type TermScorer } from '../../ports/clustering';

const { AggressiveTokenizerFr, TfIdf } = natural;
const tokenizer = new AggressiveTokenizerFr();
const NATURAL_STOP = new Set([...natural.stopwords, ...STOP]);

const termsOf = (text: string): string[] =>
  tokenizer
    .tokenize(text.toLowerCase())
    .map((term) => term.replace(/['’-]+$/u, ''))
    .filter(
      (term) =>
        term.length > 2 &&
        /\p{L}/u.test(term) &&
        !NATURAL_STOP.has(term) &&
        !ENCLITIC.test(term),
    );

export const naturalTermScorer: TermScorer = {
  score: (docs, assignment, clusters, { take = 6 } = {}) => {
    const documents = Array.from({ length: clusters }, (): string[] => []);
    docs.forEach((doc, index) => {
      const cluster = assignment[index];
      if (cluster === undefined || cluster < 0 || cluster >= clusters) return;
      documents[cluster]?.push(...termsOf(doc));
    });

    const tfidf = new TfIdf();
    documents.forEach((document) => tfidf.addDocument(document));
    return documents.map((_, cluster) =>
      tfidf
        .listTerms(cluster)
        .slice(0, take)
        .map((row) => row.term),
    );
  },
  vocabulary: (docs) => {
    const counts = new Map<string, number>();
    for (const doc of docs) {
      for (const term of termsOf(doc)) counts.set(term, (counts.get(term) ?? 0) + 1);
    }
    return counts;
  },
};
