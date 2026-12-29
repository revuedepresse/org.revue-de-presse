#!/usr/bin/env bash
#
# The dispatcher is what git runs; the checks live in the checkout being
# pushed. When the checkout holds none, the push is unchecked, and the
# dispatcher used to let it through on a warning nobody reads in the middle
# of git's own output. An unchecked push is now refused, and bypassing it
# stays what it always was: the author's call, made deliberately.
set -uo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
dispatch="${here}/pre-push-dispatch"
work="$(mktemp -d)"
trap 'rm -rf "${work}"' EXIT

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

(
  cd "${work}" || exit 1
  git init --quiet --initial-branch=main .
  mkdir -p scripts/hooks
) || exit 1

# A checkout holding no checks: the push must not pass for want of them.
( cd "${work}" && "${dispatch}" origin fake:// < /dev/null ) > "${work}/out" 2>&1
check "$?" "1" 'a checkout with no tracked hook refuses the push'
grep -q 'scripts/hooks/pre-push' "${work}/out" \
  && ok=$((ok + 1)) \
  || { fail=$((fail + 1)); printf 'not ok: it never says which file is missing\n'; }

# A checkout holding them: the dispatcher runs them and answers as they do.
printf '#!/usr/bin/env bash\nprintf "ran: %%s\\n" "$*"\nexit 0\n' \
  > "${work}/scripts/hooks/pre-push"
chmod +x "${work}/scripts/hooks/pre-push"
( cd "${work}" && "${dispatch}" origin fake:// < /dev/null ) > "${work}/out" 2>&1
check "$?" "0" 'a checkout with the hook passes when the hook passes'
grep -q 'ran: origin fake://' "${work}/out" \
  && ok=$((ok + 1)) \
  || { fail=$((fail + 1)); printf 'not ok: the arguments git gave were not handed on\n'; }

# And it answers as they do when they refuse.
printf '#!/usr/bin/env bash\nexit 1\n' > "${work}/scripts/hooks/pre-push"
chmod +x "${work}/scripts/hooks/pre-push"
( cd "${work}" && "${dispatch}" origin fake:// < /dev/null ) > /dev/null 2>&1
check "$?" "1" 'a hook that refuses refuses the push'

if [ "${fail}" -gt 0 ]; then
  printf '\nnot ok: %d of %d checks failed\n' "${fail}" "$((ok + fail))"
  exit 1
fi
printf 'ok: %d checks — an unchecked push is refused, a checked one answers as it ran\n' "${ok}"
