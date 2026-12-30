import { settle, step } from '../../force-layout';
import type { LayoutEngine } from '../../ports/layout';

export const customLayoutEngine: LayoutEngine = {
  step: (nodes, links, heat, frame, breathing) =>
    step(nodes, links, heat, frame, breathing),
  settle: (nodes, links, ticks, frame, breathing) =>
    settle(nodes, links, ticks, frame, breathing),
};
