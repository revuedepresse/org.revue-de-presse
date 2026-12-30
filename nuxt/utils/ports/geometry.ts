import type { OutletMovement } from '../year-review-comparison';

export type AxisTick = { value: number; position: number; label: string };

export type Bar = {
  label: string;
  value: number;
  x: number;
  y: number;
  width: number;
  height: number;
};

export type BarChartGeometry = {
  width: number;
  height: number;
  bars: Bar[];
  ticks: AxisTick[];
};

export type LineSeries = { label: string; path: string };

export type LineChartGeometry = {
  width: number;
  height: number;
  series: LineSeries[];
  ticks: AxisTick[];
};

export type SlopeEndpoint = { rank: number; x: number; y: number };

export type SlopeLine = {
  label: string;
  status: OutletMovement['status'];
  // Only for an outlet present in both years: the sign of its movement, which
  // is what the figure colours by.
  direction?: 'climbed' | 'fell' | 'flat';
  movement?: number;
  before?: SlopeEndpoint;
  after?: SlopeEndpoint;
};

export type SlopegraphGeometry = {
  width: number;
  height: number;
  lines: SlopeLine[];
  // The deepest rank either year reaches, and so the axis both are drawn on.
  maxRank: number;
};

export type SparklineGeometry = { path: string; width: number; height: number };

export type BarChartInput = {
  points: { label: string; value: number }[];
  width: number;
  height: number;
};

export type LineChartInput = {
  series: { label: string; values: number[] }[];
  width: number;
  height: number;
};

export type SlopegraphInput = {
  movements: OutletMovement[];
  width: number;
  height: number;
};

export type SparklineInput = {
  values: number[];
  max: number;
  width: number;
  height: number;
};

export interface ChartGeometry {
  barChartGeometry(options: BarChartInput): BarChartGeometry;
  lineChartGeometry(options: LineChartInput): LineChartGeometry;
  slopegraphGeometry(options: SlopegraphInput): SlopegraphGeometry;
  sparklineGeometry(options: SparklineInput): SparklineGeometry;
}
