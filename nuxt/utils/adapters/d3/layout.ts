import type {
  Force,
  ForceCollide,
  Simulation,
  SimulationLinkDatum,
} from 'd3-force';
import type {
  ForceLink,
  ForceNode,
  Frame,
  LayoutEngine,
} from '@design-system/utils/ports/layout';

const BREATHING = 0.6;
const PUSH = 0.5;
const PULL = 0.012;
const HOME = 0.08;
const TIE_REST = 14;
const FRAME: Frame = { width: 100, height: 100 };

type D3Node = ForceNode & {
  index?: number;
  vx?: number;
  vy?: number;
  fx?: number | null;
  fy?: number | null;
};

type D3Link = SimulationLinkDatum<D3Node>;

type Entry = {
  sim: Simulation<D3Node, D3Link>;
  collide: ForceCollide<D3Node>;
  linksRef: ForceLink[];
  frameKey: string;
  breathing: number;
};

export const createD3LayoutEngine = async (): Promise<LayoutEngine> => {
  const { forceCollide, forceSimulation } = await import('d3-force');

  // The component reuses one nodes array across ticks, so its simulation persists with it.
  const registry = new WeakMap<ForceNode[], Entry>();

  const homeForce = (): Force<D3Node, D3Link> => {
    let nodes: D3Node[] = [];
    return Object.assign(
      (alpha: number): void => {
        for (const node of nodes) {
          if (node.held || node.pinned) continue;
          node.x += (node.homeX - node.x) * HOME * alpha;
          node.y += (node.homeY - node.y) * HOME * alpha;
        }
      },
      {
        initialize: (initialized: D3Node[]): void => {
          nodes = initialized;
        },
      },
    );
  };

  const tieForce = (links: ForceLink[]): Force<D3Node, D3Link> => {
    let nodes: D3Node[] = [];
    return Object.assign(
      (alpha: number): void => {
        const by = new Map(nodes.map((node) => [node.id, node]));
        const ties = new Map<string, number>();
        for (const link of links) {
          ties.set(link.a, (ties.get(link.a) ?? 0) + 1);
          ties.set(link.b, (ties.get(link.b) ?? 0) + 1);
        }
        const share = (id: string): number => Math.max(1, ties.get(id) ?? 1);

        for (const link of links) {
          const a = by.get(link.a);
          const b = by.get(link.b);
          if (!a || !b) continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const span = Math.hypot(dx, dy);
          if (span <= TIE_REST || span === 0) continue;
          const move = ((span - TIE_REST) * PULL * alpha) / 2;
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
      },
      {
        initialize: (initialized: D3Node[]): void => {
          nodes = initialized;
        },
      },
    );
  };

  const build = (
    nodes: ForceNode[],
    links: ForceLink[],
    frame: Frame,
    breathing: number,
  ): Entry => {
    const collide = forceCollide<D3Node>(
      (node) => node.r + (BREATHING * breathing) / 2,
    )
      .strength(PUSH)
      .iterations(1);
    const sim = forceSimulation<D3Node, D3Link>(nodes)
      .stop()
      .alphaDecay(0)
      .alphaMin(0)
      .force('tie', tieForce(links))
      .force('overlap', collide)
      .force('home', homeForce());

    return {
      sim,
      collide,
      linksRef: links,
      frameKey: `${frame.width}x${frame.height}`,
      breathing,
    };
  };

  const step: LayoutEngine['step'] = (
    nodes,
    links,
    heat,
    frame = FRAME,
    breathing = 1,
  ) => {
    const frameKey = `${frame.width}x${frame.height}`;
    let entry = registry.get(nodes);
    if (
      !entry ||
      entry.linksRef !== links ||
      entry.frameKey !== frameKey ||
      entry.breathing !== breathing
    ) {
      entry = build(nodes, links, frame, breathing);
      registry.set(nodes, entry);
    }

    for (const node of entry.sim.nodes()) {
      if (node.held) {
        node.fx = node.x;
        node.fy = node.y;
      } else {
        node.fx = null;
        node.fy = null;
      }
    }

    entry.collide.strength(PUSH * heat);
    entry.sim.alpha(heat);
    entry.sim.tick();

    for (const node of entry.sim.nodes()) {
      node.vx = 0;
      node.vy = 0;
      node.x = Math.min(Math.max(node.x, node.r), frame.width - node.r);
      node.y = Math.min(Math.max(node.y, node.r), frame.height - node.r);
    }
  };

  const settle: LayoutEngine['settle'] = (
    nodes,
    links,
    ticks,
    frame = FRAME,
    breathing = 1,
  ) => {
    for (let tick = 0; tick < ticks; tick += 1) {
      step(nodes, links, Math.max(0.05, 1 - tick / ticks), frame, breathing);
    }
  };

  return { step, settle };
};
