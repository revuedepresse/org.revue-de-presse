// Solves where each medium sits, once, at build time.
//
// d3-force is a devDependency: this runs in the generator and its output is a
// list of coordinates in the artifact, so the design system ships no chart
// code. Same arrangement as d3-scale and d3-shape.

import {
  forceCenter,
  forceCollide,
  forceLink,
  forceManyBody,
  forceSimulation,
  type SimulationLinkDatum,
  type SimulationNodeDatum,
} from 'd3-force';
import type { ConstellationEdge } from './year-review-constellation';

export type Placed = { handle: string; x: number; y: number };

type Node = SimulationNodeDatum & { handle: string };

type Link = SimulationLinkDatum<Node> & { weight: number };

const TICKS = 400;

export const NODE_RADIUS = 26;

// d3 seeds unplaced nodes with its own phyllotaxis and jiggles ties with
// Math.random, so positions are seeded here instead: the artifact is committed
// and a layout that moved on every regeneration would churn the diff.
const seedFrom = (handle: string, index: number, width: number, height: number): Node => {
  let hash = 2166136261;
  for (let i = 0; i < handle.length; i += 1) {
    hash ^= handle.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const angle = ((hash >>> 0) % 3600) / 3600 * Math.PI * 2;
  const radius = (((hash >>> 8) % 1000) / 1000) * 0.4 + 0.1;
  return {
    handle,
    index,
    x: width / 2 + Math.cos(angle) * radius * width,
    y: height / 2 + Math.sin(angle) * radius * height,
    vx: 0,
    vy: 0,
  };
};

const clamp = (value: number, max: number): number =>
  Math.min(Math.max(value, NODE_RADIUS), max - NODE_RADIUS);

export const anchoredLayout = ({
  handles,
  edges,
  width,
  height,
}: {
  handles: string[];
  edges: ConstellationEdge[];
  width: number;
  height: number;
}): Placed[] => {
  if (handles.length === 0) return [];

  const known = new Set(handles);
  const nodes = handles.map((handle, index) => seedFrom(handle, index, width, height));
  const links: Link[] = edges
    .filter((edge) => known.has(edge.a) && known.has(edge.b))
    .map((edge) => ({ source: edge.a, target: edge.b, ...edge }));

  const simulation = forceSimulation(nodes)
    .force(
      'link',
      forceLink<Node, Link>(links)
        .id((node) => node.handle)
        .distance((link) => 140 - 60 * link.weight)
        .strength(0.6),
    )
    .force('charge', forceManyBody<Node>().strength(-280))
    .force('center', forceCenter(width / 2, height / 2))
    .force('collide', forceCollide<Node>(NODE_RADIUS))
    .stop();

  simulation.tick(TICKS);

  return nodes.map((node) => ({
    handle: node.handle,
    x: Math.round(clamp(node.x ?? width / 2, width) * 100) / 100,
    y: Math.round(clamp(node.y ?? height / 2, height) * 100) / 100,
  }));
};
