import ChartFigure from './ChartFigure.lite';
import SlopegraphGrid from './SlopegraphGrid.lite';
import OutletStandings from './OutletStandings.lite';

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

type Series = { label: string; path: string };

type AxisTick = { label: string; position: number };

type Row = { label: string; value: string };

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
    direction: 'climbed' | 'fell' | 'flat';
    x1: number;
    y1: number;
    x2: number;
    y2: number;
  }[];
  marks: { label: string; status: 'entered' | 'left'; x: number; y: number }[];
  movers: { label: string; movement: string; direction: 'climbed' | 'fell' }[];
  rows: Row[];
};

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

type Meter = { label: string; value: string; share: number };

type StandingRow = {
  label: string;
  value: string;
  share: number;
  trendPath: string;
  trendLabel: string;
};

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
  grid?: {
    heading: string;
    note: string;
    spines: { label: string }[];
    rowHeading: string;
    valueHeading: string;
    cells: GridCell[];
  };
};

export default function YearReviewPage(props: YearReviewPageProps) {
  return (
    <article class="rdp-document rdp-year-review">
      <h1 class="rdp-year-review__title">
        {props.year} — {props.listLabel}
      </h1>

      <p class="rdp-year-review__intro">{props.intro}</p>

      <section class="rdp-year-review__coverage" aria-labelledby="year-review-coverage">
        <h2 class="rdp-year-review__heading" id="year-review-coverage">
          Couverture
        </h2>
        {/* The collected-day count sits here rather than in a footnote: a year
            of 352 days is not a year of 365, and every total below is read
            against it. */}
        <dl class="rdp-year-review__facts">
          <For each={props.coverage}>
            {(fact: Row) => (
              <div class="rdp-year-review__fact">
                <dt>{fact.label}</dt>
                <dd>{fact.value}</dd>
              </div>
            )}
          </For>
        </dl>
      </section>



      <section class="rdp-year-review__charts" aria-labelledby="year-review-charts">
        <h2 class="rdp-year-review__heading" id="year-review-charts">
          Palmarès
        </h2>
        <OutletStandings
          figureId={props.standings.figureId}
          caption={props.standings.caption}
          note={props.standings.note}
          rowHeading={props.standings.rowHeading}
          valueHeading={props.standings.valueHeading}
          trendHeading={props.standings.trendHeading}
          sparkWidth={props.standings.sparkWidth}
          sparkHeight={props.standings.sparkHeight}
          meters={props.standings.meters}
          rows={props.standings.rows}
        />
      </section>

      {/* The cross-cut comes before the remaining figures. It used to sit at
          the foot of the page, under a 36-row table, which is the last place
          a reader looks for the thing the page is building towards. */}
      <Show when={!!props.grid}>
        <SlopegraphGrid
          heading={props.grid?.heading ?? ''}
          note={props.grid?.note ?? ''}
          spines={props.grid?.spines ?? []}
          rowHeading={props.grid?.rowHeading ?? ''}
          valueHeading={props.grid?.valueHeading ?? ''}
          cells={props.grid?.cells ?? []}
        />
      </Show>

      <section class="rdp-year-review__rhythm" aria-labelledby="year-review-rhythm">
        <h2 class="rdp-year-review__heading" id="year-review-rhythm">
          Rythme
        </h2>
        <For each={props.charts}>
          {(chart: ChartSpec) => (
            <ChartFigure
              figureId={chart.figureId}
              caption={chart.caption}
              rowHeading={chart.rowHeading}
              valueHeading={chart.valueHeading}
              rows={chart.rows}
              width={chart.width}
              height={chart.height}
              bars={chart.bars}
              series={chart.series}
              ticks={chart.ticks}
            />
          )}
        </For>
      </section>

      <style>{`
        /* .rdp-document owns the card: background, radius, padding and the
           heading scale. Only what is this page's own lives here. */
        .rdp-year-review {
          max-width: 70ch;
          margin-inline: auto;
        }
        .rdp-year-review__intro {
          margin: 0 0 var(--separation-3);
        }
        .rdp-year-review__facts {
          display: grid;
          /* Container queries, not viewport breakpoints: the page is the same
             component inside a phone column and a desktop main area. */
          grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr));
          gap: var(--separation-2);
          margin: 0;
        }
        .rdp-year-review__fact dd {
          margin: 0;
          font-size: 1.5rem;
          font-variant-numeric: tabular-nums;
        }
        .rdp-year-review__note {
          margin: 0 0 var(--separation-2);
        }
        .rdp-year-review__table {
          width: 100%;
          border-collapse: collapse;
          font-variant-numeric: tabular-nums;
          content-visibility: auto;
          contain-intrinsic-size: auto 24rem;
        }
        .rdp-year-review__table caption {
          position: absolute;
          width: 1px;
          height: 1px;
          overflow: hidden;
          clip-path: inset(50%);
          white-space: nowrap;
        }
        .rdp-year-review__table th,
        .rdp-year-review__table td {
          text-align: left;
          padding: var(--separation-1) var(--separation-2);
          border-bottom: 1px solid var(--color-border);
        }
        .rdp-year-review__table td {
          text-align: right;
        }
      `}</style>
    </article>
  );
}
