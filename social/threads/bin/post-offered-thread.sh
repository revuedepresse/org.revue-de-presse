#!/usr/bin/env bash
set -Eeuo pipefail

# Post one list's thread with the video behind a URL the API mints.
#
# Threads downloads the video itself, so it must be reachable without a
# credential. Rather than serve it at a name anyone can guess for as long as
# nobody tidies up, the API mints a URL that expires: this stages the render
# where the API reads, asks it for a URL, and hands that to the publisher.
#
# Everything it needs beyond the module's own environment:
#   THREADS_OFFER_TTL      seconds the minted URL stays valid (default 3600)
#   THREADS_API_CONTAINER  the API container to run the console in
#   THREADS_API_MEDIA_DIR  the media directory as the API sees it
#   THREADS_CONTAINER_RUNNER  docker, by default

readonly MODULE_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

offer_ttl="${THREADS_OFFER_TTL:-3600}"
api_container="${THREADS_API_CONTAINER:-}"
api_media_dir="${THREADS_API_MEDIA_DIR:-/var/www/shared/media}"
runner="${THREADS_CONTAINER_RUNNER:-docker}"

publisher_list="${PUBLISHER_LIST:-}"
if [ -z "${publisher_list}" ]; then
    printf '%s\n' 'PUBLISHER_LIST is required, e.g. make post-offered PUBLISHER_LIST=fr' >&2
    exit 2
fi

cd "${MODULE_DIR}"

# The module answers for which day and where its files are, so neither is
# guessed here: a second opinion about the day is how a thread ends up
# describing one day with another day's video.
staged_path="$(PUBLISHER_LIST="${publisher_list}" PUBLISH_MODE= pnpm --silent stage-only)"
if [ -z "${staged_path}" ] || [ ! -f "${staged_path}" ]; then
    printf '%s %s\n' 'nothing staged to offer:' "${staged_path:-<no path>}" >&2
    exit 6
fi

if [ -z "${api_container}" ]; then
    api_container="$("${runner}" ps --format '{{.Names}}' \
        | grep -E 'api.*service|service.*api' | head -1)"
fi

if [ -z "${api_container}" ]; then
    printf '%s\n' 'no API container to mint a URL with; set THREADS_API_CONTAINER' >&2
    exit 2
fi

# The API sees the staging directory under its own path, so the file is named
# twice: written here, read there.
offered_file="${api_media_dir%/}/$(basename "${staged_path}")"

# The command prints a summary and then the URL, so the URL is its last line.
minted="$("${runner}" exec -i "${api_container}" \
    php bin/console threads:media:offer "${offered_file}" \
        --ttl="${offer_ttl}" --note="daily thread ${publisher_list}" \
    | tail -1 | tr -d '\r')"

case "${minted}" in
    https://*) ;;
    *)
        printf '%s %s\n' 'the API minted no URL:' "${minted:-<nothing>}" >&2
        exit 6
        ;;
esac

printf '%s %s\n' 'offered until' "$(( offer_ttl / 60 )) minute(s) from now"

PUBLISHER_LIST="${publisher_list}" THREADS_VIDEO_URL="${minted}" exec pnpm --silent post
