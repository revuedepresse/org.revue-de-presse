<template>
  <article class="rdp-document rdp-year-review">
    <h1 class="rdp-year-review__title">{{ year }} — {{ listLabel }}</h1>
    <p class="rdp-year-review__intro">{{ intro }}</p>
    <section
      class="rdp-year-review__coverage"
      aria-labelledby="year-review-coverage"
    >
      <h2 class="rdp-year-review__heading" id="year-review-coverage">
        Couverture
      </h2>
      <dl class="rdp-year-review__facts">
        <template :key="index" v-for="(fact, index) in coverage">
          <div class="rdp-year-review__fact">
            <dt>{{ fact.label }}</dt>
            <dd>{{ fact.value }}</dd>
          </div>
        </template>
      </dl>
    </section>
    <section
      class="rdp-year-review__charts"
      aria-labelledby="year-review-charts"
    >
      <h2 class="rdp-year-review__heading" id="year-review-charts">Palmarès</h2>
      <OutletStandings
        :figureId="standings.figureId"
        :caption="standings.caption"
        :note="standings.note"
        :rowHeading="standings.rowHeading"
        :valueHeading="standings.valueHeading"
        :trendHeading="standings.trendHeading"
        :sparkWidth="standings.sparkWidth"
        :sparkHeight="standings.sparkHeight"
        :meters="standings.meters"
        :rows="standings.rows"
      ></OutletStandings>
    </section>
    <section class="rdp-year-review__constellation" v-if="!!constellation">
      <Constellation
        :figureId="constellation.figureId"
        :heading="constellation.heading"
        :note="constellation.note"
        :years="constellation.years"
        :width="constellation.width"
        :height="constellation.height"
        :nodes="constellation.nodes"
        :edges="constellation.edges"
        :rowHeading="constellation.rowHeading"
        :valueHeading="constellation.valueHeading"
        :neighboursHeading="constellation.neighboursHeading"
        :rows="constellation.rows"
        :absent="constellation.absent"
      ></Constellation>
    </section>
    <template v-if="!!grid">
      <SlopegraphGrid
        :heading="grid?.heading ?? ''"
        :note="grid?.note ?? ''"
        :spines="grid?.spines ?? []"
        :rowHeading="grid?.rowHeading ?? ''"
        :valueHeading="grid?.valueHeading ?? ''"
        :cells="grid?.cells ?? []"
      ></SlopegraphGrid>
    </template>

    <section
      class="rdp-year-review__rhythm"
      aria-labelledby="year-review-rhythm"
    >
      <h2 class="rdp-year-review__heading" id="year-review-rhythm">Rythme</h2>
      <template :key="index" v-for="(chart, index) in charts">
        <ChartFigure
          :figureId="chart.figureId"
          :caption="chart.caption"
          :rowHeading="chart.rowHeading"
          :valueHeading="chart.valueHeading"
          :rows="chart.rows"
          :width="chart.width"
          :height="chart.height"
          :bars="chart.bars"
          :series="chart.series"
          :ticks="chart.ticks"
        ></ChartFigure>
      </template>
    </section>
    
  </article>
</template>

<script setup lang="ts">
import ChartFigure from "./ChartFigure.vue";
import SlopegraphGrid from "./SlopegraphGrid.vue";
import OutletStandings from "./OutletStandings.vue";
import Constellation from "./Constellation.vue";

// The year review, as a page.
//
// Everything here arrives shaped: headings, prose, chart geometry and table
// rows. The page owns no aggregation and no scales, so the numbers a reader
// sees are the numbers a unit test asserts, with no DOM in between and no
// chart library in the bundle.

type Bar = {
  label: string;
  value: string;
  x: number;
  y: number;
  width: number;
  height: number;
};
// The year review, as a page.
//
// Everything here arrives shaped: headings, prose, chart geometry and table
// rows. The page owns no aggregation and no scales, so the numbers a reader
// sees are the numbers a unit test asserts, with no DOM in between and no
// chart library in the bundle.

type Series = {
  label: string;
  path: string;
};
// The year review, as a page.
//
// Everything here arrives shaped: headings, prose, chart geometry and table
// rows. The page owns no aggregation and no scales, so the numbers a reader
// sees are the numbers a unit test asserts, with no DOM in between and no
// chart library in the bundle.

type AxisTick = {
  label: string;
  position: number;
};
// The year review, as a page.
//
// Everything here arrives shaped: headings, prose, chart geometry and table
// rows. The page owns no aggregation and no scales, so the numbers a reader
// sees are the numbers a unit test asserts, with no DOM in between and no
// chart library in the bundle.

type Row = {
  label: string;
  value: string;
};
// The year review, as a page.
//
// Everything here arrives shaped: headings, prose, chart geometry and table
// rows. The page owns no aggregation and no scales, so the numbers a reader
// sees are the numbers a unit test asserts, with no DOM in between and no
// chart library in the bundle.

type GridCell = {
  figureId: string;
  title: string;
  collected: boolean;
  current: boolean;
  note?: string;
  churn?: string;
  width: number;
  height: number;
  slopes: {
    label: string;
    direction: "climbed" | "fell" | "flat";
    emphasis: "mover" | "context";
    x1: number;
    y1: number;
    x2: number;
    y2: number;
  }[];
  marks: {
    label: string;
    status: "entered" | "left";
    x: number;
    y: number;
  }[];
  movers: {
    label: string;
    movement: string;
    direction: "climbed" | "fell";
  }[];
  rows: Row[];
};
// The year review, as a page.
//
// Everything here arrives shaped: headings, prose, chart geometry and table
// rows. The page owns no aggregation and no scales, so the numbers a reader
// sees are the numbers a unit test asserts, with no DOM in between and no
// chart library in the bundle.

type ChartSpec = {
  figureId: string;
  caption: string;
  rowHeading: string;
  valueHeading: string;
  rows: Row[];
  width: number;
  height: number;
  bars?: Bar[];
  series?: Series[];
  ticks?: AxisTick[];
};
// The year review, as a page.
//
// Everything here arrives shaped: headings, prose, chart geometry and table
// rows. The page owns no aggregation and no scales, so the numbers a reader
// sees are the numbers a unit test asserts, with no DOM in between and no
// chart library in the bundle.

type Meter = {
  label: string;
  value: string;
  share: number;
};
// The year review, as a page.
//
// Everything here arrives shaped: headings, prose, chart geometry and table
// rows. The page owns no aggregation and no scales, so the numbers a reader
// sees are the numbers a unit test asserts, with no DOM in between and no
// chart library in the bundle.

type StandingRow = {
  label: string;
  value: string;
  share: number;
  trendPath: string;
  trendLabel: string;
};
// The year review, as a page.
//
// Everything here arrives shaped: headings, prose, chart geometry and table
// rows. The page owns no aggregation and no scales, so the numbers a reader
// sees are the numbers a unit test asserts, with no DOM in between and no
// chart library in the bundle.

export type YearReviewPageProps = {
  year: number;
  listLabel: string;
  intro: string;
  coverage: Row[];
  standings: {
    figureId: string;
    caption: string;
    note: string;
    rowHeading: string;
    valueHeading: string;
    trendHeading: string;
    sparkWidth: number;
    sparkHeight: number;
    meters: Meter[];
    rows: StandingRow[];
  };
  charts: ChartSpec[];
  // The cross-cut: both years read across every list and every ranking. It
  // replaces the single comparison table this page used to carry, whose rows
  // are now the page's own cell of the grid — printing both would print the
  // same ranks twice.
  constellation?: {
    figureId: string;
    heading: string;
    note: string;
    years: string[];
    width: number;
    height: number;
    nodes: {
      handle: string;
      x: number;
      y: number;
      r: number;
      inYear: [boolean, boolean];
      appearances: [string, string];
    }[];
    edges: {
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      weight: number;
      inYear: [boolean, boolean];
    }[];
    rowHeading: string;
    valueHeading: string;
    neighboursHeading: string;
    rows: { label: string; value: string; neighbours: string }[];
    absent?: string;
  };
  grid?: {
    heading: string;
    note: string;
    spines: {
      label: string;
    }[];
    rowHeading: string;
    valueHeading: string;
    cells: GridCell[];
  };
};

const props = defineProps<YearReviewPageProps>();
</script>