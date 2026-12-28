import type { Evidence } from './evidence.ts';

/**
 * Whether a run learned nothing about this publisher and must leave whatever is
 * already recorded alone. True for the shape a bot challenge takes: pages that
 * answered, none of which named the publisher or carried any account at all.
 */
export function withholdsVerdict(evidence: Evidence): boolean {
  return (
    evidence.pagesRead.length > 0 &&
    evidence.declarations.length === 0 &&
    evidence.pagesNamedPublisher !== true
  );
}
