import { FetchError } from 'ofetch';
import { say, sayProblem, type StudioLanguage, type StudioWord } from '~/utils/studio-messages';

/** What the page says in a request. */
export type Sent = Record<string, string | number | boolean | null | string[]>;

/** The code a failed call carries; none means nobody answered. */
export const problemIn = (error: unknown): string => {
  const code = error instanceof FetchError ? error.data?.data?.code : undefined;

  return typeof code === 'string' ? code : 'no-answer';
};

/** The page's language, and how its parts speak it. */
export function useStudio() {
  const language = useState<StudioLanguage>('studio-language');

  return {
    language,
    w: (word: StudioWord, values?: Record<string, string | number>) => say(language.value, word, values),
    problem: (code: string) => sayProblem(language.value, code),
    date: (seconds: number, zone?: string) =>
      new Intl.DateTimeFormat(language.value === 'fr' ? 'fr-FR' : 'en-GB', { dateStyle: 'long', timeStyle: 'short', timeZone: zone }).format(seconds * 1_000),
    ask: <T>(path: string, options: { method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'; query?: Sent; body?: Sent } = {}) =>
      $fetch<T>(`/api/studio/${path}`, { ...options, retry: 0 }) as Promise<T>,
  };
}
