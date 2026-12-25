// ISO-8601 weeks: the week belongs to the year of its Thursday.

export const mondayOf = (date: Date): Date => {
  const monday = new Date(date);
  const weekday = (monday.getDay() + 6) % 7;
  monday.setDate(monday.getDate() - weekday);
  monday.setHours(0, 0, 0, 0);
  return monday;
};

export const isoWeekOf = (date: Date): number => {
  const thursday = mondayOf(date);
  thursday.setDate(thursday.getDate() + 3);
  const firstThursday = new Date(thursday.getFullYear(), 0, 4);
  return (
    1 +
    Math.round(
      (mondayOf(thursday).getTime() - mondayOf(firstThursday).getTime()) / (7 * 86_400_000),
    )
  );
};

export const isoWeekYearOf = (date: Date): number => {
  const thursday = mondayOf(date);
  thursday.setDate(thursday.getDate() + 3);
  return thursday.getFullYear();
};

export const dateOfYmd = (ymd: string): Date => {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1);
};

export const ymdOf = (date: Date): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate(),
  ).padStart(2, '0')}`;
