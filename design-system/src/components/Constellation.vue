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
          :cx="displayed(node).x"
          :cy="displayed(node).y"
          :r="node.r"
          :data-in-2025="String(node.inYear[0])"
          :data-in-2026="String(node.inYear[1])"
          :data-present="String(node.inYear[shown] === true)"
          :data-held="String(held === node.handle)"
          :data-handle="node.handle"
          @pointerdown="hold(node.handle, $event)"
          @pointermove="drag($event)"
          @lostpointercapture="release()"
          @pointercancel="release()"
        ></circle>
      </svg>
    </template>

    <div class="rdp-constellation__status" aria-live="polite" role="status">{{ announcement }}</div>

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
          <th scope="row">
            <button
              type="button"
              class="rdp-constellation__row-focus"
              :aria-pressed="String(held === row.label)"
              @click="toggleHold(row.label)"
            >
              {{ row.label }}
            </button>
          </th>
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

const props = defineProps<ConstellationProps>();

// The later year first: the review is read for the year it names.
const shown = ref(1);

const held = ref<string | undefined>(undefined);
const announcement = ref('');
const offset = ref({ x: 0, y: 0 });
const pulled = ref<{ x: number; y: number } | undefined>(undefined);

// How far a neighbour follows the medium being held: enough to show who it is
// joined to, not so much that the constellation rearranges itself.
const NEIGHBOUR_PULL = 0.25;

const nodeOf = (handle: string) => props.nodes.find((node) => node.handle === handle);

const neighbourHandles = (handle: string): Set<string> => {
  const anchor = nodeOf(handle);
  if (!anchor) return new Set();
  const joined = new Set<string>();
  for (const edge of props.edges) {
    const from = props.nodes.find((n) => n.x === edge.x1 && n.y === edge.y1);
    const to = props.nodes.find((n) => n.x === edge.x2 && n.y === edge.y2);
    if (from?.handle === handle && to) joined.add(to.handle);
    if (to?.handle === handle && from) joined.add(from.handle);
  }
  return joined;
};

// Nothing moves unless a medium is being held, and everything returns to the
// position the generator solved for: the figure has one resting state.
const displayed = (node: ConstellationNode): { x: number; y: number } => {
  const anchor = held.value;
  const to = pulled.value;
  if (anchor === undefined || to === undefined) return { x: node.x, y: node.y };
  if (node.handle === anchor) return to;

  const from = nodeOf(anchor);
  if (!from || !neighbourHandles(anchor).has(node.handle)) return { x: node.x, y: node.y };
  return {
    x: node.x + (to.x - from.x) * NEIGHBOUR_PULL,
    y: node.y + (to.y - from.y) * NEIGHBOUR_PULL,
  };
};

const svgPointOf = (event: PointerEvent): { x: number; y: number } | undefined => {
  const target = event.target as SVGGraphicsElement | null;
  const svg = target?.ownerSVGElement;
  const box = svg?.getBoundingClientRect();
  if (!svg || !box || box.width === 0) return undefined;
  return {
    x: ((event.clientX - box.left) / box.width) * props.width,
    y: ((event.clientY - box.top) / box.height) * props.height,
  };
};

const hold = (handle: string, event: PointerEvent): void => {
  if (event.button !== 0) return;
  const node = nodeOf(handle);
  if (!node) return;
  const point = svgPointOf(event);
  offset.value = point ? { x: point.x - node.x, y: point.y - node.y } : { x: 0, y: 0 };
  held.value = handle;
  pulled.value = { x: node.x, y: node.y };
  (event.target as Element | null)?.setPointerCapture?.(event.pointerId);
};

const drag = (event: PointerEvent): void => {
  if (held.value === undefined) return;
  const point = svgPointOf(event);
  if (!point) return;
  pulled.value = {
    x: Math.min(Math.max(point.x - offset.value.x, 0), props.width),
    y: Math.min(Math.max(point.y - offset.value.y, 0), props.height),
  };
};

const release = (): void => {
  held.value = undefined;
  pulled.value = undefined;
};

// The single-pointer alternative RGAA 13.13 asks for. It lives on the table
// row, not on a node: the drawing is aria-hidden, so a control inside it would
// not be reachable.
const toggleHold = (handle: string): void => {
  if (held.value === handle) {
    release();
    announcement.value = '';
    return;
  }
  const node = nodeOf(handle);
  if (!node) return;
  held.value = handle;
  pulled.value = { x: node.x, y: node.y };
  const joined = [...neighbourHandles(handle)];
  announcement.value =
    joined.length > 0
      ? `${handle}, relié à ${joined.join(', ')}.`
      : `${handle}, relié à aucun autre média.`;
};
</script>
