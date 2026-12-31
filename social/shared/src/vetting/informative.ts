import type { Evidence } from './evidence.ts';

/**
 * Whether a run learned nothing about this publisher and must leave whatever is
 * already recorded alone. True when its site has no page that could be read,
 * and for the shape a bot challenge takes: pages that answered, none of which
 * named the publisher or carried any account at all.
 */
export function withholdsVerdict(evidence: Evidence): boolean {
  return (
    evidence.website !== null &&
    evidence.declarations.length === 0 &&
    evidence.pagesNamedPublisher !== true
  );
}
