import { describe, expect, it } from 'vitest';
import type { Constellation } from './year-review-constellation-artifact';
import { yearReviewConstellationViewModel } from './year-review-constellation-view-model';

const constellation = (): Constellation => ({
  years: [2025, 2026],
  lists: [
    {
      list: 'fr',
      collected: true,
      width: 800,
      height: 520,
      placed: [
        { handle: 'alpha', x: 100, y: 100 },
        { handle: 'beta', x: 300, y: 200 },
        { handle: 'gamma', x: 500, y: 300 },
      ],
      years: [
        {
          year: 2025,
          nodes: [
            { handle: 'alpha', appearances: 200 },
            { handle: 'beta', appearances: 50 },
          ],
          edges: [{ a: 'alpha', b: 'beta', weight: 0.9 }],
        },
        {
          year: 2026,
          nodes: [
            { handle: 'alpha', appearances: 100 },
            { handle: 'gamma', appearances: 1 },
          ],
          edges: [{ a: 'alpha', b: 'gamma', weight: 0.85 }],
        },
      ],
    },
    {
      list: 'coop-medias',
      collected: false,
      width: 800,
      height: 520,
      placed: [],
      years: [
        { year: 2025, nodes: [], edges: [] },
        { year: 2026, nodes: [], edges: [] },
      ],
    },
  ],
});

const frOf = () => yearReviewConstellationViewModel(constellation(), { year: 2026, list: 'fr' });

describe('yearReviewConstellationViewModel', () => {
  it('carries both years in every node, so the toggle needs no fetch', () => {
    const vm = frOf();
    const alpha = vm?.nodes.find((n) => n.handle === 'alpha');
    expect(alpha?.inYear).toEqual([true, true]);
    expect(alpha?.appearances).toHaveLength(2);
    expect(vm?.years).toHaveLength(2);
  });

  it('marks a medium seen in one year only, in place', () => {
    const vm = frOf();
    expect(vm?.nodes.find((n) => n.handle === 'beta')?.inYear).toEqual([true, false]);
    expect(vm?.nodes.find((n) => n.handle === 'gamma')?.inYear).toEqual([false, true]);
  });

  it('keeps one position per medium, whatever the year', () => {
    const beta = frOf()?.nodes.find((n) => n.handle === 'beta');
    expect([beta?.x, beta?.y]).toEqual([300, 200]);
  });

  it('scales radius by appearances and never to zero', () => {
    const vm = frOf();
    const alpha = vm?.nodes.find((n) => n.handle === 'alpha');
    const gamma = vm?.nodes.find((n) => n.handle === 'gamma');
    expect(alpha?.r).toBeGreaterThan(gamma?.r ?? 0);
    expect(gamma?.r).toBeGreaterThan(0);
  });

  it('gives every edge both endpoints resolved to coordinates', () => {
    const edge = frOf()?.edges[0];
    expect(edge?.x1).toBe(100);
    expect(edge?.y1).toBe(100);
    expect([edge?.x2, edge?.y2]).not.toContain(undefined);
  });

  it('says which years an edge belongs to', () => {
    const vm = frOf();
    const pair = vm?.edges.find((e) => e.x2 === 200 || e.y2 === 200);
    expect(pair?.inYear).toEqual([true, false]);
  });

  it('tables every medium with its neighbours', () => {
    const vm = frOf();
    expect(vm?.rows).toHaveLength(3);
    expect(vm?.rows.find((r) => r.label === 'alpha')?.neighbours).toContain('gamma');
    expect(vm?.rowHeading).toBeTruthy();
    expect(vm?.neighboursHeading).toBeTruthy();
  });

  it('says so when a list was not collected', () => {
    const vm = yearReviewConstellationViewModel(constellation(), {
      year: 2026,
      list: 'coop-medias',
    });
    expect(vm?.absent).toBeTruthy();
    expect(vm?.nodes).toEqual([]);
  });

  it('returns undefined for a list the artifact does not carry', () => {
    expect(
      yearReviewConstellationViewModel(constellation(), { year: 2026, list: 'fr-coop-medias' }),
    ).toBeUndefined();
  });

  it('identifies its figure by list, for the page to label', () => {
    expect(frOf()?.figureId).toBe('year-review-constellation-fr');
  });

  it('puts no NaN or undefined in anything it produces', () => {
    const serialised = JSON.stringify(frOf());
    expect(serialised).not.toContain('null');
    expect(serialised).not.toMatch(/NaN/);
  });

  it('formats every displayed value as a string', () => {
    const vm = frOf();
    expect(typeof vm?.nodes[0]?.appearances[0]).toBe('string');
    expect(typeof vm?.rows[0]?.value).toBe('string');
  });
});
