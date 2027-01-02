import { z } from 'zod';

const EnvSchema = z.object({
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
  DATE_OVERRIDE:               z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'DATE_OVERRIDE must be YYYY-MM-DD')
    .optional()
    .or(z.literal('').transform(() => undefined)),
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
});

export type Env = z.infer<typeof EnvSchema>;

export function loadEnv(): Env {
  const parsed = EnvSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `  - ${i.path.join('.') || '(root)'}: ${i.message}`)
      .join('\n');
    throw new Error(`Invalid environment:\n${issues}`);
  }
  return parsed.data;
}
