import { useStore } from '@builder.io/mitosis';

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

type Series = { label: string; path: string };

type AxisTick = { label: string; position: number };

type Row = { label: string; value: string };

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

export default function ChartFigure(props: ChartFigureProps) {
  const state = useStore({
    get bars() {
      return props.bars ?? [];
    },
    get series() {
      return props.series ?? [];
    },
    get ticks() {
      return props.ticks ?? [];
    },
    get hasDrawing() {
      return (props.bars ?? []).length > 0 || (props.series ?? []).length > 0;
    },
    get viewBox() {
      return `0 0 ${props.width} ${props.height}`;
    },
    get hatchFill() {
      return `url(#${props.figureId}-hatch)`;
    },
  });

  return (
    <figure class="rdp-chart" role="group" aria-labelledby={`${props.figureId}-caption`}>
      <figcaption class="rdp-chart__caption" id={`${props.figureId}-caption`}>
        {props.caption}
      </figcaption>

      <Show when={state.hasDrawing}>
        <svg
          class="rdp-chart__plot"
          viewBox={state.viewBox}
          preserveAspectRatio="xMidYMid meet"
          aria-hidden="true"
          focusable="false"
        >
          <defs>
            <pattern
              id={`${props.figureId}-hatch`}
              width="4"
              height="4"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
              <rect width="4" height="4" class="rdp-chart__hatch-ground" />
              <line x1="0" y1="0" x2="0" y2="4" class="rdp-chart__hatch-line" />
            </pattern>
          </defs>

          <For each={state.ticks}>
            {(tick: AxisTick) => (
              <line
                class="rdp-chart__gridline"
                x1="0"
                x2={props.width}
                y1={tick.position}
                y2={tick.position}
              />
            )}
          </For>

          <For each={state.bars}>
            {(bar: Bar, index: number) => (
              <rect
                class="rdp-chart__bar"
                x={bar.x}
                y={bar.y}
                width={bar.width}
                height={bar.height}
                fill={index % 2 === 1 ? state.hatchFill : undefined}
              />
            )}
          </For>

          <For each={state.series}>
            {(line: Series) => <path class="rdp-chart__line" d={line.path} />}
          </For>
        </svg>
      </Show>

      <table class="rdp-chart__table">
        <caption class="rdp-chart__table-caption">{props.caption}</caption>
        <thead>
          <tr>
            <th scope="col">{props.rowHeading}</th>
            <th scope="col">{props.valueHeading}</th>
          </tr>
        </thead>
        <tbody>
          <For each={props.rows}>
            {(row: Row) => (
              <tr>
                <th scope="row">{row.label}</th>
                <td>{row.value}</td>
              </tr>
            )}
          </For>
        </tbody>
      </table>

      <style>{`
        .rdp-chart {
          margin: 0 0 var(--rdp-space-6, 1.5rem);
          /* The figure is sized by its container, not by a breakpoint: the
             same component sits in one column on a phone and in two on a
             desktop, and asks nothing about the viewport to do it. */
          container-type: inline-size;
        }
        .rdp-chart__caption {
          font-weight: 600;
          margin-bottom: var(--rdp-space-2, 0.5rem);
        }
        .rdp-chart__plot {
          display: block;
          width: 100%;
          height: auto;
        }
        .rdp-chart__bar {
          fill: var(--rdp-chart-bar, currentColor);
        }
        .rdp-chart__hatch-ground {
          fill: var(--rdp-chart-bar, currentColor);
        }
        .rdp-chart__hatch-line {
          stroke: var(--rdp-chart-bar-hatch, Canvas);
          stroke-width: 2;
        }
        .rdp-chart__gridline {
          stroke: var(--rdp-chart-grid, currentColor);
          stroke-width: 0.25;
          opacity: 0.4;
        }
        .rdp-chart__line {
          fill: none;
          stroke: var(--rdp-chart-bar, currentColor);
          stroke-width: 1;
          stroke-linejoin: round;
        }
        .rdp-chart__table {
          width: 100%;
          border-collapse: collapse;
          font-variant-numeric: tabular-nums;
          /* A standings table runs to fifty rows and is usually below the
             fold. Skipping its layout until it is near the viewport keeps it
             off the first paint; the reserved size stops the scrollbar from
             jumping when it is laid out. */
          content-visibility: auto;
          contain-intrinsic-size: auto 24rem;
        }
        .rdp-chart__table-caption {
          /* The figcaption already says this, visibly. The table keeps its own
             caption because a table pulled out of its figure by assistive
             technology would otherwise arrive unlabelled. */
          position: absolute;
          width: 1px;
          height: 1px;
          overflow: hidden;
          clip-path: inset(50%);
          white-space: nowrap;
        }
        .rdp-chart__table th,
        .rdp-chart__table td {
          text-align: left;
          padding: var(--rdp-space-1, 0.25rem) var(--rdp-space-2, 0.5rem);
          border-bottom: 1px solid var(--rdp-color-border, currentColor);
        }
        .rdp-chart__table td {
          text-align: right;
        }
        @media (forced-colors: active) {
          .rdp-chart__bar,
          .rdp-chart__hatch-ground {
            fill: CanvasText;
          }
          .rdp-chart__line {
            stroke: CanvasText;
          }
        }
      `}</style>
    </figure>
  );
}
