import { customClusterer, customTermScorer } from '../adapters/custom/clustering';
import { customEntityRecognizer } from '../adapters/custom/entities';
import { customChartGeometry } from '../adapters/custom/geometry';
import type { Clusterer, TermScorer } from '../ports/clustering';
import type { EntityRecognizer } from '../ports/entities';
import type { ChartGeometry } from '../ports/geometry';

export const BUILD_TIME_ENV = {
  clusterer: 'TOPIC_MAP_CLUSTERER',
  termScorer: 'TOPIC_MAP_TERM_SCORER',
  entityRecognizer: 'TOPIC_MAP_ENTITY_RECOGNIZER',
  chartGeometry: 'YEAR_REVIEW_GEOMETRY',
} as const;

export type ClustererKind = 'custom' | 'ml';
export type TermScorerKind = 'custom' | 'natural';
export type EntityRecognizerKind = 'custom' | 'compromise';
export type ChartGeometryKind = 'custom' | 'd3';

export const clustererKind = (value: unknown): ClustererKind =>
  value === 'ml' || value === 'ml-kmeans' ? 'ml' : 'custom';

export const termScorerKind = (value: unknown): TermScorerKind =>
  value === 'natural' ? 'natural' : 'custom';

export const entityRecognizerKind = (value: unknown): EntityRecognizerKind =>
  value === 'compromise' ? 'compromise' : 'custom';

export const chartGeometryKind = (value: unknown): ChartGeometryKind =>
  value === 'd3' ? 'd3' : 'custom';

export const resolveClusterer = async (value: unknown): Promise<Clusterer> => {
  if (clustererKind(value) === 'custom') return customClusterer;
  const { mlClusterer } = await import('../adapters/ml/clustering');
  return mlClusterer;
};

export const resolveTermScorer = async (value: unknown): Promise<TermScorer> => {
  if (termScorerKind(value) === 'custom') return customTermScorer;
  const { naturalTermScorer } = await import('../adapters/natural/clustering');
  return naturalTermScorer;
};

export const resolveEntityRecognizer = async (value: unknown): Promise<EntityRecognizer> => {
  if (entityRecognizerKind(value) === 'custom') return customEntityRecognizer;
  const { compromiseEntityRecognizer } = await import('../adapters/compromise/entities');
  return compromiseEntityRecognizer;
};

export const resolveChartGeometry = async (value: unknown): Promise<ChartGeometry> => {
  if (chartGeometryKind(value) === 'custom') return customChartGeometry;
  const { d3ChartGeometry } = await import('../adapters/d3/geometry');
  return d3ChartGeometry;
};

export const resolveTopicMapAdapters = async (
  env: Record<string, string | undefined> = process.env,
): Promise<{
  clusterer: Clusterer;
  termScorer: TermScorer;
  recognizer: EntityRecognizer;
}> => {
  const [clusterer, termScorer, recognizer] = await Promise.all([
    resolveClusterer(env[BUILD_TIME_ENV.clusterer]),
    resolveTermScorer(env[BUILD_TIME_ENV.termScorer]),
    resolveEntityRecognizer(env[BUILD_TIME_ENV.entityRecognizer]),
  ]);
  return { clusterer, termScorer, recognizer };
};

export const topicMapAdapterKinds = (
  env: Record<string, string | undefined> = process.env,
): { clusterer: ClustererKind; termScorer: TermScorerKind; recognizer: EntityRecognizerKind } => ({
  clusterer: clustererKind(env[BUILD_TIME_ENV.clusterer]),
  termScorer: termScorerKind(env[BUILD_TIME_ENV.termScorer]),
  recognizer: entityRecognizerKind(env[BUILD_TIME_ENV.entityRecognizer]),
});
