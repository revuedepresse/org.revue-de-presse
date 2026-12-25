<template>
    <section class="rdp-slopegraph-grid" aria-labelledby="year-review-grid"   ><h2 class="rdp-slopegraph-grid__heading" id="year-review-grid"   >{{heading}}</h2><p class="rdp-slopegraph-grid__note"   >{{note}}</p><div class="rdp-slopegraph-grid__cells"   ><template :key="index" v-for="(cell, index) in cells">
      <figure class="rdp-slopegraph" role="group" :aria-labelledby="`${cell.figureId}-caption`" :aria-current="cell.current ? 'true' : undefined" :data-collected="cell.collected ? 'true' : 'false'"  ><figcaption class="rdp-slopegraph__caption" :id="`${cell.figureId}-caption`"  >{{cell.title}}</figcaption>
  <template v-if="cell.collected">
    <p class="rdp-slopegraph__churn"   >{{cell.churn}}</p>
<p class="rdp-slopegraph__window"   >{{cell.window}}</p>
<div class="rdp-slopegraph__plot"   ><svg class="rdp-slopegraph__svg" preserveAspectRatio="none" aria-hidden="true" focusable="false" :viewBox="`0 0 ${cell.width} ${cell.height}`"  ><line class="rdp-slopegraph__spine" x1="0" y1="0" x2="0" :y2="cell.height"  ></line><line class="rdp-slopegraph__spine" y1="0" :x1="cell.width" :x2="cell.width" :y2="cell.height"  ></line><template :key="index" v-for="(slope, index) in cell.slopes">
      <line class="rdp-slopegraph__slope" vector-effect="non-scaling-stroke" :data-emphasis="slope.emphasis" :data-direction="slope.direction" :x1="slope.x1" :y1="slope.y1" :x2="slope.x2" :y2="slope.y2"  ><title    >{{slope.label}}</title></line>
    </template><template :key="index" v-for="(mark, index) in cell.marks">
      <line class="rdp-slopegraph__mark" vector-effect="non-scaling-stroke" :data-status="mark.status" :x1="mark.x" :y1="mark.y - 1" :x2="mark.x" :y2="mark.y + 1"  ><title    >{{mark.label}}</title></line>
    </template></svg></div>
<ul class="rdp-slopegraph__movers"   ><template :key="index" v-for="(mover, index) in cell.movers">
      <li class="rdp-slopegraph__mover" :data-direction="mover.direction"  ><span aria-hidden="true"   >
  <template v-if="mover.direction === 'climbed'">
    ↑
  </template>

      <template v-else>
        ↓
      </template>
  </span>{{mover.label}}<span class="rdp-slopegraph__mover-value"   >{{mover.movement}}</span></li>
    </template></ul>
<ol class="rdp-slopegraph__spine-labels"   ><template :key="index" v-for="(spine, index) in spines">
      <li    >{{spine.label}}</li>
    </template></ol>
  </template>


  <template v-if="!cell.collected">
    <p class="rdp-slopegraph__absent"   >{{cell.note}}</p>
  </template>


  <template v-if="cell.collected">
    <div class="rdp-slopegraph__table-scroll"   ><table class="rdp-slopegraph__table"   ><caption class="rdp-slopegraph__table-caption"   >{{cell.title}}</caption><thead    ><tr    ><th scope="col"   >{{rowHeading}}</th><th scope="col"   >{{valueHeading}}</th></tr></thead><tbody    ><template :key="index" v-for="(row, index) in cell.rows">
      <tr    ><th scope="row"   >{{row.label}}</th><td    >{{row.value}}</td></tr>
    </template></tbody></table></div>
  </template>

  </figure>
    </template></div></section>
  </template>


  <script setup lang='ts'>








    // Two years of rankings, read across every list and every ranking at once.
//
// One cell per (list, ranking). Each is a slopegraph: the earlier year's ranks
// on the left spine, the later year's on the right, one line per outlet. Rank
// is the same quantity in both years, so both spines are one axis and a line's
// slope is the movement itself. Read across the grid, the question stops being
// "who led" and becomes "does the answer depend on the list, or on which
// ranking we asked for".
//
// Colour carries the sign of the change and nothing else — a diverging pair
// with a gray midpoint — so the figure holds three hues whether it draws ten
// outlets or fifty. Identity is never colour's job here: the movers are named
// in text beside the drawing, and the table names everyone.
//
// Like ChartFigure, the drawing is aria-hidden decoration over geometry that
// arrived computed, and the table is the representation that must be right.

type Spine = {
label: string;
}
// Two years of rankings, read across every list and every ranking at once.
//
// One cell per (list, ranking). Each is a slopegraph: the earlier year's ranks
// on the left spine, the later year's on the right, one line per outlet. Rank
// is the same quantity in both years, so both spines are one axis and a line's
// slope is the movement itself. Read across the grid, the question stops being
// "who led" and becomes "does the answer depend on the list, or on which
// ranking we asked for".
//
// Colour carries the sign of the change and nothing else — a diverging pair
// with a gray midpoint — so the figure holds three hues whether it draws ten
// outlets or fifty. Identity is never colour's job here: the movers are named
// in text beside the drawing, and the table names everyone.
//
// Like ChartFigure, the drawing is aria-hidden decoration over geometry that
// arrived computed, and the table is the representation that must be right.

type Slope = {
label: string;
direction: 'climbed' | 'fell' | 'flat';
emphasis: 'mover' | 'context';
x1: number;
y1: number;
x2: number;
y2: number;
}
// Two years of rankings, read across every list and every ranking at once.
//
// One cell per (list, ranking). Each is a slopegraph: the earlier year's ranks
// on the left spine, the later year's on the right, one line per outlet. Rank
// is the same quantity in both years, so both spines are one axis and a line's
// slope is the movement itself. Read across the grid, the question stops being
// "who led" and becomes "does the answer depend on the list, or on which
// ranking we asked for".
//
// Colour carries the sign of the change and nothing else — a diverging pair
// with a gray midpoint — so the figure holds three hues whether it draws ten
// outlets or fifty. Identity is never colour's job here: the movers are named
// in text beside the drawing, and the table names everyone.
//
// Like ChartFigure, the drawing is aria-hidden decoration over geometry that
// arrived computed, and the table is the representation that must be right.

type Mark = {
label: string;
status: 'entered' | 'left';
x: number;
y: number;
}
// Two years of rankings, read across every list and every ranking at once.
//
// One cell per (list, ranking). Each is a slopegraph: the earlier year's ranks
// on the left spine, the later year's on the right, one line per outlet. Rank
// is the same quantity in both years, so both spines are one axis and a line's
// slope is the movement itself. Read across the grid, the question stops being
// "who led" and becomes "does the answer depend on the list, or on which
// ranking we asked for".
//
// Colour carries the sign of the change and nothing else — a diverging pair
// with a gray midpoint — so the figure holds three hues whether it draws ten
// outlets or fifty. Identity is never colour's job here: the movers are named
// in text beside the drawing, and the table names everyone.
//
// Like ChartFigure, the drawing is aria-hidden decoration over geometry that
// arrived computed, and the table is the representation that must be right.

type Mover = {
label: string;
movement: string;
direction: 'climbed' | 'fell';
}
// Two years of rankings, read across every list and every ranking at once.
//
// One cell per (list, ranking). Each is a slopegraph: the earlier year's ranks
// on the left spine, the later year's on the right, one line per outlet. Rank
// is the same quantity in both years, so both spines are one axis and a line's
// slope is the movement itself. Read across the grid, the question stops being
// "who led" and becomes "does the answer depend on the list, or on which
// ranking we asked for".
//
// Colour carries the sign of the change and nothing else — a diverging pair
// with a gray midpoint — so the figure holds three hues whether it draws ten
// outlets or fifty. Identity is never colour's job here: the movers are named
// in text beside the drawing, and the table names everyone.
//
// Like ChartFigure, the drawing is aria-hidden decoration over geometry that
// arrived computed, and the table is the representation that must be right.

type Row = {
label: string;
value: string;
}
// Two years of rankings, read across every list and every ranking at once.
//
// One cell per (list, ranking). Each is a slopegraph: the earlier year's ranks
// on the left spine, the later year's on the right, one line per outlet. Rank
// is the same quantity in both years, so both spines are one axis and a line's
// slope is the movement itself. Read across the grid, the question stops being
// "who led" and becomes "does the answer depend on the list, or on which
// ranking we asked for".
//
// Colour carries the sign of the change and nothing else — a diverging pair
// with a gray midpoint — so the figure holds three hues whether it draws ten
// outlets or fifty. Identity is never colour's job here: the movers are named
// in text beside the drawing, and the table names everyone.
//
// Like ChartFigure, the drawing is aria-hidden decoration over geometry that
// arrived computed, and the table is the representation that must be right.

type Cell = {
figureId: string;
title: string;
collected: boolean;
current: boolean;
note?: string;
churn?: string;
window?: string;
width: number;
height: number;
slopes: Slope[];
marks: Mark[];
movers: Mover[];
rows: Row[];
}
// Two years of rankings, read across every list and every ranking at once.
//
// One cell per (list, ranking). Each is a slopegraph: the earlier year's ranks
// on the left spine, the later year's on the right, one line per outlet. Rank
// is the same quantity in both years, so both spines are one axis and a line's
// slope is the movement itself. Read across the grid, the question stops being
// "who led" and becomes "does the answer depend on the list, or on which
// ranking we asked for".
//
// Colour carries the sign of the change and nothing else — a diverging pair
// with a gray midpoint — so the figure holds three hues whether it draws ten
// outlets or fifty. Identity is never colour's job here: the movers are named
// in text beside the drawing, and the table names everyone.
//
// Like ChartFigure, the drawing is aria-hidden decoration over geometry that
// arrived computed, and the table is the representation that must be right.

export type SlopegraphGridProps = {
heading: string;
note: string;
spines: Spine[];
cells: Cell[];
rowHeading: string;
valueHeading: string;
}

    const props = defineProps<SlopegraphGridProps>()
  </script>