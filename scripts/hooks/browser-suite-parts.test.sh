#!/usr/bin/env bash
#
# The module says how many parts the browser suite has and the workflow starts
# them. A part nobody starts is tests that never run, under a green check.
set -uo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"

shares="$(sed -n 's/^const BROWSER_SHARES = \[\(.*\)\];$/\1/p' "${root}/.dagger/src/index.ts" | tr -d ' ')"
started="$(sed -n 's/^ *part: \[\(.*\)\]$/\1/p' "${root}/.github/workflows/test.yml" | tr -d ' ')"
wanted="$(printf '%s\n' "${shares}" | tr ',' '\n' | awk 'NF { printf "%s%d", (NR > 1 ? "," : ""), NR }')"

if [ -z "${wanted}" ] || [ "${started}" != "${wanted}" ]; then
  printf 'not ok: the module has parts %s, the workflow starts %s\n' "${wanted:-none}" "${started:-none}"
  exit 1
fi

printf 'ok: the workflow starts every part of the browser suite (%s)\n' "${started}"
