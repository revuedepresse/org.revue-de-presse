import { describe, expect, it } from 'vitest';
import { customLayoutEngine } from '@design-system/utils/adapters/custom/layout';
import type { ForceLink, ForceNode } from '@design-system/utils/ports/layout';
import { resolveLayoutEngine, selectLayoutEngineKind } from './layout';

const NO_LINKS: ForceLink[] = [];

const pair = (): ForceNode[] => [
  { id: 'a', x: 50, y: 50, homeX: 50, homeY: 50, r: 4 },
  { id: 'b', x: 52, y: 50, homeX: 52, homeY: 50, r: 4 },
];

const apart = (nodes: ForceNode[]): number =>
  Math.hypot(nodes[0]!.x - nodes[1]!.x, nodes[0]!.y - nodes[1]!.y);

const positions = (nodes: ForceNode[]): number[][] =>
  nodes.map((node) => [node.x, node.y]);

describe('selectLayoutEngineKind', () => {
  it('uses the configured engine when the query is absent', () => {
    expect(selectLayoutEngineKind(undefined, undefined)).toBe('custom');
    expect(selectLayoutEngineKind(undefined, 'd3')).toBe('d3');
  });

  it('lets the query override the configured engine', () => {
    expect(selectLayoutEngineKind('d3', 'custom')).toBe('d3');
    expect(selectLayoutEngineKind('custom', 'd3')).toBe('custom');
  });

  it('fails closed to custom for an invalid query', () => {
    expect(selectLayoutEngineKind('unknown', 'd3')).toBe('custom');
    expect(selectLayoutEngineKind(['d3'], 'd3')).toBe('custom');
    expect(selectLayoutEngineKind('', 'd3')).toBe('custom');
  });
});

describe('resolveLayoutEngine', () => {
  it('uses the custom engine unless d3 is explicitly selected', async () => {
    expect(await resolveLayoutEngine(undefined)).toBe(customLayoutEngine);
    expect(await resolveLayoutEngine('custom')).toBe(customLayoutEngine);
    expect(await resolveLayoutEngine('unknown')).toBe(customLayoutEngine);
  });

  it('settles the d3 adapter deterministically through the port', async () => {
    const engine = await resolveLayoutEngine('d3');
    const once = pair();
    const twice = pair();

    engine.settle(once, NO_LINKS, 80);
    engine.settle(twice, NO_LINKS, 80);

    expect(apart(once)).toBeGreaterThan(apart(pair()));
    expect(positions(once)).toEqual(positions(twice));
  });

  it('keeps a held mark still and walks a released mark home', async () => {
    const engine = await resolveLayoutEngine('d3');
    const mark: ForceNode = {
      id: 'a',
      x: 70,
      y: 70,
      homeX: 50,
      homeY: 50,
      r: 4,
      held: true,
      pinned: true,
    };
    const nodes = [mark];

    engine.step(nodes, NO_LINKS, 0.5);
    expect([mark.x, mark.y]).toEqual([70, 70]);

    mark.held = false;
    mark.pinned = false;
    const before = Math.hypot(mark.x - mark.homeX, mark.y - mark.homeY);
    for (let tick = 0; tick < 30; tick += 1) engine.step(nodes, NO_LINKS, 0.3);
    const after = Math.hypot(mark.x - mark.homeX, mark.y - mark.homeY);

    expect(after).toBeLessThan(before);
  });

  it('reads a home moved after the simulation was built', async () => {
    const engine = await resolveLayoutEngine('d3');
    const mark: ForceNode = { id: 'a', x: 20, y: 20, homeX: 20, homeY: 20, r: 4 };
    const nodes = [mark];

    engine.step(nodes, NO_LINKS, 0);
    mark.homeX = 60;
    mark.homeY = 60;
    engine.step(nodes, NO_LINKS, 1);

    expect(mark.x).toBeGreaterThan(20);
    expect(mark.y).toBeGreaterThan(20);
  });

  it('leaves a mark pinned after the build where it was dropped', async () => {
    const engine = await resolveLayoutEngine('d3');
    const mark: ForceNode = { id: 'a', x: 50, y: 50, homeX: 50, homeY: 50, r: 4 };
    const nodes = [mark];

    engine.step(nodes, NO_LINKS, 0);
    mark.x = 70;
    mark.y = 70;
    mark.pinned = true;
    for (let tick = 0; tick < 30; tick += 1) engine.step(nodes, NO_LINKS, 0.3);

    expect([mark.x, mark.y]).toEqual([70, 70]);
  });

  it('keeps one map’s home force out of another map', async () => {
    const engine = await resolveLayoutEngine('d3');
    const first: ForceNode = { id: 'a', x: 20, y: 20, homeX: 20, homeY: 20, r: 4 };
    const second: ForceNode = { id: 'b', x: 80, y: 80, homeX: 80, homeY: 80, r: 4 };
    const firstNodes = [first];
    const secondNodes = [second];

    engine.step(firstNodes, NO_LINKS, 0);
    engine.step(secondNodes, NO_LINKS, 0);
    first.homeX = 40;
    second.homeX = 100;
    engine.step(firstNodes, NO_LINKS, 1);

    expect(first.x).toBeGreaterThan(20);
    expect(second.x).toBe(80);
  });

  it('does not move marks at zero heat, including after a hot tick', async () => {
    const engine = await resolveLayoutEngine('d3');
    const nodes = pair();
    const initial = positions(nodes);

    engine.step(nodes, NO_LINKS, 0);
    expect(positions(nodes)).toEqual(initial);

    engine.step(nodes, NO_LINKS, 1);
    const hot = positions(nodes);
    engine.step(nodes, NO_LINKS, 0);
    expect(positions(nodes)).toEqual(hot);
  });

  it('skips a link whose endpoint is not drawn', async () => {
    const engine = await resolveLayoutEngine('d3');
    const nodes: ForceNode[] = [
      { id: 'a', x: 20, y: 20, homeX: 20, homeY: 20, r: 2 },
      { id: 'b', x: 80, y: 80, homeX: 80, homeY: 80, r: 2 },
    ];
    const links: ForceLink[] = [{ a: 'a', b: 'missing' }];

    expect(() => engine.step(nodes, links, 1)).not.toThrow();
    expect(positions(nodes)).toEqual([
      [20, 20],
      [80, 80],
    ]);
  });

  it('does not push tied marks apart inside the tie’s rest distance', async () => {
    const engine = await resolveLayoutEngine('d3');
    const nodes: ForceNode[] = [
      { id: 'a', x: 50, y: 50, homeX: 50, homeY: 50, r: 0.1 },
      { id: 'b', x: 52, y: 50, homeX: 52, homeY: 50, r: 0.1 },
    ];
    const links: ForceLink[] = [{ a: 'a', b: 'b' }];
    const before = positions(nodes);

    engine.step(nodes, links, 1);

    expect(positions(nodes)).toEqual(before);
  });

  it('counts one breathing gap between two marks, not one per mark', async () => {
    const engine = await resolveLayoutEngine('d3');
    const nodes: ForceNode[] = [
      { id: 'a', x: 50, y: 50, homeX: 50, homeY: 50, r: 1 },
      { id: 'b', x: 52.9, y: 50, homeX: 52.9, homeY: 50, r: 1 },
    ];
    const before = positions(nodes);

    engine.step(nodes, NO_LINKS, 1);

    expect(positions(nodes)).toEqual(before);
  });

  it('averages a mark’s ties instead of summing them', async () => {
    const engine = await resolveLayoutEngine('d3');
    const far = (id: string, y: number): ForceNode => ({
      id,
      x: 90,
      y,
      homeX: 90,
      homeY: y,
      r: 2,
    });
    const wide: ForceNode = { id: 'wide', x: 10, y: 50, homeX: 10, homeY: 50, r: 3 };
    const narrow: ForceNode = { id: 'narrow', x: 10, y: 20, homeX: 10, homeY: 20, r: 3 };
    const subjects = Array.from({ length: 8 }, (_, i) => far(`s${i}`, 10 + i * 10));
    const nodes = [wide, narrow, ...subjects];
    const links: ForceLink[] = [
      ...subjects.map((subject) => ({ a: 'wide', b: subject.id })),
      { a: 'narrow', b: 's0' },
    ];

    engine.settle(nodes, links, 120);

    const moved = (node: ForceNode): number => Math.abs(node.x - node.homeX);
    expect(moved(wide)).toBeLessThanOrEqual(moved(narrow) + 1);
  });
});
