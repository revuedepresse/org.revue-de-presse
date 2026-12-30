// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import TopicMapPlot from '../../src/components/TopicMapPlot.vue';
import type { LayoutEngine } from '../../src/utils/ports/layout';

const props = {
  figureId: 'carte',
  caption: 'Carte des sujets',
  articles: 2,
  regions: 2,
  dots: [
    { id: 0, label: 'gaza', cx: 30, cy: 30, r: 5, articles: 1 },
    { id: 1, label: 'grève', cx: 70, cy: 70, r: 4, articles: 1 },
  ],
  links: [],
};

const reducedMotion = (): void => {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: vi.fn().mockReturnValue({ matches: true }),
  });
};

describe('TopicMapPlot — the injected layout engine', () => {
  it('runs the simulation through the engine it is given', () => {
    reducedMotion();
    const step = vi.fn();
    const engine: LayoutEngine = { step, settle: vi.fn() };

    mount(TopicMapPlot, { props: { ...props, engine } });

    expect(step).toHaveBeenCalled();
    expect(step.mock.calls[0]?.[0]).toHaveLength(2);
  });

  it('lays the drawing out again when the engine changes', async () => {
    reducedMotion();
    const first: LayoutEngine = { step: vi.fn(), settle: vi.fn() };
    const second = vi.fn();
    const page = mount(TopicMapPlot, { props: { ...props, engine: first } });

    await page.setProps({ engine: { step: second, settle: vi.fn() } });

    expect(second).toHaveBeenCalled();
  });
});
