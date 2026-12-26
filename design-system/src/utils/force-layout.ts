// The map relaxes rather than rearranges.
//
// Where a mark sits carries meaning: the coordinates come from a projection of
// the article embeddings, so two marks near each other are near in what they
// are about. A free force layout would throw that away and leave a pretty
// drawing that states nothing. So the only forces here are the ones that make
// the projection legible without contradicting it — marks that overlap push
// apart, tied marks pull a little closer, and every mark is held by a spring
// to the place the projection gave it. Let go of a dragged mark and it walks
// home.

export type ForceNode = {
  id: string;
  x: number;
  y: number;
  // Where the projection put it; the spring that outlasts every other force.
  homeX: number;
  homeY: number;
  r: number;
  // True while a reader is holding it: no force moves it.
  held?: boolean;
  // Where a reader left it, if they left it somewhere.
  pinned?: boolean;
};

export type ForceLink = { a: string; b: string };

// The field the bodies are held in. The drawing is laid across whatever room
// the page gives it, so the walls are told to the simulation rather than
// assumed square: assumed, they pile a wide drawing into its left third.
export type Frame = { width: number; height: number };

const FRAME: Frame = { width: 100, height: 100 };

// Marks keep a gap of their own radii plus this, so two logos never touch.
const BREATHING = 0.6;

const PUSH = 0.5;
const PULL = 0.012;
const HOME = 0.08;

// A tie rests at this distance; past it the spring pulls, under it the
// collision push wins anyway.
const TIE_REST = 14;

const clamp = (value: number, low: number, high: number): number =>
  Math.min(Math.max(value, low), high);

export const step = (
  nodes: ForceNode[],
  links: ForceLink[],
  heat: number,
  frame: Frame = FRAME,
): void => {
  const by = new Map(nodes.map((node) => [node.id, node]));

  // How many ties each mark has. A mark feels the average of its ties, not
  // their sum: an agency that carried forty subjects would otherwise be
  // dragged forty times a tick towards the mean of the whole map, where it
  // sits on top of every other wide outlet and says nothing.
  const ties = new Map<string, number>();
  for (const link of links) {
    ties.set(link.a, (ties.get(link.a) ?? 0) + 1);
    ties.set(link.b, (ties.get(link.b) ?? 0) + 1);
  }
  const share = (id: string): number => Math.max(1, ties.get(id) ?? 1);

  // Ties first: a spring that only pulls, so a tie never pushes two marks
  // through each other.
  for (const link of links) {
    const a = by.get(link.a);
    const b = by.get(link.b);
    if (!a || !b) continue;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const span = Math.hypot(dx, dy);
    if (span <= TIE_REST || span === 0) continue;
    const move = ((span - TIE_REST) * PULL * heat) / 2;
    const ux = dx / span;
    const uy = dy / span;
    if (!a.held) {
      a.x += (ux * move) / share(a.id);
      a.y += (uy * move) / share(a.id);
    }
    if (!b.held) {
      b.x -= (ux * move) / share(b.id);
      b.y -= (uy * move) / share(b.id);
    }
  }

  // Overlaps, which is what makes sixty dots unreadable.
  for (let i = 0; i < nodes.length; i += 1) {
    for (let j = i + 1; j < nodes.length; j += 1) {
      const a = nodes[i];
      const b = nodes[j];
      if (!a || !b) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const span = Math.hypot(dx, dy);
      const least = a.r + b.r + BREATHING;
      if (span >= least) continue;
      // Two marks exactly on top of each other have no direction to part in:
      // part them along x, deterministically, rather than at random.
      const ux = span === 0 ? 1 : dx / span;
      const uy = span === 0 ? 0 : dy / span;
      const move = ((least - span) * PUSH * heat) / 2;
      if (!a.held) {
        a.x -= ux * move;
        a.y -= uy * move;
      }
      if (!b.held) {
        b.x += ux * move;
        b.y += uy * move;
      }
    }
  }

  // Home, and the frame.
  for (const node of nodes) {
    if (!node.held) {
      if (!node.pinned) {
        node.x += (node.homeX - node.x) * HOME * heat;
        node.y += (node.homeY - node.y) * HOME * heat;
      }
    }
    node.x = clamp(node.x, node.r, frame.width - node.r);
    node.y = clamp(node.y, node.r, frame.height - node.r);
  }
};

// The layout the page opens on: the same every time, since nothing here is
// random and the order of the marks is the order the artifact gives them.
export const settle = (
  nodes: ForceNode[],
  links: ForceLink[],
  ticks: number,
  frame: Frame = FRAME,
): void => {
  for (let tick = 0; tick < ticks; tick += 1) {
    // Cooling, so the last ticks only polish.
    step(nodes, links, Math.max(0.05, 1 - tick / ticks), frame);
  }
};
