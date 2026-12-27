import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@design-system': fileURLToPath(new URL('../design-system/src', import.meta.url)),
    },
  },
  test: {
    // The suite describes the site with the edition flag set, which is where
    // this branch is going. The three specs that pin what the site serves
    // *before* it is set — edition-prefixes, edition-prefix-redirect's
    // unpublished block, pages-serve-every-address in both states — clear it
    // themselves, so a claim about the unflagged site is always explicit.
    env: { NUXT_PUBLIC_US_EDITION_ENABLED: 'true' },
    environment: 'node',
    include: ['**/*.spec.ts'],
    exclude: ['**/node_modules/**', '**/.nuxt/**', '**/.output/**', '**/dist/**'],
  },
});
