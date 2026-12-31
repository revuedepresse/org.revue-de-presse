<template>
  <figure
    class="rdp-chart"
    role="group"
    :aria-labelledby="`${figureId}-caption`"
  >
    <figcaption class="rdp-chart__caption" :id="`${figureId}-caption`">
      {{ caption }}
    </figcaption>
    <template v-if="hasDrawing">
      <svg
        class="rdp-chart__plot"
        preserveAspectRatio="xMidYMid meet"
        aria-hidden="true"
        focusable="false"
        :viewBox="viewBox"
      >
        <defs>
          <pattern
            width="4"
            height="4"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
            :id="`${figureId}-hatch`"
          >
            <rect width="4" height="4" class="rdp-chart__hatch-ground"></rect>
            <line
              x1="0"
              y1="0"
              x2="0"
              y2="4"
              class="rdp-chart__hatch-line"
            ></line>
          </pattern>
        </defs>
        <template :key="index" v-for="(tick, index) in ticks">
          <line
            class="rdp-chart__gridline"
            x1="0"
            :x2="width"
            :y1="tick.position"
            :y2="tick.position"
          ></line>
        </template>
        <template :key="index" v-for="(bar, index) in bars">
          <rect
            class="rdp-chart__bar"
            :x="bar.x"
            :y="bar.y"
            :width="bar.width"
            :height="bar.height"
            :fill="index % 2 === 1 ? hatchFill : undefined"
          ></rect>
        </template>
        <template :key="index" v-for="(line, index) in series">
          <path class="rdp-chart__line" :d="line.path"></path>
        </template>
      </svg>
    </template>

    <table class="rdp-chart__table">
      <caption class="rdp-chart__table-caption">
        {{
          caption
        }}
      </caption>
      <thead>
        <tr>
          <th scope="col">{{ rowHeading }}</th>
          <th scope="col">{{ valueHeading }}</th>
        </tr>
      </thead>
      <tbody>
        <template :key="index" v-for="(row, index) in rows">
          <tr>
            <th scope="row">{{ row.label }}</th>
            <td>{{ row.value }}</td>
          </tr>
        </template>
      </tbody>
    </table>
    
  </figure>
</template>

<script setup lang="ts">
import { computed } from "vue";

// A chart and the table of the same numbers, under one caption.
//
// The drawing is decoration: it carries aria-hidden, because a screen reader
// handed a bar chart's geometry learns nothing from it. The table is the
// accessible representation, and it is always rendered - not behind a
// disclosure, not display:none - so the numbers are reachable by keyboard,
// by search, and by anyone who finds a chart harder to read than a column.
//
// All geometry arrives computed. This component owns no scales and no maths,
// so the same numbers drawn here can be asserted in a unit test without a DOM.

type Bar = {
  label: string;
  value: string;
  x: number;
  y: number;
  width: number;
  height: number;
};
// A chart and the table of the same numbers, under one caption.
//
// The drawing is decoration: it carries aria-hidden, because a screen reader
// handed a bar chart's geometry learns nothing from it. The table is the
// accessible representation, and it is always rendered - not behind a
// disclosure, not display:none - so the numbers are reachable by keyboard,
// by search, and by anyone who finds a chart harder to read than a column.
//
// All geometry arrives computed. This component owns no scales and no maths,
// so the same numbers drawn here can be asserted in a unit test without a DOM.

type Series = {
  label: string;
  path: string;
};
// A chart and the table of the same numbers, under one caption.
//
// The drawing is decoration: it carries aria-hidden, because a screen reader
// handed a bar chart's geometry learns nothing from it. The table is the
// accessible representation, and it is always rendered - not behind a
// disclosure, not display:none - so the numbers are reachable by keyboard,
// by search, and by anyone who finds a chart harder to read than a column.
//
// All geometry arrives computed. This component owns no scales and no maths,
// so the same numbers drawn here can be asserted in a unit test without a DOM.

type AxisTick = {
  label: string;
  position: number;
};
// A chart and the table of the same numbers, under one caption.
//
// The drawing is decoration: it carries aria-hidden, because a screen reader
// handed a bar chart's geometry learns nothing from it. The table is the
// accessible representation, and it is always rendered - not behind a
// disclosure, not display:none - so the numbers are reachable by keyboard,
// by search, and by anyone who finds a chart harder to read than a column.
//
// All geometry arrives computed. This component owns no scales and no maths,
// so the same numbers drawn here can be asserted in a unit test without a DOM.

type Row = {
  label: string;
  value: string;
};
// A chart and the table of the same numbers, under one caption.
//
// The drawing is decoration: it carries aria-hidden, because a screen reader
// handed a bar chart's geometry learns nothing from it. The table is the
// accessible representation, and it is always rendered - not behind a
// disclosure, not display:none - so the numbers are reachable by keyboard,
// by search, and by anyone who finds a chart harder to read than a column.
//
// All geometry arrives computed. This component owns no scales and no maths,
// so the same numbers drawn here can be asserted in a unit test without a DOM.

type ChartFigureProps = {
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

const props = defineProps<ChartFigureProps>();

const bars = computed(() => {
  return props.bars ?? [];
});
const series = computed(() => {
  return props.series ?? [];
});
const ticks = computed(() => {
  return props.ticks ?? [];
});
const hasDrawing = computed(() => {
  return (props.bars ?? []).length > 0 || (props.series ?? []).length > 0;
});
const viewBox = computed(() => {
  return `0 0 ${props.width} ${props.height}`;
});
const hatchFill = computed(() => {
  return `url(#${props.figureId}-hatch)`;
});
</script>