import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { customClusterer, customTermScorer } from '../adapters/custom/clustering';
import { customEntityRecognizer } from '../adapters/custom/entities';
import { customChartGeometry } from '../adapters/custom/geometry';
import { mlClusterer } from '../adapters/ml/clustering';
import { naturalTermScorer } from '../adapters/natural/clustering';
import { compromiseEntityRecognizer } from '../adapters/compromise/entities';
import { d3ChartGeometry } from '../adapters/d3/geometry';
import {
  BUILD_TIME_ENV,
  resolveChartGeometry,
  resolveTopicMapAdapters,
  topicMapAdapterKinds,
} from './build-time';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));

const sourceFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return entry.name.endsWith('.vue') || entry.name.endsWith('.ts') ? [path] : [];
  });

describe('build-time adapter composition', () => {
  it('defaults every port to the custom adapter', async () => {
    const adapters = await resolveTopicMapAdapters({});
    expect(adapters.clusterer).toBe(customClusterer);
    expect(adapters.termScorer).toBe(customTermScorer);
    expect(adapters.recognizer).toBe(customEntityRecognizer);
    expect(await resolveChartGeometry(undefined)).toBe(customChartGeometry);
  });

  it('selects the library adapters from the environment', async () => {
    const env = {
      [BUILD_TIME_ENV.clusterer]: 'ml-kmeans',
      [BUILD_TIME_ENV.termScorer]: 'natural',
      [BUILD_TIME_ENV.entityRecognizer]: 'compromise',
    };
    const adapters = await resolveTopicMapAdapters(env);
    expect(adapters.clusterer).toBe(mlClusterer);
    expect(adapters.termScorer).toBe(naturalTermScorer);
    expect(adapters.recognizer).toBe(compromiseEntityRecognizer);
    expect(topicMapAdapterKinds(env)).toEqual({
      clusterer: 'ml',
      termScorer: 'natural',
      recognizer: 'compromise',
    });
    expect(await resolveChartGeometry('d3')).toBe(d3ChartGeometry);
  });

  it('falls back to custom for an unrecognized selection', async () => {
    const adapters = await resolveTopicMapAdapters({
      [BUILD_TIME_ENV.clusterer]: 'unknown',
      [BUILD_TIME_ENV.termScorer]: 'unknown',
      [BUILD_TIME_ENV.entityRecognizer]: 'unknown',
    });
    expect(adapters.clusterer).toBe(customClusterer);
    expect(adapters.termScorer).toBe(customTermScorer);
    expect(adapters.recognizer).toBe(customEntityRecognizer);
    expect(await resolveChartGeometry('unknown')).toBe(customChartGeometry);
  });

  it('keeps build-time adapters out of runtime views and server code', () => {
    for (const dir of ['components', 'pages', 'layouts', 'server']) {
      for (const file of sourceFiles(join(ROOT, dir))) {
        expect(readFileSync(file, 'utf8').includes('composition/build-time'), file).toBe(false);
      }
    }
  });
});
