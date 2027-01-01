# @revue-de-presse/social-tiktok

Daily 9:16 scroll capture of the Revue de presse top-10 publications, auto-posted to
[`@revue_2_presse`](https://www.tiktok.com/@revue_2_presse) on TikTok.

## One-time setup

1. Create a TikTok app at <https://developers.tiktok.com/apps/> with the **Login Kit**
   and **Content Posting API** products. Add
   `https://api.revue-de-presse.org/api/tiktok/oauth/callback` as the Redirect URI —
   exactly that string. TikTok's portal requires `https://` on a public domain
   (it rejects `http://`, `http://localhost`, and `https://localhost`), so we
   point at the API's public callback route (`app_tiktok_oauth_callback`,
   `PUBLIC_ACCESS`), which renders the incoming `code` + `state` as a plain
   HTML page for copy-paste back into the bootstrap CLI. Request scopes
   `user.info.basic` (under **Login Kit**) and `video.upload` (under
   **Content Posting API**). `video.publish` is gated behind TikTok's app
   audit and only appears in the Content Posting portal once that completes —
   add it later (and pass `TIKTOK_SCOPES=user.info.basic,video.upload,video.publish`
   to `make tiktok-bootstrap`) when the studio page at `/studio/tiktok` is to
   post publicly; this publisher never does. Add `@revue_2_presse` as a
   Sandbox tester.
2. Install workspace dependencies. This also seeds `.env.local` from the template
   if it's missing:
   ```
   make tiktok-install
   ```
3. Open `social/tiktok/.env.local` and fill in:
   - `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET` — from the TikTok developer portal.
     The bootstrap doesn't talk to TikTok's token endpoint directly anymore (the
     API server does), but `TIKTOK_CLIENT_SECRET` is still needed locally for
     the daily refresh-token rotation in `make tiktok-post`.
   - `API_CLIENT_SECRET` — the client secret the upstream API issues for minting
     tokens. Required by the bootstrap to call the API's
     `app_tiktok_oauth_exchange` route, which sits behind `ROLE_USER`.
4. Run the interactive OAuth bootstrap to obtain the long-lived refresh token:
   ```
   make tiktok-bootstrap
   ```
   The CLI opens the TikTok authorize page in your browser. Sign in as
   `@revue_2_presse` and approve the scopes; TikTok will redirect to
   `https://api.revue-de-presse.org/api/tiktok/oauth/callback?code=…&state=…`,
   which the API renders as an HTML page showing the code, state, and full
   callback URL. Copy any of those back into the CLI prompt. The CLI mints a
   Bearer token against `/api/token` (using `API_CLIENT_SECRET`), POSTs
   `{code, code_verifier, redirect_uri}` to `/api/tiktok/oauth/exchange`,
   persists the returned `refresh_token` into `social/tiktok/.env.local` as
   `TIKTOK_REFRESH_TOKEN`, and prints the `gh secret set` commands to seed CI.

## Daily run

- **Scheduled**: once a day, from the deployment's shared checkout, as the
  equivalent of `make -C social/tiktok post-all` — one video per publisher
  list (`fr`, then `coop-medias`), in sequence. A list that fails does not
  stop the ones after it.
- **One list**: `PUBLISHER_LIST=coop-medias make tiktok-post` (`fr` by default).
- **Render only** (no TikTok POST): `make tiktok-post-dry`, or
  `make -C social/tiktok post-all-dry` for every list.

## What a run publishes

| `PUBLISH_MODE` | Behavior |
|---|---|
| `inbox` (the only value) | Video lands in the `@revue_2_presse` TikTok inbox; finalise the post in the app. The CLI prints the suggested caption to stdout and writes it beside the video as `<date>[-<list>].caption.txt`, with the record of the publications the video shows as `<date>[-<list>].photographed.json`. |

The caption names the publications the capture photographed, read off the
page's own profile links as the pan reaches them, so it covers the video and
can cover nothing else. Before the render, the day's ranking is read from the
API and compared with what the page showed: a page answering with another
reading — a cache that has not caught up, a ranking the day did not have yet —
stops the run (exit 16) rather than producing a video the caption, the
newsletter and the site all disagree with.

The `.photographed.json` record lists those publications in the order the pan
reaches them, not in ranking order, each with its link and text, along with the
day, the list and the ranking the API was asked for. It is written on a dry run
too. A run removes the record left by an earlier one before it captures
anything, so a run that fails during or after the capture never leaves a
record describing another video.

Posting publicly is the studio page's job (`/studio/tiktok`), which holds the
`video.publish` scope and the privacy choice TikTok requires a human to make.
Any other `PUBLISH_MODE` is rejected by env validation (exit 2) and nothing is
rendered or posted.

### The tail of a caption

The caption's last lines carry the day's first three sources, as hashtags and
— where the account has been vetted — as mentions on the line below. The body
keeps naming all ten sources; only the tagging is narrowed.

## Vetting the accounts a caption may mention

```bash
pnpm exec tsx bin/vet-accounts.ts              # every publisher
pnpm exec tsx bin/vet-accounts.ts integrale.fr # only the publishers named
```

An outlet is mentioned only where its own site declares the account. The
command reads the publisher's home, `/about`, `/about-us` and `/contact`,
takes every `tiktok.com/@…` link it finds, confirms each against TikTok's
public oEmbed endpoint, and keeps the one the publisher claims as its own
(schema.org `sameAs`) or that answers to the outlet's name. Where the
evidence admits two readings equally well, nothing is stored and the pair is
logged for a person to settle.

The same crawl vets Threads accounts, from `threads.net/@…` and
`threads.com/@…` links, and stores them under their own platform. Threads'
oEmbed carries no name and refuses some profiles that exist, so a link there
is not enough: the publisher claims the account in `sameAs`, or the profile's
own page names the publisher's address. Anything else, a matching name
included, is left to a person.

An account a person vouches for is committed, in `src/tiktokMentions.ts` or
`src/threadsAccounts.ts`. The run records it even where the crawl found no
account or could read no page, unless the platform proves the account gone.

TikTok's API cannot help here: `is_verified` is exposed only through the
Research API, which is restricted to approved academic access. oEmbed proves
a handle exists and gives its canonical spelling; it says nothing about who
runs it, so a handle that merely resolves is never mentioned.

Verdicts live with the API, which owns the table and serves it on two
authenticated routes: `GET /api/vetted-accounts` for the accounts a caption
may name, and `POST /api/vetted-accounts` for a run's conclusions. Both use
the Bearer token this package already mints with `API_CLIENT_SECRET`, so no
database credential reaches the publisher. The committed map in
`src/tiktokMentions.ts` is the seed and the fallback: when the API cannot be
reached, a run logs the fact and mentions what that map holds rather than
dropping every mention.

## Mailing the captions

`PUBLISH_MODE=inbox` means a human finalises the post: the caption is pasted
in the TikTok app, beside the video waiting in the inbox, along with the
first free soundtrack the platform offers that day. The caption therefore has
to reach whoever is holding the phone.

- **Scheduled**: once a day, after the render, as the equivalent of
  `make -C social/tiktok mail-captions`. One message carries every list the
  day produced.
- **One day**: `make mail-captions DATE=2026-12-19`. The date defaults to
  yesterday in `Europe/Paris`, which is how the publisher names what it
  writes.
- **See it without sending**: `make mail-captions-print`, which composes on
  stdout and needs no mail server at all.

The message is plain UTF-8 text: each caption under the list and the day it
covers, verbatim and undecorated, so what is selected on a phone is exactly
what pastes into the post. The day is in the heading because the inbox holds
every video a run left unpublished, previous days' included, and the pan
carries that day in every frame: the two are what a caption is matched to a
video by.

Encryption is not this script's doing. The mail server it hands the message
to is configured to re-wrap anything addressed to `CAPTION_MAIL_RECIPIENT` as
PGP/MIME, against that address's OpenPGP key. Because that arrangement lives
outside this repository and can be changed without anything here noticing,
the script reads the server's header-check map named by
`CAPTION_MAIL_FILTER_MAP` and **refuses to send** unless it can see the
recipient routed through a filter there, ignoring commented-out rules.

What that check can and cannot promise is worth being precise about. It reads
the map file, so it does not know whether the server still references that map,
whether the server has been reloaded since the map was edited, or which header
the rule matches on. Nor can it see the filter fail once the message reaches
it — a filter that delivers in the clear rather than losing a message it cannot
encrypt will do so without consulting anything here. The check closes the
likely clerical failures, not every one.

| `.env.local` key | Meaning |
|---|---|
| `CAPTION_MAIL_RECIPIENT` | Who the captions go to. Also selects the encryption key, since the server routes on this address. Empty: the script refuses with exit 65 rather than mailing. |
| `CAPTION_MAIL_SENDER` | The `From:` the mail carries. Defaults to the recipient. |
| `CAPTION_MAIL_SUBJECT_PREFIX` | Leading text of the subject, before the date. Defaults to « Légendes TikTok ». |
| `CAPTION_MAIL_FILTER_MAP` | The server's header-check map, read to confirm it would encrypt. No default. |

### Mail failure exit codes

| Code | Meaning |
|---|---|
| 64 | Usage — the date was not `YYYY-MM-DD` |
| 65 | `CAPTION_MAIL_RECIPIENT` is not set |
| 66 | That date produced no caption worth mailing |
| 67 | The server is not configured to encrypt to the recipient — nothing sent |
| 68 | The mail server refused the message |
| 69 | A caption is there but could not be read, or the message could not be assembled — nothing sent |

## Failure exit codes

| Code | Meaning |
|---|---|
| 2 | Invalid env (zod) — see stderr |
| 10 | Pre-flight invariant failed (intro/outro/post-item) |
| 11 | Playwright navigation to `NUXT_CAPTURE_URL` failed |
| 12 | Playwright produced no `.webm` |
| 13 | `ffmpeg` failed |
| 14 | Caption file or photographed-publications record could not be written |
| 15 | The pan render failed |
| 16 | The page captured does not show the ranking the API serves for that day — nothing rendered, nothing posted |
| 20 | `refresh_token` rejected — re-run `make tiktok-bootstrap` |
| 21 | `client_key` / `client_secret` rejected |
| 22 | TikTok init non-2xx |
| 23 | TikTok upload PUT non-2xx |
| 24 | TikTok status terminal `FAILED` (TikTok-provided `fail_reason` in stderr) |
| 25 | TikTok status poll timed out (90 s) |
| 26 | Refresh-token rotation write-back failed (publish may have succeeded — new token printed to stderr) |
| 1 | Any other uncaught error |

## Where the refresh token lives

| Surface | Path / store |
|---|---|
| Local dev | `social/tiktok/.env.local` (gitignored) |
| Publishing studio | the same file, which `NUXT_TIKTOK_TOKEN_FILE` has to name |
| CI | GitHub Actions repository secret `TIKTOK_REFRESH_TOKEN`, rotated each run via the `TIKTOK_SECRET_ROTATOR_PAT` PAT (`gh secret set`) |

TikTok rotates the refresh_token on every `grant_type=refresh_token` exchange, so it
is rewritten on each daily run. The 365-day TTL means annual manual re-auth is needed
if the daily run is skipped for that long.

See the project's design and implementation notes maintained alongside the publisher.
