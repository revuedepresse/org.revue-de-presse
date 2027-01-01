#!/usr/bin/env bash
#
# A deletion asks the remote to drop a branch. There is no tree to check and
# no base to be abreast of, so the guard that refuses a branch behind its
# base must not speak for it.
set -uo pipefail

hook="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/pre-push"
work="$(mktemp -d)"
export HOME="${work}"
trap 'rm -rf "${work}"' EXIT

(
  cd "${work}" || exit 1
  git init --quiet --initial-branch=main .
  git config user.email 'test@example.invalid'
  git config user.name 'Test'
  git config commit.gpgsign false
  echo one > a.txt
  git add a.txt
  git commit --quiet -m 'one'
  git checkout --quiet -b spent
  git checkout --quiet main
  echo two > a.txt
  git commit --quiet -am 'two'
  git checkout --quiet spent
  git remote add origin "${work}"
  git fetch --quiet origin main 2>/dev/null
) || { echo 'could not build the fixture'; exit 1; }

zeroes='0000000000000000000000000000000000000000'
seen="$(cd "${work}" && printf '(delete) %s refs/heads/spent %s\n' "${zeroes}" "$(git -C "${work}" rev-parse spent)" \
  | timeout 60 bash "${hook}" origin "${work}" 2>&1)"
status=$?

if [ "${status}" -ne 0 ]; then
  printf 'FAIL: a deletion was refused (exit %s)\n%s\n' "${status}" "${seen}"
  exit 1
fi

if printf '%s' "${seen}" | grep -q 'behind'; then
  printf 'FAIL: a deletion was judged by the base guard\n%s\n' "${seen}"
  exit 1
fi

# The same stdin carrying a real sha is a push, and must still be checked:
# an early exit that swallowed those would disarm the hook entirely.
pushed="$(cd "${work}" && printf 'refs/heads/spent %s refs/heads/spent %s\n' \
  "$(git -C "${work}" rev-parse spent)" "${zeroes}" \
  | timeout 60 bash "${hook}" origin "${work}" 2>&1)"

if printf '%s' "${pushed}" | grep -q 'a deletion'; then
  printf 'FAIL: a push was mistaken for a deletion\n%s\n' "${pushed}"
  exit 1
fi

if ! printf '%s' "${pushed}" | grep -q 'behind'; then
  printf 'FAIL: a push behind its base was not refused\n%s\n' "${pushed}"
  exit 1
fi

echo 'ok: a deletion goes through, a push is still checked'

