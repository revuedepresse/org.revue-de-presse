import ChartFigure from './ChartFigure.lite';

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

export type YearReviewPageProps = {
  year: number;
  listLabel: string;
  intro: string;
  coverage: Row[];
  charts: ChartSpec[];
  comparison?: {
    heading: string;
    note: string;
    rows: Row[];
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

      <Show when={!!props.comparison}>
        <section
          class="rdp-year-review__comparison"
          aria-labelledby="year-review-comparison"
        >
          <h2 class="rdp-year-review__heading" id="year-review-comparison">
            {props.comparison?.heading}
          </h2>
          <p class="rdp-year-review__note">{props.comparison?.note}</p>
          <table class="rdp-year-review__table">
            <caption>{props.comparison?.heading}</caption>
            <thead>
              <tr>
                <th scope="col">Média</th>
                <th scope="col">Rang</th>
              </tr>
            </thead>
            <tbody>
              <For each={props.comparison?.rows ?? []}>
                {(row: Row) => (
                  <tr>
                    <th scope="row">{row.label}</th>
                    <td>{row.value}</td>
                  </tr>
                )}
              </For>
            </tbody>
          </table>
        </section>
      </Show>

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
