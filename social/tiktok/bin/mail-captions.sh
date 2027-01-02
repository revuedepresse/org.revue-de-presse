#!/usr/bin/env sh
# Mail the captions a daily run produced, for a human to publish with their
# videos.
#
#   bin/mail-captions.sh [--print] [--again] [YYYY-MM-DD]
#
# With no date, it gathers every day a run may have named its files for: each
# list is counted on its readers' own clock, so a run spanning zones writes two
# days' names, and one of them would otherwise go unmailed. A date given
# explicitly is used as given. --print composes the message on stdout and sends
# nothing.
#
# Encryption is the mail server's: it is configured to re-wrap anything
# addressed to the recipient as PGP/MIME. Without --print this script refuses
# to send until it can see that configuration.
#
# Exit codes: 64 usage, 65 configuration, 66 no captions for the date,
# 67 the server is not configured to encrypt, 68 the mail server refused it,
# 69 a caption could not be read.

set -eu

caption_mail_module="$(CDPATH='' cd -- "$(dirname -- "$0")/.." && pwd)"

CAPTION_MAIL_ENV_FILE="${CAPTION_MAIL_ENV_FILE:-${caption_mail_module}/.env.local}"
CAPTION_MAIL_OUT_DIR="${CAPTION_MAIL_OUT_DIR:-${caption_mail_module}/out}"
CAPTION_MAIL_SENDMAIL="${CAPTION_MAIL_SENDMAIL:-/usr/sbin/sendmail}"
# One file per day that went out, so a second run of the same day mails nothing.
CAPTION_MAIL_RECEIPTS="${CAPTION_MAIL_RECEIPTS:-${CAPTION_MAIL_OUT_DIR}/mailed}"

#% caption_mail_setting <KEY> -> its value, or nothing
caption_mail_setting() {
    [ -f "${CAPTION_MAIL_ENV_FILE}" ] || return 0

    sed -n "s/^$1=//p" "${CAPTION_MAIL_ENV_FILE}" \
        | head -n 1 \
        | sed -e 's/^"\(.*\)"$/\1/' -e "s/^'\(.*\)'\$/\1/"
}

# The zones the publisher counts its lists' days in. The module's own locale
# map is the authority; a POSIX script cannot import it, so it is restated and
# must be changed with it.
CAPTION_MAIL_ZONES="${CAPTION_MAIL_ZONES:-Europe/Paris America/New_York}"

#% caption_mail_yesterday_in <zone> -> the day before today, in that zone
caption_mail_yesterday_in() {
    TZ="$1" date -d yesterday +%F 2>/dev/null || TZ="$1" date -v-1d +%F
}

#% caption_mail_days <argument> -> every day a run may have named its files for
caption_mail_days() {
    if [ -n "${1:-}" ]; then

        caption_mail_date "$1"
        return 0

    fi

    for caption_mail_days_zone in ${CAPTION_MAIL_ZONES}; do

        caption_mail_yesterday_in "${caption_mail_days_zone}"

    done | sort -u
}

#% caption_mail_date <argument> -> the date a run named its files for
caption_mail_date() {
    if [ -n "${1:-}" ]; then

        case "$1" in
            [0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]) printf '%s' "$1"; return 0 ;;
            *)
                printf '%s: expected a date as YYYY-MM-DD, got %s\n' \
                    "$(basename -- "$0")" "$1" 1>&2
                exit 64
                ;;
        esac

    fi

    caption_mail_yesterday_in "${CAPTION_MAIL_ZONES%% *}"
}

#% caption_mail_files <date>... -> the captions those days produced
caption_mail_files() {
    for caption_mail_files_day in "$@"; do

        caption_mail_files_for_day "${caption_mail_files_day}"

    done
}

#% caption_mail_files_for_day <date> -> that day's captions, bare list first
caption_mail_files_for_day() {
    caption_mail_files_bare="${CAPTION_MAIL_OUT_DIR}/$1.caption.txt"

    if [ -s "${caption_mail_files_bare}" ] \
        && [ -n "$(tr -d '[:space:]' < "${caption_mail_files_bare}")" ]; then

        printf '%s\n' "${caption_mail_files_bare}"

    fi

    for caption_mail_files_path in "${CAPTION_MAIL_OUT_DIR}/$1-"*.caption.txt; do

        [ -s "${caption_mail_files_path}" ] || continue
        [ -n "$(tr -d '[:space:]' < "${caption_mail_files_path}")" ] || continue

        printf '%s\n' "${caption_mail_files_path}"

    done | LC_ALL=C sort
}

#% caption_mail_list_of <path> -> the publisher list a caption covers
caption_mail_list_of() {
    caption_mail_list_name="$(basename -- "$1" .caption.txt)"
    caption_mail_list_name="${caption_mail_list_name#????-??-??}"
    caption_mail_list_name="${caption_mail_list_name#-}"

    printf '%s' "${caption_mail_list_name:-fr}"
}

#% caption_mail_day_of <path> -> the day a caption is named for
#
# A mail may carry two days when the zones its lists are counted in have
# parted, so the day belongs to the file and not to the mail around it.
caption_mail_day_of() {
    caption_mail_day_name="$(basename -- "$1" .caption.txt)"

    printf '%s' "${caption_mail_day_name%%[!0-9-]*}" | cut -c1-10
}

#% caption_mail_assert_encrypting <recipient>
#
# The server encrypts because its header checks match this address. Nothing
# downstream reports when that match is gone, so refusing here is the only
# place a missing one is ever noticed.
caption_mail_assert_encrypting() {
    caption_mail_encrypting_map="${CAPTION_MAIL_FILTER_MAP:-}"
    if [ -z "${caption_mail_encrypting_map}" ]; then

        caption_mail_encrypting_map="$(caption_mail_setting CAPTION_MAIL_FILTER_MAP)"

    fi

    if [ -z "${caption_mail_encrypting_map}" ]; then

        printf '%s: %s names no header-check map, so nothing proves the server would encrypt to %s.\n' \
            "$(basename -- "$0")" 'CAPTION_MAIL_FILTER_MAP' "$1" 1>&2
        exit 67

    fi

    if [ ! -r "${caption_mail_encrypting_map}" ]; then

        printf '%s: cannot read the header-check map %s, so nothing proves the server would encrypt to %s.\n' \
            "$(basename -- "$0")" "${caption_mail_encrypting_map}" "$1" 1>&2
        exit 67

    fi

    # The address goes into a regular expression below, so its own
    # punctuation is escaped first. shellcheck sees the literal $ in the
    # character class and suspects an unexpanded variable.
    # shellcheck disable=SC2016
    caption_mail_encrypting_address="$(
        printf '%s' "$1" | sed 's/[].[\*^$()+?{}|\\]/\\&/g'
    )"

    if ! sed 's/\\//g' "${caption_mail_encrypting_map}" \
        | grep -v '^[[:space:]]*#' \
        | grep -F 'FILTER' \
        | grep -Eq "(^|[^[:alnum:]._%+-])${caption_mail_encrypting_address}([^[:alnum:]._%+-]|\$)"; then

        printf '%s: %s does not route %s through the encrypting filter; refusing to send in the clear.\n' \
            "$(basename -- "$0")" "${caption_mail_encrypting_map}" "$1" 1>&2
        exit 67

    fi
}

#% caption_mail_holds_only_ascii <text>
caption_mail_holds_only_ascii() {
    ! printf '%s' "$1" | LC_ALL=C grep -q '[^ -~]'
}

#% caption_mail_encode_subject <subject> -> it, as a header value
caption_mail_encode_subject() {
    if caption_mail_holds_only_ascii "$1"; then

        printf '%s' "$1"
        return 0

    fi

    printf '=?UTF-8?B?%s?=' "$(printf '%s' "$1" | base64 | tr -d '\n')"
}

#% caption_mail_video_line <file> -> where its video is, when an address is set
caption_mail_video_line() {
    caption_mail_video_base="$(caption_mail_setting CAPTION_MAIL_VIDEO_BASE_URL)"
    caption_mail_video_name="$(basename -- "$1" .caption.txt).mp4"

    [ -n "${caption_mail_video_base}" ] || return 0
    [ -f "$(dirname -- "$1")/${caption_mail_video_name}" ] || return 0

    printf '%s/%s\n\n' "${caption_mail_video_base%/}" "${caption_mail_video_name}"
}

#% caption_mail_body <file>... -> the captions, as the reader sees them
caption_mail_body() {
    for caption_mail_body_file in "$@"; do

        printf '%s — %s\n\n' \
            "$(caption_mail_list_of "${caption_mail_body_file}")" \
            "$(caption_mail_day_of "${caption_mail_body_file}")"
        cat -- "${caption_mail_body_file}" || return 1
        printf '\n'
        caption_mail_video_line "${caption_mail_body_file}"

    done
}

#% caption_mail_compose <recipient> <sender> <subject> <date> <file>...
caption_mail_compose() {
    caption_mail_compose_to="$1"
    caption_mail_compose_from="$2"
    caption_mail_compose_subject="$3"
    caption_mail_compose_date="$4"
    shift 4

    printf 'To: %s\n' "${caption_mail_compose_to}"
    printf 'From: %s\n' "${caption_mail_compose_from}"
    printf 'Subject: %s\n' \
        "$(caption_mail_encode_subject "${caption_mail_compose_subject}")"
    printf 'MIME-Version: 1.0\n'
    printf 'Content-Type: text/plain; charset=utf-8\n'
    printf 'Content-Transfer-Encoding: base64\n'
    printf '\n'

    caption_mail_compose_plain="$(mktemp)"
    if ! caption_mail_body "$@" > "${caption_mail_compose_plain}"; then

        rm -f "${caption_mail_compose_plain}"
        return 1

    fi

    base64 < "${caption_mail_compose_plain}" | tr -d '\n' | fold -w 76
    printf '\n'
    rm -f "${caption_mail_compose_plain}"
}

caption_mail_print_only='no'
caption_mail_argument=''

for caption_mail_given in "$@"; do

    case "${caption_mail_given}" in
        --again)
            caption_mail_again='yes'
            shift
            ;;
        --print)
            caption_mail_print_only='yes'
            ;;
        -*)
            printf '%s: unknown option %s; usage: %s [--print] [--again] [YYYY-MM-DD]\n' \
                "$(basename -- "$0")" "${caption_mail_given}" "$(basename -- "$0")" 1>&2
            exit 64
            ;;
        *)
            if [ -n "${caption_mail_argument}" ]; then

                printf '%s: unexpected argument %s; usage: %s [--print] [--again] [YYYY-MM-DD]\n' \
                    "$(basename -- "$0")" "${caption_mail_given}" "$(basename -- "$0")" 1>&2
                exit 64

            fi
            caption_mail_argument="${caption_mail_given}"
            ;;
    esac

done

caption_mail_all_days="$(caption_mail_days "${caption_mail_argument}")"
# The mail is named for the first day it carries; it may carry a second.
caption_mail_for_date="$(printf '%s\n' "${caption_mail_all_days}" | head -n 1)"

caption_mail_recipient="$(caption_mail_setting CAPTION_MAIL_RECIPIENT)"
if [ -z "${caption_mail_recipient}" ]; then

    printf '%s: %s is not set in %s.\n' \
        "$(basename -- "$0")" 'CAPTION_MAIL_RECIPIENT' "${CAPTION_MAIL_ENV_FILE}" 1>&2
    exit 65

fi

caption_mail_sender="$(caption_mail_setting CAPTION_MAIL_SENDER)"
caption_mail_sender="${caption_mail_sender:-${caption_mail_recipient}}"

caption_mail_prefix="$(caption_mail_setting CAPTION_MAIL_SUBJECT_PREFIX)"
caption_mail_prefix="${caption_mail_prefix:-Légendes TikTok}"

for caption_mail_day in ${caption_mail_all_days}; do

    for caption_mail_candidate in \
        "${CAPTION_MAIL_OUT_DIR}/${caption_mail_day}.caption.txt" \
        "${CAPTION_MAIL_OUT_DIR}/${caption_mail_day}-"*.caption.txt; do

        [ -e "${caption_mail_candidate}" ] || continue
        [ -r "${caption_mail_candidate}" ] && continue

        printf '%s: cannot read the caption %s; refusing to mail a partial set.\n' \
            "$(basename -- "$0")" "${caption_mail_candidate}" 1>&2
        exit 69

    done

done

caption_mail_selected="$(caption_mail_files ${caption_mail_all_days})"
if [ -z "${caption_mail_selected}" ]; then

    printf '%s: no caption was produced for %s.\n' \
        "$(basename -- "$0")" "${caption_mail_for_date}" 1>&2
    exit 66

fi

#% the mail is named for the day its captions belong to, which is not always
#% the first day asked after: the zones straddle midnight for part of each day
caption_mail_named_day="$(
    printf '%s\n' "${caption_mail_selected}" \
        | head -n 1 \
        | sed -n 's#.*/\([0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]\).*#\1#p'
)"
if [ -n "${caption_mail_named_day}" ]; then

    caption_mail_for_date="${caption_mail_named_day}"

fi

# Word splitting is the point: the paths are this module's own, named for a
# date and a publisher list, and hold no whitespace.
# shellcheck disable=SC2086
set -- ${caption_mail_selected}

if [ 'yes' = "${caption_mail_print_only}" ]; then

    caption_mail_compose \
        "${caption_mail_recipient}" \
        "${caption_mail_sender}" \
        "${caption_mail_prefix} ${caption_mail_for_date}" \
        "${caption_mail_for_date}" \
        "$@"

    exit 0

fi

caption_mail_receipt="${CAPTION_MAIL_RECEIPTS%/}/${caption_mail_for_date}"

if [ 'yes' != "${caption_mail_again:-no}" ] && [ -f "${caption_mail_receipt}" ]; then

    printf '%s: the captions for %s were already mailed on %s; nothing was sent.\n' \
        "$(basename -- "$0")" "${caption_mail_for_date}" "$(cat "${caption_mail_receipt}")"
    exit 0

fi

caption_mail_assert_encrypting "${caption_mail_recipient}"

caption_mail_covered=''
for caption_mail_covered_file in "$@"; do

    caption_mail_covered="${caption_mail_covered}${caption_mail_covered:+, }$(
        caption_mail_list_of "${caption_mail_covered_file}"
    )"

done

caption_mail_message="$(mktemp)"
trap 'rm -f "${caption_mail_message}"' EXIT HUP INT TERM

if ! caption_mail_compose \
    "${caption_mail_recipient}" \
    "${caption_mail_sender}" \
    "${caption_mail_prefix} ${caption_mail_for_date}" \
    "${caption_mail_for_date}" \
    "$@" > "${caption_mail_message}"; then

    printf '%s: the captions for %s could not be assembled; nothing was sent.\n' \
        "$(basename -- "$0")" "${caption_mail_for_date}" 1>&2
    exit 69

fi

if ! "${CAPTION_MAIL_SENDMAIL}" -t -i < "${caption_mail_message}"; then

    printf '%s: %s would not take the captions for %s.\n' \
        "$(basename -- "$0")" "${CAPTION_MAIL_SENDMAIL}" "${caption_mail_for_date}" 1>&2
    exit 68

fi

mkdir -p "${CAPTION_MAIL_RECEIPTS%/}"
date -u '+%Y-%m-%dT%H:%M:%SZ' > "${caption_mail_receipt}"

printf 'Captions for %s mailed, covering %s.\n' \
    "${caption_mail_for_date}" "${caption_mail_covered}"
