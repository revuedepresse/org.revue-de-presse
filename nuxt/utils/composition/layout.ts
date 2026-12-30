import { customLayoutEngine } from '@design-system/utils/adapters/custom/layout';
import type { LayoutEngine } from '@design-system/utils/ports/layout';

export type LayoutEngineKind = 'custom' | 'd3';

export const layoutEngineKind = (value: unknown): LayoutEngineKind =>
  value === 'd3' ? 'd3' : 'custom';

export const selectLayoutEngineKind = (
  query: unknown,
  configured: unknown,
): LayoutEngineKind => {
  if (query === undefined) return layoutEngineKind(configured);
  return query === 'd3' ? 'd3' : 'custom';
};

export const resolveLayoutEngine = async (value: unknown): Promise<LayoutEngine> => {
  if (layoutEngineKind(value) === 'custom') return customLayoutEngine;
  const { createD3LayoutEngine } = await import('../adapters/d3/layout');
  return createD3LayoutEngine();
};
