import { join, resolve } from 'node:path';
import { z } from 'zod';

import { PRODUCTION_ORIGIN, htmlPathFor, normalizeOrigin } from '@revue-de-presse/addresses/addresses';
import { publisherListFromKnownId } from '@revue-de-presse/addresses/publisher-lists';
import { localeForPublisherList } from '@revue-de-presse/social-shared/publisherLocale';
import { PUBLISHER_LISTS, type PublisherList } from '@revue-de-presse/social-shared/sidecar';

import { TIME_ZONE, yesterdayIn } from '@revue-de-presse/social-shared/publisherLocale';
import type { LockAdapter } from './thread/locks.ts';
import type { StateStoreAdapter } from './thread/stateStores.ts';

export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConfigError';
  }
}

const DEFAULT_API_BASE_URL = 'https://api.revue-de-presse.org';
const DEFAULT_MEMBERS_URL = 'https://coop-medias.org/les-medias-independants/';
const DEFAULT_APP_URL = 'https://play.google.com/store/apps/details?id=org.revue_2_presse';
const DEFAULT_NEWSLETTER_PATHS: Record<PublisherList, string> = {
  fr: '/lettre-quotidienne',
  'coop-medias': '/lettre-quotidienne-coop-medias',
  us: '/en-US/daily-newsletter',
};

// A blank line in the file means unset. Not a union with `''`: that loses each setting's own message.
const optionalOf = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => value === '' ? undefined : value, schema.optional());
const optional = optionalOf(z.string());
const address = optionalOf(z.url({ protocol: /^https?$/, error: 'must be an http or https URL' }));

const Schema = z.object({
  PUBLISH_MODE:             optionalOf(z.enum(['live', 'dry'], { error: 'accepts live or dry only' })),
  PUBLISHER_LIST:           z.enum(PUBLISHER_LISTS as [PublisherList, ...PublisherList[]], {
    error: `must name one of: ${PUBLISHER_LISTS.join(', ')}`,
  }),
  DATE_OVERRIDE:            optionalOf(z.iso.date('must be a day, YYYY-MM-DD')),
  THREADS_ACCESS_TOKEN:     optional,
  THREADS_USER_ID:          optional,
  THREADS_MEDIA_BASE_URL:   optionalOf(
                              z.url({ protocol: /^https$/, error: 'must be set to a public https URL' }),
                            ),
  // A URL minted elsewhere, used verbatim. The API mints one that expires and
  // cannot be guessed; a base URL serves the same file at a predictable name.
  THREADS_VIDEO_URL:        optionalOf(
                              z.url({ protocol: /^https$/, error: 'must be a public https URL' }),
                            ),
  THREADS_MEDIA_DIR:        z.string({ error: 'must be set' }).min(1, 'must be set'),
  THREADS_RENDER_DIR:       optional,
  THREADS_LOCK_ADAPTER:     optionalOf(z.enum(['custom', 'proper-lockfile'], {
    error: 'accepts custom or proper-lockfile only',
  })),
  THREADS_STATE_STORE_ADAPTER: optionalOf(z.enum(['custom', 'sqlite'], {
    error: 'accepts custom or sqlite only',
  })),
  API_BASE_URL:             address,
  API_CLIENT_SECRET:        optional,
  NUXT_PUBLIC_SITE_ORIGIN:  address,
  APP_URL:                  address,
  APP_URL_EN_US:            address,
  NEWSLETTER_URL:           address,
  NEWSLETTER_URL_COOP_MEDIAS: address,
  NEWSLETTER_URL_US:        address,
  COOP_MEDIAS_MEMBERS_URL:  address,
  LOG_LEVEL:                z.preprocess(
    (value) => typeof value === 'string' ? value.toLowerCase() : value,
    optionalOf(z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'], {
      error: 'must be a log level: fatal, error, warn, info, debug, trace or silent',
    })),
  ),
  TZ:                       optional,
});

export const SETTINGS: readonly string[] = Object.keys(Schema.shape);

export type Env = {
  publishMode: 'live' | 'dry';
  list: PublisherList;
  date: string;
  renderDir: string;
  statePath: string;
  lockAdapter: LockAdapter;
  stateStoreAdapter: StateStoreAdapter;
  mediaDir: string;
  mediaBaseUrl: string | undefined;
  /** Used verbatim when present, in place of one built from mediaBaseUrl. */
  videoUrl: string | undefined;
  accessToken: string;
  userId: string;
  apiBaseUrl: string;
  apiClientSecret: string;
  dayUrl: string;
  appUrl: string;
  newsletterUrl: string;
  membersUrl: string;
  logLevel: string;
};

export { fileBaseFor } from '@revue-de-presse/social-shared/sidecar';

// The only place the record's address is derived: a second one could post a day twice.
// A shared path makes a different store format fail closed rather than start an empty history.
export function statePathFor(renderDir: string): string {
  return join(renderDir, 'threads-state.json');
}


/** Relative directories are read from `moduleDir`, never from the working directory. */
export function loadEnv(
  source: Record<string, string | undefined>,
  { moduleDir, now = new Date() }: { moduleDir: string; now?: Date },
): Env {
  const parsed = Schema.safeParse(source);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`);
    throw new ConfigError(`invalid environment:\n${issues.join('\n')}`);
  }

  const env = parsed.data;
  const publishMode = env.PUBLISH_MODE ?? 'dry';
  if (publishMode === 'live') {
    const missing = (['THREADS_ACCESS_TOKEN', 'THREADS_USER_ID', 'API_CLIENT_SECRET'] as const)
      .filter((key) => env[key] === undefined);
    if (missing.length > 0) throw new ConfigError(`publishing needs ${missing.join(', ')}`);
  }

  if (env.THREADS_MEDIA_BASE_URL === undefined && env.THREADS_VIDEO_URL === undefined) {
    throw new ConfigError(
      'set THREADS_VIDEO_URL to a minted URL, or THREADS_MEDIA_BASE_URL to serve one',
    );
  }

  const list = env.PUBLISHER_LIST;
  const locale = localeForPublisherList(list);
  const date = env.DATE_OVERRIDE ?? yesterdayIn(TIME_ZONE[locale], now);
  const renderDir = resolve(moduleDir, env.THREADS_RENDER_DIR ?? '../tiktok/out');
  const lockAdapter = env.THREADS_LOCK_ADAPTER ?? 'custom';
  const stateStoreAdapter = env.THREADS_STATE_STORE_ADAPTER ?? 'custom';
  const origin = normalizeOrigin(env.NUXT_PUBLIC_SITE_ORIGIN ?? PRODUCTION_ORIGIN);
  const newsletters: Record<PublisherList, string | undefined> = {
    fr: env.NEWSLETTER_URL,
    'coop-medias': env.NEWSLETTER_URL_COOP_MEDIAS,
    us: env.NEWSLETTER_URL_US,
  };
  const appUrl = locale === 'en-US'
    ? env.APP_URL_EN_US ?? `${DEFAULT_APP_URL}&hl=en`
    : env.APP_URL ?? DEFAULT_APP_URL;

  return {
    publishMode,
    list,
    date,
    renderDir,
    statePath: statePathFor(renderDir),
    lockAdapter,
    stateStoreAdapter,
    mediaDir: resolve(moduleDir, env.THREADS_MEDIA_DIR),
    mediaBaseUrl: env.THREADS_MEDIA_BASE_URL,
    videoUrl: env.THREADS_VIDEO_URL,
    accessToken: env.THREADS_ACCESS_TOKEN ?? '',
    userId: env.THREADS_USER_ID ?? '',
    apiBaseUrl: env.API_BASE_URL ?? DEFAULT_API_BASE_URL,
    apiClientSecret: env.API_CLIENT_SECRET ?? '',
    dayUrl: `${origin}${htmlPathFor({ day: date, list: publisherListFromKnownId(list) })}`,
    appUrl,
    newsletterUrl: newsletters[list] ?? `${origin}${DEFAULT_NEWSLETTER_PATHS[list]}`,
    membersUrl: env.COOP_MEDIAS_MEMBERS_URL ?? DEFAULT_MEMBERS_URL,
    logLevel: env.LOG_LEVEL ?? 'info',
  };
}
