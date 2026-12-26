// The ring a family of subjects is drawn inside.
//
// A family has no place of its own in the data: it is wherever its subjects
// are, which includes wherever a reader has just dragged one. So the ring is
// computed from the subjects on screen, every frame, rather than stored.

export type Disc = { x: number; y: number; r: number };

export const enclosing = (members: Disc[], padding = 0): Disc | undefined => {
  if (members.length === 0) return undefined;

  const x = members.reduce((sum, member) => sum + member.x, 0) / members.length;
  const y = members.reduce((sum, member) => sum + member.y, 0) / members.length;
  // Around the middle of the family, far enough out to hold its outermost
  // subject whole: a ring that cuts through a dot reads as a mistake.
  const r = members.reduce(
    (most, member) => Math.max(most, Math.hypot(member.x - x, member.y - y) + member.r),
    0,
  );

  return { x, y, r: r + padding };
};
