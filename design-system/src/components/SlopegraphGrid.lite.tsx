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

type Spine = { label: string };

type Slope = {
  label: string;
  direction: 'climbed' | 'fell' | 'flat';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
};

type Mark = { label: string; status: 'entered' | 'left'; x: number; y: number };

type Mover = { label: string; movement: string; direction: 'climbed' | 'fell' };

type Row = { label: string; value: string };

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
};

export type SlopegraphGridProps = {
  heading: string;
  note: string;
  spines: Spine[];
  cells: Cell[];
  rowHeading: string;
  valueHeading: string;
};

export default function SlopegraphGrid(props: SlopegraphGridProps) {
  return (
    <section class="rdp-slopegraph-grid" aria-labelledby="year-review-grid">
      <h2 class="rdp-slopegraph-grid__heading" id="year-review-grid">
        {props.heading}
      </h2>
      <p class="rdp-slopegraph-grid__note">{props.note}</p>

      <div class="rdp-slopegraph-grid__cells">
        <For each={props.cells}>
          {(cell: Cell) => (
            <figure
              class="rdp-slopegraph"
              role="group"
              aria-labelledby={`${cell.figureId}-caption`}
              aria-current={cell.current ? 'true' : undefined}
              data-collected={cell.collected ? 'true' : 'false'}
            >
              <figcaption class="rdp-slopegraph__caption" id={`${cell.figureId}-caption`}>
                {cell.title}
              </figcaption>

              <Show when={cell.collected}>
                <p class="rdp-slopegraph__churn">{cell.churn}</p>
                <p class="rdp-slopegraph__window">{cell.window}</p>

                <div class="rdp-slopegraph__plot">
                  <svg
                    class="rdp-slopegraph__svg"
                    viewBox={`0 0 ${cell.width} ${cell.height}`}
                    preserveAspectRatio="none"
                    aria-hidden="true"
                    focusable="false"
                  >
                    <line
                      class="rdp-slopegraph__spine"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2={cell.height}
                    />
                    <line
                      class="rdp-slopegraph__spine"
                      x1={cell.width}
                      y1="0"
                      x2={cell.width}
                      y2={cell.height}
                    />

                    <For each={cell.slopes}>
                      {(slope: Slope) => (
                        <line
                          class="rdp-slopegraph__slope"
                          data-direction={slope.direction}
                          x1={slope.x1}
                          y1={slope.y1}
                          x2={slope.x2}
                          y2={slope.y2}
                          vector-effect="non-scaling-stroke"
                        >
                          <title>{slope.label}</title>
                        </line>
                      )}
                    </For>

                    <For each={cell.marks}>
                      {(mark: Mark) => (
                        <line
                          class="rdp-slopegraph__mark"
                          data-status={mark.status}
                          x1={mark.x}
                          y1={mark.y - 1}
                          x2={mark.x}
                          y2={mark.y + 1}
                          vector-effect="non-scaling-stroke"
                        >
                          <title>{mark.label}</title>
                        </line>
                      )}
                    </For>
                  </svg>

                </div>

                {/* The movers are named in HTML under the plot, not in the
                    SVG: text inside a viewBox stretched to the container is
                    scaled out of the type scale, and inside an aria-hidden
                    drawing it is invisible to a screen reader. The arrow
                    repeats what the colour says, for whoever cannot see it. */}
                <ul class="rdp-slopegraph__movers">
                  <For each={cell.movers}>
                    {(mover: Mover) => (
                      <li class="rdp-slopegraph__mover" data-direction={mover.direction}>
                        <span aria-hidden="true">
                          {mover.direction === 'climbed' ? '\u2191' : '\u2193'}
                        </span>{' '}
                        {mover.label}{' '}
                        <span class="rdp-slopegraph__mover-value">{mover.movement}</span>
                      </li>
                    )}
                  </For>
                </ul>

                <ol class="rdp-slopegraph__spine-labels">
                  <For each={props.spines}>
                    {(spine: Spine) => <li>{spine.label}</li>}
                  </For>
                </ol>
              </Show>

              <Show when={!cell.collected}>
                {/* The cell keeps its place and says what is missing. Dropped,
                    it would leave five cells reading as five equals, and the
                    reader would never learn the pair was never collected. */}
                <p class="rdp-slopegraph__absent">{cell.note}</p>
              </Show>

              <Show when={cell.collected}>
                <div class="rdp-slopegraph__table-scroll">
                <table class="rdp-slopegraph__table">
                  <caption class="rdp-slopegraph__table-caption">{cell.title}</caption>
                  <thead>
                    <tr>
                      <th scope="col">{props.rowHeading}</th>
                      <th scope="col">{props.valueHeading}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <For each={cell.rows}>
                      {(row: Row) => (
                        <tr>
                          <th scope="row">{row.label}</th>
                          <td>{row.value}</td>
                        </tr>
                      )}
                    </For>
                  </tbody>
                </table>
                </div>
              </Show>
            </figure>
          )}
        </For>
      </div>

      <style>{`
        .rdp-slopegraph-grid__note {
          margin: 0 0 var(--separation-3);
          max-width: 70ch;
        }
        .rdp-slopegraph-grid__cells {
          display: grid;
          /* Container queries, not viewport breakpoints: the grid is the same
             component in a phone column and in a desktop main area. */
          /* min() inside minmax, not a bare 22rem: a bare minimum is a floor
             the track keeps even when the container is narrower, and the grid
             overflowed a 320px viewport by exactly the 32px difference. */
          grid-template-columns: repeat(auto-fit, minmax(min(22rem, 100%), 1fr));
          gap: var(--separation-3);
        }
        .rdp-slopegraph {
          margin: 0;
          container-type: inline-size;
        }
        .rdp-slopegraph[aria-current='true'] {
          /* The cell the page is itself about. An outline rather than a fill:
             a fill would change the surface the marks were validated against. */
          outline: 2px solid var(--color-brand);
          outline-offset: var(--separation-1);
          border-radius: 2px;
        }
        .rdp-slopegraph__caption {
          font-weight: 600;
          margin-bottom: var(--separation-1);
        }
        .rdp-slopegraph__churn {
          margin: 0;
          color: var(--color-light-grey);
          font-variant-numeric: tabular-nums;
        }
        .rdp-slopegraph__window {
          margin: 0 0 var(--separation-1);
          color: var(--color-light-grey);
          font-size: 0.875rem;
          font-variant-numeric: tabular-nums;
        }
        .rdp-slopegraph__plot {
          position: relative;
        }
        .rdp-slopegraph__svg {
          display: block;
          width: 100%;
          /* The spines sit on x=0 and x=width, so half of each stroke falls
             outside the viewBox and was being clipped away entirely. */
          overflow: visible;
          /* Fifty-odd ranks share this height. At 8rem the lines were three
             pixels apart and the crossings — the whole point of the figure —
             were unreadable. */
          height: 14rem;
        }
        .rdp-slopegraph__spine {
          stroke: var(--color-border);
          stroke-width: 1;
        }
        .rdp-slopegraph__slope {
          fill: none;
          stroke-width: 2;
          stroke-linecap: round;
          stroke: var(--chart-slope-flat);
        }
        .rdp-slopegraph__slope[data-direction='flat'] {
          /* Context, not subject. At the movers' weight the outlets that did
             not move formed a solid band across the middle of every cell and
             buried the crossings the figure exists to show. */
          stroke-width: 1;
          opacity: 0.45;
        }
        .rdp-slopegraph__slope[data-direction='climbed'] {
          stroke: var(--chart-slope-climbed);
        }
        .rdp-slopegraph__slope[data-direction='fell'] {
          stroke: var(--chart-slope-fell);
        }
        .rdp-slopegraph__mark {
          stroke: var(--chart-slope-flat);
          stroke-width: 5;
          stroke-linecap: butt;
        }
        .rdp-slopegraph__mark[data-status='entered'] {
          stroke: var(--chart-slope-climbed);
        }
        .rdp-slopegraph__mark[data-status='left'] {
          stroke: var(--chart-slope-fell);
        }
        .rdp-slopegraph__movers {
          list-style: none;
          margin: var(--separation-1) 0 0;
          padding: 0;
          display: flex;
          flex-wrap: wrap;
          gap: var(--separation-1) var(--separation-2);
          font-size: 0.875rem;
        }
        .rdp-slopegraph__mover {
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          max-width: 100%;
        }
        .rdp-slopegraph__mover-value {
          font-variant-numeric: tabular-nums;
          /* A margin rather than a text space: the renderer collapses the
             whitespace between two interpolations and printed "media.fr+12". */
          margin-left: 0.25em;
        }
        .rdp-slopegraph__mover[data-direction='climbed'] {
          color: var(--chart-slope-climbed);
        }
        .rdp-slopegraph__mover[data-direction='fell'] {
          color: var(--chart-slope-fell);
        }
        .rdp-slopegraph__spine-labels {
          display: flex;
          justify-content: space-between;
          list-style: none;
          margin: var(--separation-1) 0 var(--separation-2);
          padding: 0;
          font-variant-numeric: tabular-nums;
          color: var(--color-light-grey);
        }
        .rdp-slopegraph__absent {
          margin: 0;
          min-height: 14rem;
          padding: var(--separation-2);
          border: 1px dashed var(--color-border);
          color: var(--color-light-grey);
          place-content: center;
          display: grid;
        }
        .rdp-slopegraph__table-scroll {
          /* Scrolled, never hidden: a closed <details> drops its rows out of
             the accessibility tree and out of in-page find, and these tables
             are the figure's accessible representation. Six standings of
             fifty rows simply cannot all stand open above the fold — this
             caps each at a screenful and keeps every row reachable. */
          max-height: 20rem;
          overflow: auto;
        }
        .rdp-slopegraph__table {
          width: 100%;
          border-collapse: collapse;
          font-variant-numeric: tabular-nums;
          content-visibility: auto;
          contain-intrinsic-size: auto 16rem;
        }
        .rdp-slopegraph__table-caption {
          position: absolute;
          width: 1px;
          height: 1px;
          overflow: hidden;
          clip-path: inset(50%);
          white-space: nowrap;
        }
        .rdp-slopegraph__table th,
        .rdp-slopegraph__table td {
          text-align: left;
          padding: var(--separation-1) var(--separation-2);
          border-bottom: 1px solid var(--color-border);
        }
        .rdp-slopegraph__table td {
          text-align: right;
        }
        @media (forced-colors: active) {
          /* Colour is gone here, so the sign has to be carried by the dash
             pattern instead: solid climbed, dashed fell, dotted flat. */
          .rdp-slopegraph__slope {
            stroke: CanvasText;
          }
          .rdp-slopegraph__slope[data-direction='fell'] {
            stroke-dasharray: 6 3;
          }
          .rdp-slopegraph__slope[data-direction='flat'] {
            stroke-dasharray: 1 3;
          }
          .rdp-slopegraph__mark {
            stroke: CanvasText;
          }
        }
      `}</style>
    </section>
  );
}
