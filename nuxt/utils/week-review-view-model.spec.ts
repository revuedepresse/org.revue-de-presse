import { describe, expect, it } from 'vitest';
import type { WeekReview } from './week-review-artifact';
import { leanOf, weekReviewViewModel } from './week-review-view-model';

const aggregate = (year: number, week: number, handles: string[]) => ({
  weekId: `${year}-W${String(week).padStart(2, '0')}`,
  year,
  week,
  monday: `${year}-06-15`,
  days: 7,
  appearances: handles.length * 7,
  dayList: [`${year}-06-15`, `${year}-06-16`],
  articles: 70,
  engagement: 18_718,
  headline: {
    text: 'Le fait marquant de la semaine, cité comme le faisait la revue 2025.',
    handle: handles[0] ?? 'a',
    day: `${year}-06-16`,
    engagement: 4_965,
  },
  entries: handles.map((handle, index) => ({
    handle,
    rank: index + 1,
    appearances: 7 - index,
    daysPresent: 7 - index,
    days: [`${year}-06-15`],
    engagement: 100 - index * 10,
  })),
  topics: [
    // 2025 covers Gaza four times as much as 2026; Justice is level.
    {
      topic: 'Conflit Gaza / Proche-Orient',
      posts: year === 2025 ? 40 : 10,
      engagement: year === 2025 ? 4_000 : 1_000,
      handles: handles.slice(0, 1),
    },
    { topic: 'Justice / Enquêtes / Affaires', posts: 10, engagement: 1_000, handles },
  ],
});

const review = (): WeekReview => ({
  years: [2025, 2026],
  lists: [
    {
      list: 'fr',
      collected: true,
      weeks: Array.from({ length: 53 }, (_, i) => {
        const week = i + 1;
        if (week === 25) {
          return {
            week,
            collected: true,
            years: [aggregate(2025, 25, ['a', 'b']), aggregate(2026, 25, ['b', 'c'])],
            held: ['b'],
            only: [['a'], ['c']],
          };
        }
        if (week === 2) {
          return {
            week,
            collected: true,
            years: [undefined, aggregate(2026, 2, ['d'])],
            held: [],
            only: [[], ['d']],
          };
        }
        return { week, collected: false, years: [undefined, undefined], held: [], only: [[], []] };
      }),
    },
  ],
});

const vm = () => weekReviewViewModel(review(), { year: 2026, list: 'fr' });

describe('weekReviewViewModel', () => {
  it('offers all 53 weeks as the scrubber', () => {
    expect(vm()?.weeks).toHaveLength(53);
    expect(vm()?.weeks[24]?.label).toBe('S25');
  });

  it('says which weeks can be compared and which hold one year only', () => {
    const weeks = vm()?.weeks ?? [];
    expect(weeks[24]?.state).toBe('both');
    expect(weeks[1]?.state).toBe('one');
    expect(weeks[0]?.state).toBe('none');
  });

  it('opens on the most recent week that holds both years', () => {
    expect(vm()?.selected).toBe(25);
  });

  it('carries both years of every week, so moving the scrubber needs no fetch', () => {
    const panel = vm()?.panels.find((p) => p.week === 25);
    expect(panel?.columns[0]?.rows.map((r) => r.handle)).toEqual(['a', 'b']);
    expect(panel?.columns[1]?.rows.map((r) => r.handle)).toEqual(['b', 'c']);
  });

  it('labels each column with its year and the Monday it began', () => {
    const panel = vm()?.panels.find((p) => p.week === 25);
    expect(panel?.columns[0]?.heading).toContain('2025');
    expect(panel?.columns[0]?.subheading).toBeTruthy();
  });

  it('marks a medium that held its place across both years', () => {
    const panel = vm()?.panels.find((p) => p.week === 25);
    expect(panel?.columns[1]?.rows.find((r) => r.handle === 'b')?.held).toBe(true);
    expect(panel?.columns[1]?.rows.find((r) => r.handle === 'c')?.held).toBe(false);
  });

  it('says in words what changed between the two years of a week', () => {
    const panel = vm()?.panels.find((p) => p.week === 25);
    expect(panel?.summary).toMatch(/1 .*(commun|maintien)/i);
  });

  it('says so for a week only one year carries', () => {
    const panel = vm()?.panels.find((p) => p.week === 2);
    expect(panel?.columns[0]?.absent).toBeTruthy();
    expect(panel?.columns[1]?.absent).toBeUndefined();
  });

  it('returns undefined for a list the artifact does not carry', () => {
    expect(weekReviewViewModel(review(), { year: 2026, list: 'coop-medias' })).toBeUndefined();
  });

  it('formats every displayed value as a string', () => {
    const row = vm()?.panels.find((p) => p.week === 25)?.columns[0]?.rows[0];
    expect(typeof row?.rank).toBe('string');
    expect(typeof row?.value).toBe('string');
  });
});

describe('weekReviewViewModel — the topical view', () => {
  it('gives each year of the week its topics, as bars', () => {
    const panel = vm()?.panels.find((p) => p.week === 25);
    const topics = panel?.columns[0]?.topics ?? [];
    expect(topics[0]?.label).toBe('Conflit Gaza / Proche-Orient');
    expect(topics[0]?.count).toBe('4\u202f000');
    // The widest bar fills the track; the rest are relative to it.
    expect(topics[0]?.width).toBe(100);
    expect(topics[1]?.width).toBeLessThan(100);
  });

  it('scales the bars against both years at once, so the columns compare', () => {
    const panel = vm()?.panels.find((p) => p.week === 25);
    const left = panel?.columns[0]?.topics ?? [];
    const right = panel?.columns[1]?.topics ?? [];
    // Same topic, same count in both years here, so the bars must match.
    const a = left.find((t) => t.label.includes('Justice'))?.width;
    const b = right.find((t) => t.label.includes('Justice'))?.width;
    expect(a).toBe(b);
  });

  it('says which media covered a topic, so it can be opened', () => {
    const topic = vm()?.panels.find((p) => p.week === 25)?.columns[0]?.topics[1];
    expect(topic?.handles).toEqual(['a', 'b']);
  });

  it('says what the other year made of the same topic, not merely that it had it', () => {
    const justice = vm()
      ?.panels.find((p) => p.week === 25)
      ?.columns[0]?.topics.find((t) => t.label.includes('Justice'));
    expect(justice?.otherCount).toBe('1\u202f000');
    expect(justice?.comparison).toBe('autant en 2026');
  });

  it('puts a number on a gap rather than calling both years alike', () => {
    const panel = vm()?.panels.find((p) => p.week === 25);
    // 40 in 2025 against 10 in 2026.
    const from2025 = panel?.columns[0]?.topics.find((t) => t.label.includes('Gaza'));
    expect(from2025?.otherCount).toBe('1\u202f000');
    expect(from2025?.comparison).toBe('4× moins en 2026');
    const from2026 = panel?.columns[1]?.topics.find((t) => t.label.includes('Gaza'));
    expect(from2026?.comparison).toBe('4× plus en 2025');
  });

  it('says plainly when the other year never touched the topic', () => {
    const only = weekReviewViewModel(
      {
        ...review(),
        lists: review().lists.map((entry) => ({
          ...entry,
          weeks: entry.weeks.map((pair) =>
            pair.week === 25
              ? {
                  ...pair,
                  years: [
                    { ...pair.years[0]!, topics: [{ topic: 'Seul', posts: 4, handles: ['a'] }] },
                    { ...pair.years[1]!, topics: [] },
                  ] as unknown as typeof pair.years,
                }
              : pair,
          ),
        })),
      },
      { year: 2026, list: 'fr' },
    );
    const topic = only?.panels.find((p) => p.week === 25)?.columns[0]?.topics[0];
    expect(topic?.otherCount).toBe('0');
    expect(topic?.comparison).toBe('absent en 2026');
  });

  it('links every medium to the days of that week it was in', () => {
    const row = vm()?.panels.find((p) => p.week === 25)?.columns[0]?.rows[0];
    expect(row?.days[0]?.href).toContain('/2025-06-15/actualites-du-');
    expect(row?.days[0]?.label).toBeTruthy();
  });

  it('links the week itself to the day pages behind it', () => {
    const column = vm()?.panels.find((p) => p.week === 25)?.columns[0];
    expect(column?.days).toHaveLength(2);
    expect(column?.days[0]?.href).toContain('/2025-06-15/actualites-du-');
  });

  it('carries the list through every link it builds', () => {
    const model = weekReviewViewModel(review(), { year: 2026, list: 'fr' });
    // The French list is the default and so is never named in an address.
    const panel = model?.panels.find((p) => p.week === 25);
    expect(panel?.columns[0]?.days[0]?.href).not.toContain('liste=');
  });
});

describe('weekReviewViewModel — the 2025 review\'s own format', () => {
  it('groups the week nav into the four seasons, as the 2025 review did', () => {
    const seasons = vm()?.seasons ?? [];
    expect(seasons.map((s) => s.label)).toEqual(['❄️', '🌸', '☀️', '🍂']);
    const spring = seasons.find((s) => s.label === '🌸');
    expect(spring?.weeks[0]?.week).toBe(2);
    expect(spring?.weeks.at(-1)?.week).toBe(14);
  });

  it('puts week 1 with the winter, which is where the year’s turn leaves it', () => {
    const winter = vm()?.seasons.find((s) => s.label === '❄️');
    expect(winter?.weeks.map((w) => w.week)).toContain(1);
    expect(winter?.weeks.map((w) => w.week)).toContain(53);
  });

  it('renders every week as its own section, not one at a time', () => {
    const model = vm();
    expect(model?.sections.length).toBe(model?.weeks.length);
    expect(model?.sections[0]?.anchor).toBe('semaine-1');
  });

  it('heads a section the way the 2025 review headed it', () => {
    const section = vm()?.sections.find((s) => s.week === 25);
    expect(section?.columns[0]?.heading).toBe('Semaine 2025-S25');
    expect(section?.columns[1]?.heading).toBe('Semaine 2026-S25');
  });

  it('states the articles read and the engagement they drew', () => {
    const column = vm()?.sections.find((s) => s.week === 25)?.columns[0];
    expect(column?.tally).toBe('70 articles analysés — Engagement total : 18\u202f718');
  });

  it('quotes the week’s most relayed article with its source', () => {
    const headline = vm()?.sections.find((s) => s.week === 25)?.columns[0]?.headline;
    expect(headline?.quote).toContain('Le fait marquant de la semaine');
    expect(headline?.source).toBe('— a');
    expect(headline?.href).toContain('/2025-06-16/actualites-du-');
  });

  it('scores the dominant themes by engagement, as the 2025 review scored them', () => {
    const topics = vm()?.sections.find((s) => s.week === 25)?.columns[0]?.topics ?? [];
    expect(topics[0]?.count).toBe('4\u202f000');
    // Five is what the 2025 review showed.
    expect(topics.length).toBeLessThanOrEqual(5);
  });
});

describe('weekReviewViewModel — the year’s themes, face to face', () => {
  it('sums every week, so the figure is the year and not one week of it', () => {
    const butterfly = vm()?.butterfly;
    // The fixture holds 2025 for week 25 alone and 2026 for all three, so the
    // sums must differ: 4 000 on one side, 2 × 1 000 on the other.
    const gaza = butterfly?.rows.find((r) => r.label.includes('Gaza'));
    expect(gaza?.left.count).toBe('4\u202f000');
    expect(gaza?.right.count).toBe('2\u202f000');
  });

  it('faces the two years across one shared scale', () => {
    const butterfly = vm()?.butterfly;
    const gaza = butterfly?.rows.find((r) => r.label.includes('Gaza'));
    const justice = butterfly?.rows.find((r) => r.label.includes('Justice'));
    expect(gaza?.left.width).toBe(100);
    // 2 000 against the same 4 000 maximum.
    expect(gaza?.right.width).toBe(50);
    // Justice: 1 000 in 2025 on the same scale.
    expect(justice?.left.width).toBe(25);
  });

  it('names which side is which year', () => {
    expect(vm()?.butterfly.leftYear).toBe('2025');
    expect(vm()?.butterfly.rightYear).toBe('2026');
  });

  it('orders the themes by what both years gave them together', () => {
    const rows = vm()?.butterfly.rows ?? [];
    const totals = rows.map((r) => r.total);
    expect([...totals].sort((a, b) => b - a)).toEqual(totals);
  });

  it('says in words which way each theme leaned', () => {
    // Justice: 1 000 in 2025 against 2 000 in 2026.
    const justice = vm()?.butterfly.rows.find((r) => r.label.includes('Justice'));
    expect(justice?.lean).toBe('2× plus en 2026');
    // Gaza leans the other way: 4 000 against 2 000.
    const gaza = vm()?.butterfly.rows.find((r) => r.label.includes('Gaza'));
    expect(gaza?.lean).toBe('2× plus en 2025');
  });

  it('puts a percentage on a gap too small to be a multiple', () => {
    // A year's totals are large and steady, so 45 138 against 58 608 is a real
    // move, not noise: calling it level would hide one of the year's biggest.
    expect(leanOf(45_138, 58_608, 2025, 2026)).toBe('+30 % en 2026');
    expect(leanOf(58_608, 45_138, 2025, 2026)).toBe('+30 % en 2025');
  });

  it('calls level only what is level', () => {
    expect(leanOf(100_000, 103_000, 2025, 2026)).toBe('autant les deux années');
    expect(leanOf(100_000, 112_000, 2025, 2026)).toBe('+12 % en 2026');
  });

  it('keeps a theme only one year ever carried', () => {
    const model = weekReviewViewModel(
      {
        ...review(),
        lists: review().lists.map((entry) => ({
          ...entry,
          weeks: entry.weeks.map((pair) =>
            pair.week === 25 && pair.years[0]
              ? {
                  ...pair,
                  years: [
                    {
                      ...pair.years[0],
                      topics: [{ topic: 'Seul en 2025', posts: 1, engagement: 9, handles: [] }],
                    },
                    pair.years[1],
                  ] as unknown as typeof pair.years,
                }
              : pair,
          ),
        })),
      },
      { year: 2026, list: 'fr' },
    );
    const only = model?.butterfly.rows.find((r) => r.label === 'Seul en 2025');
    expect(only?.right.count).toBe('0');
    expect(only?.right.width).toBe(0);
    expect(only?.lean).toBe('absent en 2026');
  });
});
