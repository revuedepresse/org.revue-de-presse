import { z } from 'zod';

import {
  CREDENTIAL_KEYS,
  TIKTOK_APPS,
  variableNameFor,
  withSelectedApp,
} from './tiktok/appSelection.ts';

const PUBLISH_ONLY_KEYS = [
  'TIKTOK_CLIENT_KEY',
  'TIKTOK_CLIENT_SECRET',
  'TIKTOK_REFRESH_TOKEN',
] as const;

const optionalSecret = z
  .string()
  .min(1)
  .optional()
  .or(z.literal('').transform(() => undefined));

const EnvSchema = z.object({
  TIKTOK_CLIENT_KEY:          optionalSecret,
  TIKTOK_CLIENT_SECRET:       optionalSecret,
  TIKTOK_REFRESH_TOKEN:       optionalSecret,
  TIKTOK_SECRET_ROTATOR_PAT:  z
    .string()
    .min(1)
    .optional()
    .or(z.literal('').transform(() => undefined)),
  PUBLISH_MODE:               z
    .enum(['inbox'], {
      error: 'PUBLISH_MODE accepte uniquement « inbox » : pour publier publiquement, utilisez /studio/tiktok.',
    })
    .default('inbox'),
  NUXT_CAPTURE_URL:           z
    .string()
    .url()
    .default('https://revue-de-presse.org')
    .or(z.literal('').transform(() => 'https://revue-de-presse.org')),
  API_BASE_URL:               z
    .string()
    .url()
    .default('https://api.revue-de-presse.org')
    .or(z.literal('').transform(() => 'https://api.revue-de-presse.org')),
  API_CLIENT_SECRET:          z.string().min(1, 'API_CLIENT_SECRET required'),
  DRY_RUN:                    z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  PUBLISH_AGAIN:              z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  DATE_OVERRIDE:               z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'DATE_OVERRIDE must be YYYY-MM-DD')
    .optional()
    .or(z.literal('').transform(() => undefined)),
  TIKTOK_APP:                 z.enum(TIKTOK_APPS).default('production'),
  PUBLISHER_LIST:             z.enum(['fr', 'coop-medias', 'us']).default('fr'),
  ITEMS_PER_VIDEO:            z.coerce
    .number()
    .int('ITEMS_PER_VIDEO must be a whole number')
    .min(1, 'ITEMS_PER_VIDEO must rank at least one post')
    .max(20, 'ITEMS_PER_VIDEO must not exceed 20')
    .default(3),
  VIDEO_FPS:                  z.coerce
    .number()
    .int('VIDEO_FPS must be a whole number')
    .min(24, 'VIDEO_FPS must be at least 24')
    .max(60, 'VIDEO_FPS must not exceed 60')
    .default(60),
  LOG_LEVEL:                  z.string().default('info'),
  VETTING_HTML_READER:        z.preprocess(
    (value) => value === '' ? undefined : value,
    z.enum(['custom', 'cheerio'], { error: 'accepts custom or cheerio only' }).default('custom'),
  ),
  OUT_VARIANT:                z
    .string()
    .regex(/^[a-z0-9][a-z0-9-]*$/, 'OUT_VARIANT must match [a-z0-9][a-z0-9-]*')
    .optional()
    .or(z.literal('').transform(() => undefined)),
})
  .superRefine((env, ctx) => {
    if (env.DRY_RUN) {

      return;

    }

    for (const key of PUBLISH_ONLY_KEYS) {
      if (env[key] === undefined) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [key],
          message: `${key} required`,
        });
      }
    }
  });

export type Env = z.infer<typeof EnvSchema>;

export function loadEnv(): Env {
  const source = withSelectedApp(process.env);
  const parsed = EnvSchema.safeParse(source);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => {
        const key = String(i.path[0] ?? '');
        const named = (CREDENTIAL_KEYS as readonly string[]).includes(key)
          ? variableNameFor(key as (typeof CREDENTIAL_KEYS)[number], source.TIKTOK_APP as never)
          : i.path.join('.') || '(root)';

        return `  - ${named}: ${i.message.replace(key, named)}`;
      })
      .join('\n');
    throw new Error(`Invalid environment:\n${issues}`);
  }
  return parsed.data;
}
