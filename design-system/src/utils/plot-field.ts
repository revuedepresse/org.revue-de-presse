// The room the drawing is given, in the units its coordinates are written in.
//
// The projection arrives in a unit square, and each of its two axes was
// scaled to that square on its own, so the square is already a choice rather
// than the shape of the data. The drawing can therefore take the shape of
// the box it is in: on a wide screen the subjects spread over the width
// instead of huddling in a column with the room left empty on either side.
export type Field = { width: number; height: number };

// The height is the unit: the drawing is as tall as its box, and as wide as
// the box is wider. Past these the figure stops reading — a smear across a
// cinema screen, a column on a narrow one.
const WIDEST = 2.4;
const NARROWEST = 0.7;

export const fieldOf = (width: number, height: number): Field => {
  if (width <= 0 || height <= 0) return { width: 100, height: 100 };
  const ratio = Math.min(Math.max(width / height, NARROWEST), WIDEST);
  return { width: Math.round(ratio * 100), height: 100 };
};

// A coordinate written for the square, laid across the field it is drawn in.
export const spreadAcross = (x: number, field: Field): number => (x * field.width) / 100;
