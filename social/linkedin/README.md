# @revue-de-presse/social-linkedin

CLI that posts the previous day's Revue de Presse top 10s to the LinkedIn
organization page once per day: one post for French media (`fr`) and, once
enabled in `LINKEDIN_PUBLISH_LISTS`, one for Coop-médias (`coop-medias`), each
ranked by end of day and inviting readers to that list's newsletter. Run from
cron in production.

## Posting identity

Posts are authored by a LinkedIn **organization page**, not a personal profile.

- **Organization URN:** `urn:li:organization:75720423` (the
  [Revue de Presse company page](https://www.linkedin.com/company/75720423/admin/settings/)).
- **Configured by:** the `LINKEDIN_ORGANIZATION_URN` env var. Defaults to the
  URN above; override in `.env.local` only if posting to a different page.
- **Sent to LinkedIn at:** `bin/post-daily-top10.ts` → `linkedinClient.createPost(...)`
  → the `author` field of the `/rest/posts` body.

The human who runs `make linkedin-bootstrap` is just the **credential carrier**:
they must be an admin of the organization above and they hold the
`w_organization_social` scope. From LinkedIn's perspective the post is
published by the organization, not by that admin's personal profile. The admin
never appears as the author and the post does not show up on their personal
feed.

If the credential admin leaves the organization, LinkedIn revokes the refresh
token and the daily cron starts failing with exit code 3. Recovery: bring a
new admin in, re-run `make linkedin-bootstrap` as that person.

## Quick start

```bash
cd social/linkedin
make install                 # pnpm install + seeds .env.local from .env.local.dist
# the template chooses nothing: fill in the LINKEDIN_*, API_*, LINKEDIN_PUBLISH_LISTS and
# the optional POST_*/NEWSLETTER_URL* values in .env.local. A blank optional drops its
# line; a blank required one is refused by name.
make linkedin-bootstrap      # one-time interactive OAuth (writes .linkedin-token.json)
make linkedin-post-dry       # smoke-test: render and log, no LinkedIn call
make linkedin-post           # production cron entry — posts yesterday's top 10
```

## CLI

```
post-daily-top10 [--date YYYY-MM-DD] [--list fr|coop-medias] [--force] [--dry-run]
  --date     Override the default (yesterday in $TZ).
  --list     Post one list only (default: the lists in LINKEDIN_PUBLISH_LISTS, which must name at least one).
  --force    Post even if the state file shows this date was already posted.
  --dry-run  Render the commentary and log it; do not call LinkedIn.
```

Each list is deduped and posted on its own: one already posted, or failing,
does not hold back the other. Exit codes, the worst across lists: `0` success /
dry-run, `1` already-posted (every list), `2` upstream failure, `3` LinkedIn
failure, `4` config invalid.

## Cron

```cron
# crontab of the account that owns the checkout.
# CHECKOUT is the repository root, not this directory; LOG_DIR is wherever
# that account may write.
LINKEDIN_LOG=/LOG_DIR/linkedin-post.log

30 5 * * * cd /CHECKOUT/social/linkedin && make linkedin-post >> $LINKEDIN_LOG 2>&1
```

05:30 Europe/Paris posts the previous calendar day's top 10.

### Running the lists as separate entries

Each list may run as its own scheduled entry (`--list fr`, `--list coop-medias`),
at the same minute, from the same directory. Those runs share `.linkedin-token.json`
and `.linkedin-state.json`, so both files are written through a per-call temp
name and the token exchange is taken under an advisory lock (`src/fileLock.ts`).
The run that acquires the lock refreshes; the one that waits finds the access
token it stored and spends no exchange of its own, which matters because
LinkedIn retires a refresh token the moment it issues the replacement.

Without that, on 2026-12-06 one run renamed the shared temp file away under
the other, which died with `ENOENT` before posting anything.

## Rotating credentials

The LinkedIn refresh token expires ~365 days after bootstrap. Re-run
`make linkedin-bootstrap` annually and copy the new `refresh_token` into
`.linkedin-token.json` on the production server (the CLI also rewrites this
file in place each run if LinkedIn returns a rotated value).

## Generating LinkedIn credentials

The operator needs admin rights on the LinkedIn organization page at
<https://www.linkedin.com/company/75720423/admin/settings/>.

1. Go to <https://www.linkedin.com/developers/apps> and create a new app.
   Associate it with the organization page above.
2. On the new app's **Products** tab, request:
   - **Share on LinkedIn** (gives `w_member_social`, needed during the bootstrap
     consent screen)
   - **Marketing Developer Platform** (unlocks `w_organization_social` and
     `r_organization_social` — the scopes the daily post uses). Approval can
     take a few business days.
3. On the **Auth** tab:
   - Copy `Client ID` → `LINKEDIN_CLIENT_ID` in `.env.local`.
   - Copy `Client Secret` → `LINKEDIN_CLIENT_SECRET`.
   - Add the redirect URL the operator will use for bootstrap (any URL the
     operator controls, e.g. `https://localhost:8080/callback`). Set the same
     value in `LINKEDIN_REDIRECT_URI`.
4. On the **Settings** tab, confirm the app is associated with the right
   organization page and that you appear as an admin.
5. Fill in `.env.local`, run `make linkedin-bootstrap`, then verify with
   `make linkedin-post-dry`.

Refresh tokens live ~365 days. Re-run `make linkedin-bootstrap` roughly once a
year; the CLI logs a warning when expiry is < 14 days away.

## Files written

- `.linkedin-token.json` (mode `0600`) — LinkedIn access + refresh tokens; rotated
  on every run.
- `.linkedin-state.json` — dedupe state + last 60 posts (date, list, post URN).

Both default paths are relative to the workspace and gitignored.

## Tests

```bash
make linkedin-test       # vitest run
make linkedin-typecheck  # tsc --noEmit
```

## License

[GNU General Public License v3.0](../../LICENSE) — same license as the rest of
the repository.

This workspace depends on the following third-party packages (all
GPL-3.0-compatible):

| Package                | License      | Role                              |
|------------------------|--------------|-----------------------------------|
| `linkedin-api-client`  | Apache-2.0   | LinkedIn REST + OAuth SDK         |
| `pino`                 | MIT          | Structured JSON logging           |
| `pino-pretty`          | MIT          | Dev-only pretty log transport     |
| `dotenv`               | BSD-2-Clause | `.env.local` loader               |
| `tsx`                  | MIT          | TypeScript runner for the CLI     |
| `typescript`, `vitest` | Apache-2.0 / MIT | Build + test tooling          |

## Forking this workspace

Everything that ties this CLI to the upstream Revue de Presse organization is
either env-driven (override in `.env.local`) or clearly localized in source.
Audit checklist when forking:

1. **LinkedIn organization** — set `LINKEDIN_ORGANIZATION_URN` to your own
   organization page URN (the URL fragment after `/company/` on the page admin
   settings). Update the credential-runbook URL in this README.
2. **LinkedIn app credentials** — your own `LINKEDIN_CLIENT_ID`,
   `LINKEDIN_CLIENT_SECRET`, `LINKEDIN_REDIRECT_URI` from your LinkedIn
   developer-portal app.
3. **Upstream data source** — set `API_BASE_URL` and `API_CLIENT_SECRET` to
   your own highlights API, or replace `src/revueDePresseClient.ts` with a
   client for whatever feed you want to publish. The renderer in
   `src/renderPost.ts` only needs an array of `{ screenName, url, text, date }`
   objects (see `src/types.ts`).
4. **Post footer + hashtag** — `POST_FOOTER_URL` is the app's store listing
   and `POST_HASHTAG` the closing tag; leave either blank to drop its line.
   The link to the day's own page is not configured: the post derives it from
   the day and the list it is rendering, so the sentence that promises the
   press review cannot open something else.
   Media are named by their Bluesky display name, looked up on
   `BLUESKY_PUBLIC_API_URL` (default `https://public.api.bsky.app`), or by
   their handle when that fails.
   `NEWSLETTER_URL_FR`, `NEWSLETTER_URL_COOP_MEDIAS` and `NEWSLETTER_URL_US`
   are each list's newsletter sign-up page, invited to right before the
   review link; blank drops it.
5. **Header copy + locale** — the French headers ("Top 10 des publications de
   presse les plus relayées sur Bluesky le {date} :" and its Coop-médias twin)
   and the newsletter invitations live at
   `src/renderPost.ts` and uses `Intl.DateTimeFormat('fr-FR', ...)` for the
   date. Edit both if you want a different language or framing — they're a
   handful of lines.
6. **Package name** — `package.json` is scoped to `@revue-de-presse/…`.
   Rename if you publish or fork into a different organization namespace.
7. **Cron user / paths** — the placeholders in the cron example above stand
   for whatever account owns the checkout and wherever it is installed;
   substitute your own.

Nothing else in `src/` or `bin/` is upstream-specific; the auth flow, atomic
file I/O, dedupe gate, token refresh, and error / exit-code logic are
general-purpose.
