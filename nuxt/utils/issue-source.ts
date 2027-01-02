// Names the source a stack of a built page points to, from the source maps
// deployed beside the scripts.

import { originalPositionFor, type TraceMap } from '@jridgewell/trace-mapping';
import { parseStack } from 'error-stack-parser-es/lite';
import type { Group } from './issue-merge';

export type MapOf = (script: string) => Promise<TraceMap | undefined>;

/** The built script a frame names. Reports can be forged: only its file name is kept. */
const scriptOf = (file: string | undefined): string | undefined =>
  file?.match(/\/_nuxt\/([\w-]{1,80}\.js)$/)?.[1];

const frameInSource = async (frame: string, mapOf: MapOf): Promise<string> => {
  const [met] = parseStack(frame, { allowEmpty: true });
  const script = scriptOf(met?.file);
  if (!met?.line || !met.col || script === undefined) return frame;

  const map = await mapOf(script);
  if (map === undefined) return frame;

  // A stack counts columns from 1, a source map from 0.
  const { source, line, column, name } = originalPositionFor(map, { line: met.line, column: met.col - 1 });
  if (source === null) return frame;

  const file = source.replace(/^(?:\.\.?\/)+/, '').replace(/^.*\/node_modules\//, 'node_modules/');
  return `at ${name ?? met.function ?? '<anonymous>'} (${file}:${line}:${column + 1})`;
};

/** A stack as it was logged, its frames in the source where a map knows them. */
export const stackInSource = async (stack: string, mapOf: MapOf): Promise<string> =>
  (await Promise.all(stack.split(' | ').map((frame) => frameInSource(frame, mapOf)))).join(' | ');

/** The group with its stacks in the source, those that come to the same counted as one. */
export const groupInSource = async (group: Group, mapOf: MapOf): Promise<Group> => {
  const stacks = new Map<string, number>();
  for (const [stack, count] of group.stacks) {
    const inSource = await stackInSource(stack, mapOf);
    stacks.set(inSource, (stacks.get(inSource) ?? 0) + count);
  }
  return { ...group, stacks };
};
