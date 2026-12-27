// The arrangements the drawing can be asked for.
//
// Each one answers a different question of the same subjects, and each is a
// set of homes the simulation springs to, not a drawing of its own: the
// nodes travel there and keep every other force they had.

export type Arrangement = 'reading' | 'families' | 'volume';

export const ARRANGEMENTS: Arrangement[] = ['reading', 'families', 'volume'];

type Dot = {
  id: number;
  cx: number;
  cy: number;
  r: number;
  articles: number;
  family?: number;
};

type Field = { width: number; height: number };

type Spot = { x: number; y: number };

const held = (at: number, low: number, high: number): number =>
  Math.min(Math.max(at, low), Math.max(low, high));

const inside = (spot: Spot, dot: Dot, field: Field): Spot => ({
  x: held(spot.x, dot.r, field.width - dot.r),
  y: held(spot.y, dot.r, field.height - dot.r),
});

// The golden angle: successive subjects land a third of a turn apart, which
// fills a disc evenly rather than in spokes.
const TURN = Math.PI * (3 - Math.sqrt(5));

const spiral = (dots: Dot[], middle: Spot, reach: number): Map<number, Spot> => {
  const ranked = [...dots].sort((one, other) => other.articles - one.articles);
  const homes = new Map<number, Spot>();
  ranked.forEach((dot, rank) => {
    const away = ranked.length < 2 ? 0 : reach * Math.sqrt(rank / (ranked.length - 1));
    const turn = rank * TURN;
    homes.set(dot.id, { x: middle.x + away * Math.cos(turn), y: middle.y + away * Math.sin(turn) });
  });
  return homes;
};

// One cell per family, in as square a grid as the families make, each family
// spiralled inside its own cell.
const inFamilies = (dots: Dot[], field: Field): Map<number, Spot> => {
  const families = [...new Set(dots.map((dot) => dot.family ?? -1))].sort((a, b) => a - b);
  const columns = Math.ceil(Math.sqrt(families.length));
  const rows = Math.ceil(families.length / columns);
  const cell = { width: field.width / columns, height: field.height / rows };
  const homes = new Map<number, Spot>();

  families.forEach((family, at) => {
    const middle = {
      x: ((at % columns) + 0.5) * cell.width,
      y: (Math.floor(at / columns) + 0.5) * cell.height,
    };
    const members = dots.filter((dot) => (dot.family ?? -1) === family);
    const reach = Math.min(cell.width, cell.height) / 2.6;
    for (const [id, spot] of spiral(members, middle, reach)) homes.set(id, spot);
  });

  return homes;
};

export const homesOf = (dots: Dot[], field: Field, how: Arrangement): Map<number, Spot> => {
  const raw: Map<number, Spot> =
    how === 'reading'
      ? new Map(dots.map((dot) => [dot.id, { x: dot.cx, y: dot.cy }]))
      : how === 'families'
        ? inFamilies(dots, field)
        : spiral(
            dots,
            { x: field.width / 2, y: field.height / 2 },
            Math.min(field.width, field.height) / 2.2,
          );

  return new Map(
    dots.map((dot) => [dot.id, inside(raw.get(dot.id) ?? { x: dot.cx, y: dot.cy }, dot, field)]),
  );
};

// What a reader picks goes to the middle, and the arrangement travels with
// it: the distances and directions between keywords are what the drawing
// says, so moving them apart to centre one would say something else.
export const centredOn = (
  homes: Map<number, Spot>,
  field: Field,
  picked: number | undefined,
): Map<number, Spot> => {
  if (picked === undefined) return homes;
  const at = homes.get(picked);
  if (at === undefined) return homes;
  const by = { x: field.width / 2 - at.x, y: field.height / 2 - at.y };
  return new Map(
    [...homes].map(([id, spot]) => [id, { x: spot.x + by.x, y: spot.y + by.y }]),
  );
};
