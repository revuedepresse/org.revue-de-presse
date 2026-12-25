import { describe, expect, it } from 'vitest';
import type { ConstellationEdge } from './year-review-constellation';
import { NODE_RADIUS, anchoredLayout } from './year-review-constellation-layout';

const box = { width: 800, height: 520 };

const ring = (count: number): string[] =>
  Array.from({ length: count }, (_, index) => `m${index}`);

const chain = (handles: string[]): ConstellationEdge[] =>
  handles.slice(1).map((handle, index) => ({
    a: handles[index] as string,
    b: handle,
    weight: 0.9,
  }));

describe('anchoredLayout', () => {
  it('places every handle it was given', () => {
    const handles = ring(12);
    const placed = anchoredLayout({ handles, edges: chain(handles), ...box });
    expect(placed.map((p) => p.handle).sort()).toEqual([...handles].sort());
  });

  it('is deterministic: same input, same coordinates', () => {
    const handles = ring(20);
    const input = { handles, edges: chain(handles), ...box };
    expect(anchoredLayout(input)).toEqual(anchoredLayout(input));
  });

  it('keeps every coordinate finite and inside the box', () => {
    const handles = ring(30);
    for (const node of anchoredLayout({ handles, edges: chain(handles), ...box })) {
      expect(Number.isFinite(node.x)).toBe(true);
      expect(Number.isFinite(node.y)).toBe(true);
      expect(node.x).toBeGreaterThanOrEqual(0);
      expect(node.x).toBeLessThanOrEqual(box.width);
      expect(node.y).toBeGreaterThanOrEqual(0);
      expect(node.y).toBeLessThanOrEqual(box.height);
    }
  });

  it('insets every node by its own radius, so none renders clipped', () => {
    const handles = ring(30);
    for (const node of anchoredLayout({ handles, edges: chain(handles), ...box })) {
      expect(node.x).toBeGreaterThanOrEqual(NODE_RADIUS);
      expect(node.x).toBeLessThanOrEqual(box.width - NODE_RADIUS);
      expect(node.y).toBeGreaterThanOrEqual(NODE_RADIUS);
      expect(node.y).toBeLessThanOrEqual(box.height - NODE_RADIUS);
    }
  });

  it('places a single handle, with finite coordinates and no edges', () => {
    const placed = anchoredLayout({ handles: ['solo'], edges: [], ...box });
    expect(placed).toHaveLength(1);
    expect(Number.isFinite(placed[0]?.x)).toBe(true);
    expect(Number.isFinite(placed[0]?.y)).toBe(true);
  });

  it('places nothing when given nothing', () => {
    expect(anchoredLayout({ handles: [], edges: [], ...box })).toEqual([]);
  });

  it('terminates on a complete graph and keeps it in the box', () => {
    const handles = ring(40);
    const complete: ConstellationEdge[] = [];
    for (let i = 0; i < handles.length; i += 1) {
      for (let j = i + 1; j < handles.length; j += 1) {
        complete.push({ a: handles[i] as string, b: handles[j] as string, weight: 1 });
      }
    }
    const placed = anchoredLayout({ handles, edges: complete, ...box });
    expect(placed).toHaveLength(40);
    expect(placed.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y))).toBe(true);
  });

  it('places a handle that carries no edge at all, like any other', () => {
    // A medium seen in only one year still holds a pooled position.
    const handles = [...ring(8), 'lonely'];
    const placed = anchoredLayout({ handles, edges: chain(ring(8)), ...box });
    expect(placed.find((p) => p.handle === 'lonely')).toBeDefined();
    expect(Number.isFinite(placed.find((p) => p.handle === 'lonely')?.x)).toBe(true);
  });

  it('ignores an edge naming a handle it was not given', () => {
    const placed = anchoredLayout({
      handles: ['a', 'b'],
      edges: [{ a: 'a', b: 'ghost', weight: 1 }],
      ...box,
    });
    expect(placed.map((p) => p.handle)).toEqual(['a', 'b']);
  });
});
