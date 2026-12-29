#!/usr/bin/env bash
#
# Whether the checks can run in the build's own image is three questions, not
# one. The tool and its engine are the two that get asked; the third is
# whether this checkout holds a module for them to run, and a checkout that
# does not had every push refused on an error from dagger rather than its
# checks run on the machine in front of it.
set -uo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
asked="${here}/pre-push-can-contain"
work="$(mktemp -d)"
trap 'rm -rf "${work}"' EXIT

mkdir -p "${work}/bin" "${work}/with" "${work}/without"
printf '#!/usr/bin/env bash\nexit 0\n' > "${work}/bin/dagger"
printf '#!/usr/bin/env bash\nexit 0\n' > "${work}/bin/docker"
chmod +x "${work}/bin/dagger" "${work}/bin/docker"
touch "${work}/with/dagger.json"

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

( cd "${work}/with" && PATH="${work}/bin:${PATH}" "${asked}" )
check "$?" "0" 'tool, engine and module: the image can be used'

( cd "${work}/without" && PATH="${work}/bin:${PATH}" "${asked}" )
check "$?" "1" 'no module in this checkout: the image cannot be used'

# A path holding an interpreter but no dagger: emptying it altogether would
# take the shell this script is run with as well, and answer 127 for a
# reason that has nothing to do with the question.
( cd "${work}/with" && PATH="/usr/bin:/bin" "${asked}" ) 2>/dev/null
check "$?" "1" 'no tool on this machine: the image cannot be used'

if [ "${fail}" -gt 0 ]; then
  printf '\nnot ok: %d of %d checks failed\n' "${fail}" "$((ok + fail))"
  exit 1
fi
printf 'ok: %d checks — the module is asked about, not only the tool\n' "${ok}"
