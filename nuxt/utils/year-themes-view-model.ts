import { datedPath, type YearReviewVariant } from './addresses';
import type { PublisherListId } from './publisher-lists';
import type { YearThemes } from './year-themes-artifact';

export type CardHeadline = { quote: string; source: string; href: string; day: string };

export type CardSide = {
  year: string;
  count: string;
  articles: string;
  // Percentage of the larger side, so the two bars share one scale.
  width: number;
  headline?: CardHeadline;
};

export type CardChoice = { label: string; correct: boolean };

export type ThemeCard = {
  topic: string;
  position: string;
  question: string;
  choices: [CardChoice, CardChoice];
  // 'level' when the two years are too close for either answer to be wrong.
  answer: 'left' | 'right' | 'level';
  sides: [CardSide, CardSide];
  verdict: string;
};

export type YearThemesViewModel = {
  heading: string;
  note: string;
  cards: ThemeCard[];
};

// A year is level within five percent: a year's totals are large and steady, so
// a smaller gap is a real move rather than noise.
const LEVEL = 0.05;

const number = (value: number): string =>
  Math.round(value).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f');

const verdictOf = (left: number, right: number, years: [number, number]): string => {
  if (left === 0 && right === 0) return 'jamais abordé';
  if (right === 0) return `absent en ${years[1]}`;
  if (left === 0) return `absent en ${years[0]}`;

  const largest = Math.max(left, right);
  const smallest = Math.min(left, right);
  if ((largest - smallest) / largest <= LEVEL) return 'autant les deux années';

  const year = left > right ? years[0] : years[1];
  const times = largest / smallest;
  if (times >= 2) return `${Math.round(times)}× plus en ${year}`;
  return `+${Math.round(((largest - smallest) / smallest) * 100)} % en ${year}`;
};

const headlineOf = (
  headline: { text: string; handle: string; day: string } | undefined,
  list: PublisherListId,
): CardHeadline | undefined => {
  if (!headline) return undefined;
  const query = list === 'presse-francaise' ? '' : `?liste=${list}`;
  return {
    quote: `« ${headline.text} »`,
    source: `— ${headline.handle}`,
    href: `${datedPath(headline.day)}${query}`,
    day: headline.day,
  };
};

export const yearThemesViewModel = (
  themes: YearThemes,
  variant: YearReviewVariant,
): YearThemesViewModel | undefined => {
  const entry = themes.lists.find((candidate) => candidate.list === variant.list);
  if (!entry || entry.themes.length === 0) return undefined;

  const years = themes.years;

  const cards: ThemeCard[] = entry.themes.map((theme, index) => {
    const [left, right] = theme.years;
    const largest = Math.max(left.engagement, right.engagement);
    const smallest = Math.min(left.engagement, right.engagement);
    const level = largest === 0 || (largest - smallest) / largest <= LEVEL;
    const answer = level ? 'level' : left.engagement > right.engagement ? 'left' : 'right';

    const sideOf = (side: typeof left): CardSide => ({
      year: String(side.year),
      count: number(side.engagement),
      articles: `${number(side.articles)} article${side.articles > 1 ? 's' : ''}`,
      width: largest > 0 ? Math.round((side.engagement / largest) * 100) : 0,
      ...(headlineOf(side.headline, variant.list)
        ? { headline: headlineOf(side.headline, variant.list) }
        : {}),
    });

    return {
      topic: theme.topic,
      position: `${index + 1} / ${entry.themes.length}`,
      question: 'Quelle année a le plus relayé ce thème ?',
      // A level theme has no wrong answer: marking one of two honest readings
      // wrong would be the figure lying to make a game of itself.
      choices: [
        { label: String(years[0]), correct: level || answer === 'left' },
        { label: String(years[1]), correct: level || answer === 'right' },
      ],
      answer,
      sides: [sideOf(left), sideOf(right)],
      verdict: verdictOf(left.engagement, right.engagement, years),
    };
  });

  return {
    heading: `${years[0]} ou ${years[1]} ?`,
    note: `Un thème à la fois. Devinez laquelle des deux années l’a le plus relayé, ou passez directement à la réponse.`,
    cards,
  };
};
