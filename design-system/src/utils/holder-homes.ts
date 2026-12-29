// Where a title stands when the map is arranged by who holds it.
//
// The other arrangements place the subjects and let each title follow the
// subjects it carries. This one asks the opposite question, so it places the
// titles first: one cell per holder, the titles it holds spiralled inside it,
// and the titles nobody holds gathered in a cell of their own.

import { heldTitles, isUltimate, type Holder } from './holder-marks';

type Field = { width: number; height: number };

type Spot = { x: number; y: number };

// The golden angle, as the subject arrangements use it: successive titles
// land a third of a turn apart rather than in spokes.
const TURN = Math.PI * (3 - Math.sqrt(5));

const spiral = (handles: string[], middle: Spot, reach: number): Map<string, Spot> => {
  const homes = new Map<string, Spot>();

  handles.forEach((handle, rank) => {
    const away = handles.length < 2 ? 0 : reach * Math.sqrt(rank / (handles.length - 1));
    const turn = rank * TURN;

    homes.set(handle, {
      x: middle.x + away * Math.cos(turn),
      y: middle.y + away * Math.sin(turn),
    });
  });

  return homes;
};

const held = (at: number, low: number, high: number): number =>
  Math.min(Math.max(at, low), Math.max(low, high));

export const holderHomes = (
  holders: Holder[],
  handles: string[],
  field: Field,
): Map<string, Spot> => {
  if (holders.length === 0) return new Map();

  const carried = new Set(handles);
  const groups = holders
    .filter((holder) => isUltimate(holders, holder.id))
    .map((holder) => ({
      id: holder.id,
      titles: heldTitles(holders, holder.id).filter((handle) => carried.has(handle)),
    }))
    .filter((group) => group.titles.length > 0)
    .toSorted((one, other) => one.id.localeCompare(other.id));

  if (groups.length === 0) return new Map();

  const placed = new Set(groups.flatMap((group) => group.titles));
  const loose = handles.filter((handle) => !placed.has(handle));
  const cells = [...groups.map((group) => group.titles), ...(loose.length > 0 ? [loose] : [])];

  const columns = Math.ceil(Math.sqrt(cells.length));
  const rows = Math.ceil(cells.length / columns);
  const cell = { width: field.width / columns, height: field.height / rows };
  const homes = new Map<string, Spot>();

  cells.forEach((titles, at) => {
    const middle = {
      x: ((at % columns) + 0.5) * cell.width,
      y: (Math.floor(at / columns) + 0.5) * cell.height,
    };
    const reach = Math.min(cell.width, cell.height) / 2.6;

    for (const [handle, spot] of spiral(titles, middle, reach)) {
      homes.set(handle, {
        x: held(spot.x, 0, field.width),
        y: held(spot.y, 0, field.height),
      });
    }
  });

  return homes;
};
