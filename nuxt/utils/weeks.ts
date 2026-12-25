// ISO-8601 weeks, identified by their Monday. The rankings cover a week
// (the topic lists' members post too rarely for a daily top 10), so every
// picked or routed date snaps to its week's Monday, and the API serves one
// file per ISO week: /{list}/{YYYY-Www}.json.

export function mondayOf(date: Date): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}

// The Thursday of a date's week decides its ISO week-year; counting whole
// weeks from January 1st of that year then numbers the week, since ISO
// weeks keep all Thursdays of a year inside it.
export function isoWeekOf(date: Date): { year: number; week: number } {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7) + 3);
  const year = d.getUTCFullYear();
  const week = Math.floor((d.getTime() - Date.UTC(year, 0, 1)) / 604800000) + 1;
  return { year, week };
}

// '2026-W44' — the suffix of the weekly snapshot file names.
export function isoWeekId(date: Date): string {
  const { year, week } = isoWeekOf(date);
  return `${year}-W${String(week).padStart(2, '0')}`;
}

// isoWeekId for a 'YYYY-MM-DD' string, parsed as a plain calendar date.
export function isoWeekIdOfYmd(ymd: string): string {
  const [y, m, d] = ymd.split('-').map(Number);
  return isoWeekId(new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1));
}
