import { scaleBand, scaleLinear } from 'd3-scale';
import { line } from 'd3-shape';
import type {
  AxisTick,
  Bar,
  ChartGeometry,
  SlopeLine,
} from '../../ports/geometry';

const round = (n: number): number =>
  Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;

const safeMax = (values: number[]): number => {
  const max = values.reduce((m, n) => (Number.isFinite(n) && n > m ? n : m), 0);
  return max > 0 ? max : 0;
};

const ticksFor = (max: number, height: number, count = 4): AxisTick[] => {
  if (max <= 0) return [{ value: 0, position: round(height), label: '0' }];
  const scale = scaleLinear().domain([0, max]).range([height, 0]);
  return scale.ticks(count).map((value) => ({
    value,
    position: round(scale(value)),
    label: String(value),
  }));
};

const directionOf = (movement: number): SlopeLine['direction'] =>
  movement > 0 ? 'climbed' : movement < 0 ? 'fell' : 'flat';

export const d3ChartGeometry: ChartGeometry = {
  barChartGeometry: ({ points, width, height }) => {
    if (points.length === 0) {
      return { width, height, bars: [], ticks: ticksFor(0, height) };
    }

    const max = safeMax(points.map((point) => point.value));
    const x = scaleBand<string>()
      .domain(points.map((_, index) => String(index)))
      .range([0, width])
      .padding(0.2);
    const bandwidth = x.bandwidth();
    const bars: Bar[] = points.map((point, index) => {
      const value = Number.isFinite(point.value) ? point.value : 0;
      const barHeight = max > 0 ? (value / max) * height : 0;
      return {
        label: point.label,
        value,
        x: round(x(String(index)) ?? 0),
        y: round(height - barHeight),
        width: round(bandwidth),
        height: round(barHeight),
      };
    });
    return { width, height, bars, ticks: ticksFor(max, height) };
  },

  lineChartGeometry: ({ series, width, height }) => {
    if (series.length === 0) {
      return { width, height, series: [], ticks: ticksFor(0, height) };
    }

    const max = safeMax(series.flatMap((entry) => entry.values));
    const longest = series.reduce((n, entry) => Math.max(n, entry.values.length), 0);
    const stepCount = Math.max(longest - 1, 1);
    const x = scaleLinear().domain([0, stepCount]).range([0, width]);
    const y = scaleLinear().domain([0, max > 0 ? max : 1]).range([height, 0]);
    const toPath = line<number>()
      .x((_, index) => round(x(index)))
      .y((value) => round(max > 0 ? y(value) : height));

    return {
      width,
      height,
      series: series.map((entry) => ({
        label: entry.label,
        path: toPath(entry.values) ?? '',
      })),
      ticks: ticksFor(max, height),
    };
  },

  slopegraphGeometry: ({ movements, width, height }) => {
    const ranks = movements.flatMap((movement) =>
      [movement.rankBefore, movement.rankAfter].filter(
        (rank): rank is number => typeof rank === 'number',
      ),
    );
    const maxRank = ranks.reduce((max, rank) => (rank > max ? rank : max), 0);
    if (maxRank === 0) return { width, height, lines: [], maxRank: 0 };

    const x = scaleLinear().domain([0, 1]).range([0, width]);
    const y = scaleLinear()
      .domain([1, Math.max(maxRank, 2)])
      .range([0, height]);
    const lines: SlopeLine[] = movements.map((movement) => {
      const result: SlopeLine = { label: movement.handle, status: movement.status };
      if (movement.rankBefore !== undefined) {
        result.before = {
          rank: movement.rankBefore,
          x: round(x(0)),
          y: round(y(movement.rankBefore)),
        };
      }
      if (movement.rankAfter !== undefined) {
        result.after = {
          rank: movement.rankAfter,
          x: round(x(1)),
          y: round(y(movement.rankAfter)),
        };
      }
      if (movement.movement !== undefined) {
        result.movement = movement.movement;
        result.direction = directionOf(movement.movement);
      }
      return result;
    });
    return { width, height, lines, maxRank };
  },

  sparklineGeometry: ({ values, max, width, height }) => {
    if (values.length === 0) return { path: '', width, height };

    const y = scaleLinear()
      .domain([0, max > 0 ? max : 1])
      .range([height, 0]);
    const yOf = (value: number): number => round(max > 0 ? y(value) : height);
    if (values.length === 1) {
      const x = scaleLinear().domain([0, 1]).range([0, width]);
      const only = values[0] ?? 0;
      const path = line<number>()
        .x((_, index) => round(x(index)))
        .y(() => yOf(only))([only, only]);
      return { path: path ?? '', width, height };
    }

    const x = scaleLinear().domain([0, values.length - 1]).range([0, width]);
    const path = line<number>()
      .x((_, index) => round(x(index)))
      .y((value) => yOf(value))(values);
    return { path: path ?? '', width, height };
  },
};
