import type { PublisherListId } from './publisher-lists';
import { themesOf, type ThemeDay, type YearTheme } from './year-themes';

export type YearThemesList = {
  list: PublisherListId;
  themes: YearTheme[];
};

export type YearThemes = {
  years: [number, number];
  lists: YearThemesList[];
};

export type YearThemesInput = {
  years: [number, number];
  days: Record<PublisherListId, ThemeDay[]>;
};

export const buildYearThemes = (input: YearThemesInput): YearThemes => ({
  years: input.years,
  lists: (Object.keys(input.days) as PublisherListId[]).map((list) => ({
    list,
    themes: themesOf(input.days[list] ?? [], input.years),
  })),
});
