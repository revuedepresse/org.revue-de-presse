#!/usr/bin/env bash
#
# Two pushes share one engine, from two worktrees or from two repositories. The
# second waits for the first, says so, and is let through the moment the first
# is gone, however the first went.
set -uo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
queue="${here}/pre-push-one-at-a-time"
hook="${here}/pre-push"
work="$(mktemp -d)"
holder=''
trap '[ -n "${holder}" ] && kill -9 "${holder}" 2>/dev/null; rm -rf "${work}"' EXIT

# The lock of this machine is not the test's to take.
export HOME="${work}/home"
mkdir -p "${HOME}"

ok=0
fail=0
check() {
  if [ "$1" = "$2" ]; then
    ok=$((ok + 1))
  else
    fail=$((fail + 1))
    printf 'not ok: %s — wanted %s, got %s\n' "$3" "$2" "$1"
  fi
}

until_there() {
  local tries=0
  until [ -e "$1" ] || [ "${tries}" -ge 100 ]; do sleep 0.1; tries=$((tries + 1)); done
}

(
  cd "${work}" || exit 1
  git init --quiet --initial-branch=main one
  cd one || exit 1
  git config user.email 'test@example.invalid'
  git config user.name 'Test'
  git config commit.gpgsign false
  mkdir -p scripts/hooks
  cp "${here}"/pre-push "${here}"/pre-push-* scripts/hooks/
  echo one > a.txt
  git add .
  git commit --quiet -m 'one'
  git worktree add --quiet -b other ../two
  git init --quiet --initial-branch=elsewhere ../another
) || { echo 'could not build the fixture'; exit 1; }

# The body replaces the shell, so that killing the holder kills what holds.
hold() {
  ( cd "${work}/one" && exec bash -c "source '${queue}'; one_at_a_time; touch '${work}/held'; exec sleep $1" ) \
    > /dev/null 2>&1 &
  holder=$!
  until_there "${work}/held"
}

asks() {
  ( cd "${work}/two" && timeout "$1" bash -c "source '${queue}'; one_at_a_time; echo through" ) 2>&1
}

check "$(asks 10)" 'through' 'nobody else is pushing: straight through, and silently'

hold 60
seen="$(asks 2)"
check "$(printf '%s' "${seen}" | grep -c 'through')" '0' 'another worktree is pushing: held back'
check "$(printf '%s' "${seen}" | grep -c 'waiting')" '1' 'and told what it is waiting for'
check "$(printf '%s' "${seen}" | grep -c 'main')" '1' 'and which branch is ahead of it'

seen="$(cd "${work}/another" && timeout 2 bash -c "source '${queue}'; one_at_a_time; echo through" 2>&1)"
check "$(printf '%s' "${seen}" | grep -c 'through')" '0' 'another repository is held back too'
check "$(printf '%s' "${seen}" | grep -c 'waiting')" '1' 'and told so'

# The hook itself asks, rather than only this file knowing how.
seen="$(cd "${work}/two" && printf 'refs/heads/other %s refs/heads/other %s\n' \
  "$(git -C "${work}/two" rev-parse HEAD)" '0000000000000000000000000000000000000000' \
  | timeout 5 bash "${hook}" origin nowhere 2>&1)"
check "$(printf '%s' "${seen}" | grep -c 'waiting')" '1' 'the hook waits its turn'
check "$(printf '%s' "${seen}" | grep -c 'the workspaces and the build')" '0' 'and checks nothing meanwhile'

kill -9 "${holder}" 2>/dev/null
wait "${holder}" 2>/dev/null
holder=''
check "$(asks 10)" 'through' 'the one ahead was killed: nothing is left to clear by hand'

if [ "${fail}" -gt 0 ]; then
  printf '\nnot ok: %d of %d checks failed\n' "${fail}" "$((ok + fail))"
  exit 1
fi
printf 'ok: %d checks — pushes take turns, and a dead one holds nobody up\n' "${ok}"
