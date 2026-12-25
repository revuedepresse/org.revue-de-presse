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

type Meter = { label: string; value: string; share: number };

type Row = {
  label: string;
  value: string;
  share: number;
  trendPath: string;
  trendLabel: string;
};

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
};

export default function OutletStandings(props: OutletStandingsProps) {
  return (
    <figure class="rdp-standings" role="group" aria-labelledby={`${props.figureId}-caption`}>
      <figcaption class="rdp-standings__caption" id={`${props.figureId}-caption`}>
        {props.caption}
      </figcaption>
      <p class="rdp-standings__note">{props.note}</p>

      {/* An ordered list, because the ranking is the content: a reader who
          cannot see the bars still gets "1." and the figure. */}
      <ol class="rdp-standings__meters">
        <For each={props.meters}>
          {(meter: Meter) => (
            <li class="rdp-standings__meter">
              <span class="rdp-standings__meter-name">{meter.label}</span>
              <span class="rdp-standings__meter-track" aria-hidden="true">
                <span
                  class="rdp-standings__meter-fill"
                  style={{ width: `${Math.round(meter.share * 1000) / 10}%` }}
                />
              </span>
              <span class="rdp-standings__meter-value">{meter.value}</span>
            </li>
          )}
        </For>
      </ol>

      <div class="rdp-standings__table-scroll">
        <table class="rdp-standings__table">
          <caption class="rdp-standings__table-caption">{props.caption}</caption>
          <thead>
            <tr>
              <th scope="col">{props.rowHeading}</th>
              <th scope="col">{props.valueHeading}</th>
              <th scope="col">{props.trendHeading}</th>
            </tr>
          </thead>
          <tbody>
            <For each={props.rows}>
              {(row: Row) => (
                <tr>
                  <th scope="row">{row.label}</th>
                  <td class="rdp-standings__cell-value">{row.value}</td>
                  <td class="rdp-standings__cell-trend">
                    <svg
                      class="rdp-standings__spark"
                      viewBox={`0 0 ${props.sparkWidth} ${props.sparkHeight}`}
                      preserveAspectRatio="none"
                      aria-hidden="true"
                      focusable="false"
                    >
                      <path d={row.trendPath} vector-effect="non-scaling-stroke" />
                    </svg>
                    <span class="rdp-standings__spark-label">{row.trendLabel}</span>
                  </td>
                </tr>
              )}
            </For>
          </tbody>
        </table>
      </div>

      <style>{`
        .rdp-standings {
          margin: 0 0 var(--separation-3);
          container-type: inline-size;
        }
        .rdp-standings__caption {
          font-weight: 600;
          margin-bottom: var(--separation-1);
        }
        .rdp-standings__note {
          margin: 0 0 var(--separation-2);
          color: var(--color-light-grey);
          max-width: 70ch;
        }
        .rdp-standings__meters {
          list-style: none;
          margin: 0 0 var(--separation-3);
          padding: 0;
          display: grid;
          gap: var(--separation-1);
        }
        .rdp-standings__meter {
          display: grid;
          /* Name, bar, figure. The name column is capped rather than fluid so
             every bar starts at the same x and the lengths stay comparable. */
          grid-template-columns: minmax(6rem, 14rem) 1fr auto;
          align-items: center;
          gap: var(--separation-2);
        }
        .rdp-standings__meter-name {
          overflow-wrap: anywhere;
        }
        .rdp-standings__meter-track {
          display: block;
          background: var(--color-taupe-grey);
          border-radius: 2px;
          height: 0.75rem;
        }
        .rdp-standings__meter-fill {
          display: block;
          height: 100%;
          background: var(--color-brand);
          border-radius: 2px;
        }
        .rdp-standings__meter-value {
          font-variant-numeric: tabular-nums;
          text-align: right;
        }
        .rdp-standings__table-scroll {
          /* Scrolled, never hidden: a closed <details> drops its rows out of
             the accessibility tree and out of in-page find, and this table is
             the figure's accessible representation. */
          max-height: 24rem;
          overflow: auto;
        }
        .rdp-standings__table {
          width: 100%;
          border-collapse: collapse;
          font-variant-numeric: tabular-nums;
          content-visibility: auto;
          contain-intrinsic-size: auto 24rem;
        }
        .rdp-standings__table-caption {
          position: absolute;
          width: 1px;
          height: 1px;
          overflow: hidden;
          clip-path: inset(50%);
          white-space: nowrap;
        }
        .rdp-standings__table th,
        .rdp-standings__table td {
          text-align: left;
          padding: var(--separation-1) var(--separation-2);
          border-bottom: 1px solid var(--color-border);
        }
        .rdp-standings__cell-value {
          text-align: right;
        }
        .rdp-standings__cell-trend {
          width: 5rem;
        }
        .rdp-standings__spark {
          display: block;
          width: 5rem;
          height: 1rem;
          fill: none;
          stroke: var(--color-brand);
          stroke-width: 1.5;
          stroke-linejoin: round;
          stroke-linecap: round;
        }
        .rdp-standings__spark-label {
          position: absolute;
          width: 1px;
          height: 1px;
          overflow: hidden;
          clip-path: inset(50%);
          white-space: nowrap;
        }
        @media (forced-colors: active) {
          .rdp-standings__meter-fill {
            background: CanvasText;
          }
          .rdp-standings__spark {
            stroke: CanvasText;
          }
        }
      `}</style>
    </figure>
  );
}
