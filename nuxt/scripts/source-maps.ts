import { TraceMap } from '@jridgewell/trace-mapping';
import type { MapOf } from '../utils/issue-source';

const MOST_SCRIPTS = 50;

const fetched = async (address: string): Promise<TraceMap | undefined> => {
  try {
    const answer = await fetch(address, { signal: AbortSignal.timeout(10_000), redirect: 'error' });
    return answer.ok ? new TraceMap(await answer.text()) : undefined;
  } catch {
    return undefined;
  }
};

/** Looks a script's map up at each origin in turn, once per script. */
export const mapsFrom = (origins: readonly string[]): { mapOf: MapOf; missing: () => number } => {
  const known = new Map<string, Promise<TraceMap | undefined>>();
  let missing = 0;

  const find = async (script: string): Promise<TraceMap | undefined> => {
    for (const origin of origins) {
      const map = await fetched(`${origin}/_nuxt/${script}.map`);
      if (map !== undefined) return map;
    }
    missing += 1;
    return undefined;
  };

  const mapOf: MapOf = async (script) => {
    const before = known.get(script);
    if (before !== undefined) return before;
    if (known.size >= MOST_SCRIPTS) return undefined;

    const found = find(script);
    known.set(script, found);
    return found;
  };

  return { mapOf, missing: () => missing };
};
