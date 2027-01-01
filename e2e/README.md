# @revue-de-presse/e2e

Playwright Test suite exercising the `nuxt/` app.

## One-time setup

```bash
cd e2e
pnpm install
pnpm install-browsers
```

`install-browsers` downloads ~140 MB of Chromium and system libs.

## Running

Build the app first (the suite runs against a production build, not dev):

```bash
pnpm --filter @revue-de-presse/nuxt-app build
```

Then from `e2e/`:

```bash
pnpm test                  # everything: functional + perf
pnpm test:functional       # functional only (~3-5 min)
pnpm test:perf             # perf only (~15-30 min)
pnpm test:ui               # Playwright UI mode — best for debugging
pnpm test:headed           # watch the browser
```

Filtering by project:

```bash
pnpm test --project='nuxt-*'        # all Nuxt projects
pnpm test --project='*-desktop-*'   # desktop viewport only
pnpm test --project='*-mobile-*'    # mobile viewport only
```

Lighthouse, the engine behind PageSpeed Insights, on one page of each kind:

```bash
pnpm test --project='nuxt-mobile-perf' --grep '@each-kind' --workers=1
```

A push that changes what a page is made of runs exactly this, and is refused
when a score is under its floor (`support/perf/budgets.ts`) or a page logs an
error. The full reports are left in `reports/lighthouse-pushed/`. It measures
the build being pushed; how real visitors fare, and how long the host lets a
browser keep a file, only PageSpeed Insights can tell.

Seed override for calendar traversal:

```bash
E2E_SEED=99 pnpm test:functional
```

## Against a deployment

`csp-check.mjs` reports whatever a deployed page's own Content-Security-Policy
refuses, and exits non-zero if anything is refused under enforcement:

```bash
pnpm csp:check                                    # the production origin
BASE_URL=https://<deploy-preview> pnpm csp:check  # a preview, or given paths
```

It needs a deployment rather than `make preview`: the platform adds its metrics
beacon to the HTML at the edge, so the one script element the server does
not write is absent from a local build.

## Env vars

The mock intercepts `/api/highlights` in the browser before the apps reach
upstream, so no real credentials are needed. The app still requires
`API_BASE_URL` and `API_CLIENT_SECRET` to be set at boot. The Playwright
`webServer` config sets these to `http://unused.test` / `unused`
automatically.

## Design-system dependency

The suite selects on `data-testid` attributes that live in the component
source. If those attributes go missing from the generated output, the
suite breaks.

## Reports

`reports/` (gitignored) holds per-run web-vitals and Lighthouse output
keyed by `{app, viewport, route}`. CI uploads these as workflow artifacts
on failure.
