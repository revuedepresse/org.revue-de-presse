import { describe, expect, it } from 'vitest';
import { heatAt, settle, step, type ForceNode } from '../../src/utils/force-layout';

const node = (id: string, x: number, y: number, r = 4): ForceNode => ({
  id,
  x,
  y,
  homeX: x,
  homeY: y,
  r,
});

const distance = (a: ForceNode, b: ForceNode): number => Math.hypot(a.x - b.x, a.y - b.y);

describe('step — one tick of the layout', () => {
  it('leaves a node that is alone and already home where it is', () => {
    const only = [node('a', 50, 50)];
    step(only, [], 1);
    expect([only[0]!.x, only[0]!.y]).toEqual([50, 50]);
  });

  it('pushes two marks apart when they overlap', () => {
    const pair = [node('a', 50, 50), node('b', 52, 50)];
    const before = distance(pair[0]!, pair[1]!);
    step(pair, [], 1);
    expect(distance(pair[0]!, pair[1]!)).toBeGreaterThan(before);
  });

  it('leaves two marks alone once they clear each other', () => {
    const pair = [node('a', 20, 20), node('b', 60, 60)];
    step(pair, [], 1);
    expect([pair[0]!.x, pair[0]!.y]).toEqual([20, 20]);
  });

  it('draws two tied marks together when the tie is stretched', () => {
    const pair = [node('a', 10, 50), node('b', 90, 50)];
    const before = distance(pair[0]!, pair[1]!);
    step(pair, [{ a: 'a', b: 'b' }], 1);
    expect(distance(pair[0]!, pair[1]!)).toBeLessThan(before);
  });

  it('pulls a mark back towards the place the projection gave it', () => {
    const moved = [{ ...node('a', 50, 50), x: 70, y: 50 }];
    step(moved, [], 1);
    expect(moved[0]!.x).toBeLessThan(70);
    expect(moved[0]!.x).toBeGreaterThan(50);
  });

  it('never moves a mark a reader is holding', () => {
    const held = [{ ...node('a', 50, 50), x: 70, y: 70, held: true }, node('b', 70, 70)];
    step(held, [], 1);
    expect([held[0]!.x, held[0]!.y]).toEqual([70, 70]);
  });

  it('keeps every mark inside the frame, radius and all', () => {
    const edge = [node('a', 0, 0, 5), node('b', 100, 100, 5)];
    step(edge, [{ a: 'a', b: 'b' }], 1);
    for (const mark of edge) {
      expect(mark.x).toBeGreaterThanOrEqual(mark.r);
      expect(mark.y).toBeGreaterThanOrEqual(mark.r);
      expect(mark.x).toBeLessThanOrEqual(100 - mark.r);
      expect(mark.y).toBeLessThanOrEqual(100 - mark.r);
    }
  });

  it('moves less as the layout cools', () => {
    const hot = [node('a', 50, 50), node('b', 52, 50)];
    const cold = [node('a', 50, 50), node('b', 52, 50)];
    step(hot, [], 1);
    step(cold, [], 0.1);
    expect(distance(hot[0]!, hot[1]!)).toBeGreaterThan(distance(cold[0]!, cold[1]!));
  });
});

describe('settle — the layout the page opens on', () => {
  it('separates a crowd of marks that all start on one another', () => {
    const crowd = Array.from({ length: 8 }, (_, i) => node(`n${i}`, 50 + i * 0.1, 50, 3));
    settle(crowd, [], 200);
    for (let a = 0; a < crowd.length; a += 1) {
      for (let b = a + 1; b < crowd.length; b += 1) {
        expect(distance(crowd[a]!, crowd[b]!)).toBeGreaterThan(1);
      }
    }
  });

  it('keeps a settled layout settled, so the page does not drift', () => {
    const marks = [node('a', 20, 20), node('b', 80, 80)];
    settle(marks, [], 50);
    const before = marks.map((mark) => [mark.x, mark.y]);
    settle(marks, [], 50);
    expect(marks.map((mark) => [mark.x, mark.y])).toEqual(before);
  });

  it('gives the same layout every time, so two readers see one map', () => {
    const once = Array.from({ length: 12 }, (_, i) => node(`n${i}`, 40 + (i % 4), 40 + i / 3, 3));
    const twice = Array.from({ length: 12 }, (_, i) => node(`n${i}`, 40 + (i % 4), 40 + i / 3, 3));
    settle(once, [], 120);
    settle(twice, [], 120);
    expect(once.map((m) => [m.x, m.y])).toEqual(twice.map((m) => [m.x, m.y]));
  });
});

describe('the frame the bodies are held in', () => {
  it('holds them in the field it is given, not in a square of its own', () => {
    const nodes = [
      { id: 'a', x: 210, y: 50, homeX: 210, homeY: 50, r: 4 },
      { id: 'b', x: 215, y: 52, homeX: 215, homeY: 52, r: 4 },
    ];
    settle(nodes, [], 60, { width: 240, height: 100 });
    // A square frame would have dragged both back under 100, piling the
    // subjects into the left of a wide drawing.
    for (const node of nodes) expect(node.x).toBeGreaterThan(100);
  });

  it('keeps them inside that field', () => {
    const nodes = [{ id: 'a', x: 400, y: 400, homeX: 400, homeY: 400, r: 4 }];
    settle(nodes, [], 10, { width: 240, height: 100 });
    expect(nodes[0]?.x).toBeLessThanOrEqual(236);
    expect(nodes[0]?.y).toBeLessThanOrEqual(96);
  });
});

describe('a mark tied to many subjects', () => {
  it('is pulled no harder than one tied to a single subject', () => {
    const far = (id: string, y: number) => ({ id, x: 90, y, homeX: 90, homeY: y, r: 2 });
    // Two outlets the same distance from home; one covers eight subjects,
    // the other covers one. Summed, eight ties drag the wide outlet into the
    // middle of the map and hold it there against its own home.
    const wide = { id: 'wide', x: 10, y: 50, homeX: 10, homeY: 50, r: 3 };
    const narrow = { id: 'narrow', x: 10, y: 20, homeX: 10, homeY: 20, r: 3 };
    const subjects = Array.from({ length: 8 }, (_, i) => far(`s${i}`, 10 + i * 10));
    const nodes = [wide, narrow, ...subjects];
    const links = [
      ...subjects.map((subject) => ({ a: 'wide', b: subject.id })),
      { a: 'narrow', b: 's0' },
    ];
    settle(nodes, links, 120);
    const moved = (node: { x: number; homeX: number }) => Math.abs(node.x - node.homeX);
    expect(moved(wide)).toBeLessThanOrEqual(moved(narrow) + 1);
  });
});

// The heat a switch of filters is animated with: a measure of time rather
// than of frames, so the same movement takes the same while on a 60Hz screen
// and a 120Hz one.
describe('the warmth a rearrangement is carried by', () => {
  it('starts from nothing, so the drawing is not jolted', () => {
    expect(heatAt(0, 5000)).toBe(0);
    expect(heatAt(40, 5000)).toBeLessThan(0.3);
  });

  it('ends at nothing, so it comes to rest rather than stopping', () => {
    expect(heatAt(5000, 5000)).toBe(0);
    expect(heatAt(6000, 5000)).toBe(0);
    expect(heatAt(4800, 5000)).toBeLessThan(0.02);
  });

  it('carries its strength early, where the marks have furthest to go', () => {
    const peak = [...Array(100).keys()]
      .map((at) => ({ at: at / 100, heat: heatAt((at / 100) * 5000, 5000) }))
      .reduce((most, one) => (one.heat > most.heat ? one : most));
    expect(peak.at, 'the peak comes early').toBeGreaterThan(0.05);
    expect(peak.at, 'the peak comes early').toBeLessThan(0.35);
  });

  it('cools without ever warming again', () => {
    const after = [...Array(60).keys()].map((at) => heatAt(2000 + at * 50, 5000));
    for (let at = 1; at < after.length; at += 1)
      expect(after[at]!, 'the heat rose again').toBeLessThanOrEqual(after[at - 1]! + 1e-9);
  });
});

describe('a reader may ask for more room between the marks', () => {
  const crowd = () =>
    Array.from({ length: 12 }, (_, at) => ({
      id: `n${at}`,
      x: 50 + (at % 4) * 0.4,
      y: 50 + Math.floor(at / 4) * 0.4,
      homeX: 50,
      homeY: 50,
      r: 2,
    }));

  const closest = (nodes: { x: number; y: number }[]): number => {
    let least = Infinity;

    for (let a = 0; a < nodes.length; a += 1) {
      for (let b = a + 1; b < nodes.length; b += 1) {
        least = Math.min(least, Math.hypot(nodes[a]!.x - nodes[b]!.x, nodes[a]!.y - nodes[b]!.y));
      }
    }

    return least;
  };

  it('parts them further than it does by default', () => {
    const tight = crowd();
    const roomy = crowd();

    settle(tight, [], 300);
    settle(roomy, [], 300, undefined, 3);

    expect(closest(roomy)).toBeGreaterThan(closest(tight));
  });

  it('settles them inside the drawing all the same', () => {
    const nodes = crowd();

    settle(nodes, [], 300, { width: 100, height: 100 }, 3);

    for (const one of nodes) {
      expect(one.x).toBeGreaterThanOrEqual(one.r - 0.001);
      expect(one.x).toBeLessThanOrEqual(100 - one.r + 0.001);
      expect(one.y).toBeGreaterThanOrEqual(one.r - 0.001);
      expect(one.y).toBeLessThanOrEqual(100 - one.r + 0.001);
    }
  });
});
