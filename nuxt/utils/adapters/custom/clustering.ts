import { distinctiveTerms, kmeans, vocabularyOf } from '../../clustering';
import type { Clusterer, TermScorer } from '../../ports/clustering';

export const customClusterer: Clusterer = {
  cluster: (points, options) => kmeans(points, options),
};

export const customTermScorer: TermScorer = {
  score: (docs, assignment, clusters, options) =>
    distinctiveTerms(docs, assignment, clusters, options),
  vocabulary: (docs) => vocabularyOf(docs),
};
