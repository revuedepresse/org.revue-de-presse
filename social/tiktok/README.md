# @revue-de-presse/social-tiktok

Two things run here:

- the **daily video**, a 9:16 scroll capture of the day's top 10 with its
  caption, which a person posts by hand on
  [`@revue_2_presse`](https://www.tiktok.com/@revue_2_presse);
- the **studio worker**, which makes the videos people ask for on the site's
  studio page, from their own Bluesky posts.

Neither calls TikTok. What people post from the studio is sent by the API, on
their own authorisation.

## Setup

`make tiktok-install` installs the workspace and seeds `.env.local` from its
template. `API_CLIENT_SECRET`, the secret the API issues for minting tokens, is
for the daily video; `STUDIO_WORKER_KEY`, good for the studio's videos and
nothing else, goes in `.env.studio.local`, the
only file the studio worker reads. The TikTok credentials an older `.env.local` holds
are no longer read and can be removed.

## The studio worker

`make tiktok-studio` takes the videos that wait, one after the other, and
stops. Run it every minute, never two at once. It claims nothing while a daily
video is being made. It draws the site's own post card, with the site's styles,
and scrolls at the daily video's pace for a minute at most; a picture is fetched only from Bluesky's own picture host.

It exits 0 when every video it took was made, 1 when one was not (the page
tells the person, who can ask again), 2 when `STUDIO_WORKER_KEY` is missing.

## Daily video

- **Scheduled**: once a day, as `make -C social/tiktok post-all`: one video
  per publisher list (`fr`, then `coop-medias`), in sequence.
- **One list**: `PUBLISHER_LIST=coop-medias make tiktok-post` (`fr` by default).

Each video is written with its caption (`<date>[-<list>].caption.txt`) and the
record of the publications it shows (`<date>[-<list>].photographed.json`). A
second run of the same day finds them and makes nothing.

The caption names the publications the capture photographed, read off the
page's own profile links as the pan reaches them, so it covers the video and
can cover nothing else. Before the render, the day's ranking is read from the
API and compared with what the page showed: a page answering with another
reading — a cache that has not caught up, a ranking the day did not have yet —
stops the run (exit 16) rather than producing a video the caption, the
newsletter and the site all disagree with.

The `.photographed.json` record lists those publications in the order the pan
reaches them, not in ranking order, each with its link and text, along with the
day, the list and the ranking the API was asked for. A run removes the record left by an earlier one before it captures
anything, so a run that fails during or after the capture never leaves a
record describing another video.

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

A person posts the daily video: the caption is pasted in the TikTok app, along
with the first free soundtrack the platform offers that day. The caption
therefore has to reach whoever is holding the phone.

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
what pastes into the post. The day is in the heading because the pan carries
it in every frame: the two are what a caption is matched to a video by.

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
| `CAPTION_MAIL_VIDEO_BASE_URL` | A private address the videos can be fetched under. Set, each caption is followed by the address of its video. |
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
| 21 | The site does not publish that list's edition yet |
| 1 | Any other uncaught error |

See the project's design and implementation notes maintained alongside the publisher.
