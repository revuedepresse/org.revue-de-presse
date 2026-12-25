<template>
  <figure class="rdp-constellation" role="group" :aria-labelledby="`${figureId}-caption`">
    <figcaption class="rdp-constellation__caption" :id="`${figureId}-caption`">
      {{ heading }}
    </figcaption>
    <p class="rdp-constellation__note">{{ note }}</p>

    <p class="rdp-constellation__absent" v-if="absent">{{ absent }}</p>

    <template v-else>
      <fieldset class="rdp-constellation__years">
        <legend class="rdp-constellation__years-legend">Année</legend>
        <label class="rdp-constellation__year" :key="label" v-for="(label, index) in years">
          <input
            type="radio"
            class="rdp-constellation__year-input"
            :name="`${figureId}-year`"
            :value="index"
            :checked="index === shown"
            @change="shown = index"
          />
          <span class="rdp-constellation__year-label">{{ label }}</span>
        </label>
      </fieldset>

      <svg
        class="rdp-constellation__plot"
        preserveAspectRatio="xMidYMid meet"
        aria-hidden="true"
        focusable="false"
        :viewBox="`0 0 ${width} ${height}`"
      >
        <line
          class="rdp-constellation__link"
          :key="`link-${index}`"
          v-for="(edge, index) in edges"
          :x1="edge.x1"
          :y1="edge.y1"
          :x2="edge.x2"
          :y2="edge.y2"
          :data-in-2025="String(edge.inYear[0])"
          :data-in-2026="String(edge.inYear[1])"
          :data-present="String(edge.inYear[shown] === true)"
        ></line>
        <circle
          class="rdp-constellation__node"
          :key="node.handle"
          v-for="node in nodes"
          :cx="node.x"
          :cy="node.y"
          :r="node.r"
          :data-in-2025="String(node.inYear[0])"
          :data-in-2026="String(node.inYear[1])"
          :data-present="String(node.inYear[shown] === true)"
          :data-handle="node.handle"
        ></circle>
      </svg>
    </template>

    <div class="rdp-constellation__status" aria-live="polite" role="status"></div>

    <table class="rdp-constellation__table" v-if="rows.length > 0">
      <caption class="rdp-constellation__table-caption">
        {{ heading }} — {{ years[0] }} / {{ years[1] }}
      </caption>
      <thead>
        <tr>
          <th scope="col">{{ rowHeading }}</th>
          <th scope="col">{{ valueHeading }}</th>
          <th scope="col">{{ neighboursHeading }}</th>
        </tr>
      </thead>
      <tbody>
        <tr :key="row.label" v-for="row in rows">
          <th scope="row">{{ row.label }}</th>
          <td>{{ row.value }}</td>
          <td>{{ row.neighbours }}</td>
        </tr>
      </tbody>
    </table>
  </figure>
</template>

<script setup lang="ts">
import { ref } from 'vue';

type ConstellationNode = {
  handle: string;
  x: number;
  y: number;
  r: number;
  inYear: [boolean, boolean];
  appearances: [string, string];
};

type ConstellationEdge = {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  weight: number;
  inYear: [boolean, boolean];
};

type ConstellationRow = { label: string; value: string; neighbours: string };

type ConstellationProps = {
  figureId: string;
  heading: string;
  note: string;
  years: [string, string] | string[];
  width: number;
  height: number;
  nodes: ConstellationNode[];
  edges: ConstellationEdge[];
  rowHeading: string;
  valueHeading: string;
  neighboursHeading: string;
  rows: ConstellationRow[];
  absent?: string;
};

defineProps<ConstellationProps>();

// The later year first: the review is read for the year it names.
const shown = ref(1);
</script>
