# @revue-de-presse/social-threads

Posts the daily 9:16 scroll capture to Threads as a seven-post thread.

Authorization, publishing and the App Review test calls all run from here;
`make help` lists the targets. The package is registered in
`pnpm-workspace.yaml`, so `pnpm -r` sees it.

## Two constraints to build around

**There is no upload endpoint.** Video is supplied as a public URL Meta
downloads (`video_url`), not as bytes pushed to a presigned destination the way
TikTok's `upload_url` takes them. The rendered MP4 has to be served over public
HTTPS before the post is created, and an unreachable URL fails as
`FAILED_DOWNLOADING_VIDEO` only after the container already exists. Hence
`THREADS_MEDIA_BASE_URL`, which has no default.

**There is no inbox.** The TikTok publisher stops at the account inbox and never
holds the publish scope, so a person finalises every post. Threads publishes
live and offers neither drafts nor scheduling. Hence `PUBLISH_MODE`, left empty
so a publisher must be told to post in so many words.

The renders already satisfy the video specification: 1080×1920, H.264, 4:2:0,
`+faststart`, 30 fps, AAC, inside the 5-minute and 1 GB ceilings.

## The daily thread

    PUBLISHER_LIST=fr pnpm --silent post

This exits with the code in the table below. `make post PUBLISHER_LIST=fr` is
the same run, but `make` exits 2 whatever failed and only prints the code, as
`Error <n>`: nothing that acts on the code can go through it.

It takes one list (`fr`, `coop-medias` or `us`) and posts yesterday's thread,
yesterday being counted in the list's own time zone: run `us` only once the
day has ended in New York. `DATE_OVERRIDE=YYYY-MM-DD` picks another day.

Only `PUBLISH_MODE=live` publishes. Otherwise the run reads the day's sidecar
and render, prints the seven posts and the address the video would have, and
stages, records and publishes nothing.

A live run, each step refusing without the one before it:

1. reads the sidecar the TikTok publisher wrote for that day and list;
2. finds the render beside it;
3. copies it into `THREADS_MEDIA_DIR`;
4. checks that its address under `THREADS_MEDIA_BASE_URL` answers 200 with a
   video content type, without following redirects;
5. asks the API for the vetted Threads accounts, and goes on without mentions
   if it cannot;
6. renders and publishes the thread.

It also refreshes the access token, and removes staged videos older than a
week. The record of what has been published is `threads-state.json` in
`THREADS_RENDER_DIR`: run as an account that can rewrite it.

`THREADS_LOCK_ADAPTER` and `THREADS_STATE_STORE_ADAPTER` select optional
evaluation adapters; empty keeps the custom implementations. Both state
stores use the same record path, so switching formats refuses an unreadable
record instead of starting an empty history. Migrate the record first.

The proper-lockfile adapter retains that library's mtime-based reclaim and
compromise notification timing; a lock left by a killed run can require manual
removal. It is an evaluation adapter, not a drop-in replacement for the custom
lock.

That account must also be able to rewrite `.env.local`, which the token
refresh replaces through a temporary file beside it, so this directory has to
be writable too. If it cannot, the run only warns, and the token expires weeks
later.

| Code | Meaning |
|---|---|
| 0 | published, or dry run printed |
| 1 | publishing failed, or an unexpected error |
| 2 | the environment or the list is invalid; nothing was done |
| 3 | Meta had not finished a container in time; run again |
| 4 | no sidecar for the day and list, or one that cannot be read or describes another |
| 5 | the render is missing or empty |
| 6 | the video could not be staged |
| 7 | the staged address did not answer 200 with a video |
| 8 | the thread is already published |
| 9 | another run holds the thread |
| 10 | the thread is malformed |
| 11 | the thread cannot be rendered, for one with too few publications |
| 12 | the thread's record cannot be read or is inconsistent; needs a person |

The other commands here keep their own codes.

## Publishing flow

```
POST /{threads-user-id}/threads          media_type=VIDEO, video_url, text
                                          → container id
GET  /{container-id}?fields=status,error_message
                                          poll to FINISHED, 1×/min, ≤5 min
POST /{threads-user-id}/threads_publish   creation_id=<container id>
```

Publishing an already-`PUBLISHED` container returns the existing post id rather
than duplicating it, so a retry is safe. Quota is 250 posts per rolling 24 h,
readable at `/{threads-user-id}/threads_publishing_limit`.

## When a day's thread needs a person

A run that was killed leaves a half-published day, and only a run for that
same date resumes it. The next morning's run is for a new date and will not
pick it up, so start one for the missed date by hand, promptly, since an
unpublished container expires. A killed run's lock is honoured for an hour;
until then a new run is refused.

A day is stuck when Meta refuses to publish a container and the container then
expires: every run for that day fails on the same container. Nothing replaces
it automatically, because a wrong guess posts the day twice and a post cannot
be deleted through the API. Look at the profile first, and edit the state file
only while no run is in progress. The entry concerned is the one with a null
`postId`:

- if its post is not on the profile, remove the entry and run again;
- if it is, set `postId` to the post's id in the Threads API, not the code in
  the post's web address, or the next reply targets the wrong thing.

Never delete the state file itself: every day in it could then be posted again.

## Getting the credentials

Run `cp .env.local.dist .env.local` and fill it in. The app registration itself
— which Meta app to create, the assets it demands, the tester invitation that
replaces App Review, and the OAuth exchange that yields the long-lived token —
is written up under `org.revue-de-presse.benchmark` in the private
documentation repository, as *Threads API access — required info*.

Reference: [Threads API](https://developers.facebook.com/docs/threads).

## The App Review run, in one take

Meta wants two things before it will accept a submission for
`threads_content_publish`: at least one real API call made with that
permission, and a screen recording that includes the OAuth authorization.
One recording can satisfy both, and that is why the order below matters.

Start the capture first — `make record NAME=full` on a terminal with screen
recording permission, or Cmd-Shift-5 and then `make prepare FROM=<file>`
afterwards, which transcodes and checks the result without needing that
permission at all. Keep the app dashboard's secret and client token off
screen; the capture takes the whole display.

Then, while recording:

    make bootstrap

It prints the authorize URL and opens it. Sign in as `@revue_2_presse`,
approve `threads_basic` and `threads_content_publish`, and let the redirect
land on the API's callback page. Copy what that page shows back into the
prompt. The code is single-use and expires in an hour, so do not pause here.
`THREADS_ACCESS_TOKEN` and `THREADS_USER_ID` are written to `.env.local`.

Still recording, make the call Meta counts:

    make test-call TEXT="…"

That posts text, not video, and it spends the same permission. It needs no
hosted media, which is the whole reason it is the first call to make.

Test data can take 24 hours to appear in the dashboard, and each test is
valid for 30 days.

## Publishing a video

There is no upload endpoint: Meta fetches the file itself from a public
HTTPS URL. Check the URL is reachable before creating anything —

    make publish-dry VIDEO_URL=https://… TEXT="…"

— because a URL Meta cannot resolve fails only after the container exists,
as `FAILED_DOWNLOADING_VIDEO`. Then:

    make publish VIDEO_URL=https://… TEXT="…"

`PUBLISH_MODE` defaults to `dry`; the Makefile sets it to `live` for that
target. There is no draft state, so a live run posts publicly and at once.
