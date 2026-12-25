<template>
    <figure class="rdp-standings" role="group" :aria-labelledby="`${figureId}-caption`"  ><figcaption class="rdp-standings__caption" :id="`${figureId}-caption`"  >{{caption}}</figcaption><p class="rdp-standings__note"   >{{note}}</p><ol class="rdp-standings__meters"   ><template :key="index" v-for="(meter, index) in meters">
      <li class="rdp-standings__meter"   ><span class="rdp-standings__meter-name"   >{{meter.label}}</span><span class="rdp-standings__meter-track" aria-hidden="true"   ><span class="rdp-standings__meter-fill" :style="{
width: `${Math.round(meter.share * 1000) / 10}%`
}"  ></span></span><span class="rdp-standings__meter-value"   >{{meter.value}}</span></li>
    </template></ol><div class="rdp-standings__table-scroll"   ><table class="rdp-standings__table"   ><caption class="rdp-standings__table-caption"   >{{caption}}</caption><thead    ><tr    ><th scope="col"   >{{rowHeading}}</th><th scope="col"   >{{valueHeading}}</th><th scope="col"   >{{trendHeading}}</th></tr></thead><tbody    ><template :key="index" v-for="(row, index) in rows">
      <tr    ><th scope="row"   >{{row.label}}</th><td class="rdp-standings__cell-value"   >{{row.value}}</td><td class="rdp-standings__cell-trend"   ><svg class="rdp-standings__spark" preserveAspectRatio="none" aria-hidden="true" focusable="false" :viewBox="`0 0 ${sparkWidth} ${sparkHeight}`"  ><path vector-effect="non-scaling-stroke" :d="row.trendPath"  ></path></svg><span class="rdp-standings__spark-label"   >{{row.trendLabel}}</span></td></tr>
    </template></tbody></table></div></figure>
  </template>


  <script setup lang='ts'>








    // The year's standings: the leaders as named bars, then every outlet.
//
// This replaced two figures. One was a column chart of twelve bars with no
// labels of any kind — on real data the first five outlets sit within eleven
// appearances of each other, so it rendered as a row of identical slabs you
// could not name. The other was twelve same-coloured lines in one box.
//
// A meter list answers the first: a name, a bar and a figure per row, bars
// aligned on one baseline, nothing to read against an axis. It is plain HTML,
// so the names are selectable text that wraps, and no viewBox stretches them.
//
// The twelve lines became one sparkline per table row, beside the name each
// belongs to. All share a scale, stated in the note, and each carries its
// range in words for a reader who is not looking at the shape.

type Meter = {
label: string;
value: string;
share: number;
}
// The year's standings: the leaders as named bars, then every outlet.
//
// This replaced two figures. One was a column chart of twelve bars with no
// labels of any kind — on real data the first five outlets sit within eleven
// appearances of each other, so it rendered as a row of identical slabs you
// could not name. The other was twelve same-coloured lines in one box.
//
// A meter list answers the first: a name, a bar and a figure per row, bars
// aligned on one baseline, nothing to read against an axis. It is plain HTML,
// so the names are selectable text that wraps, and no viewBox stretches them.
//
// The twelve lines became one sparkline per table row, beside the name each
// belongs to. All share a scale, stated in the note, and each carries its
// range in words for a reader who is not looking at the shape.

type Row = {
label: string;
value: string;
share: number;
trendPath: string;
trendLabel: string;
}
// The year's standings: the leaders as named bars, then every outlet.
//
// This replaced two figures. One was a column chart of twelve bars with no
// labels of any kind — on real data the first five outlets sit within eleven
// appearances of each other, so it rendered as a row of identical slabs you
// could not name. The other was twelve same-coloured lines in one box.
//
// A meter list answers the first: a name, a bar and a figure per row, bars
// aligned on one baseline, nothing to read against an axis. It is plain HTML,
// so the names are selectable text that wraps, and no viewBox stretches them.
//
// The twelve lines became one sparkline per table row, beside the name each
// belongs to. All share a scale, stated in the note, and each carries its
// range in words for a reader who is not looking at the shape.

export type OutletStandingsProps = {
figureId: string;
caption: string;
note: string;
rowHeading: string;
valueHeading: string;
trendHeading: string;
sparkWidth: number;
sparkHeight: number;
meters: Meter[];
rows: Row[];
}

    const props = defineProps<OutletStandingsProps>()
  </script>