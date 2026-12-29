#!/usr/bin/env bash
#
# A workspace that declares a check the build runs, and that the hook does not
# name, is a check nobody runs before a push. Reading the workspaces rather
# than a list written beside this test is the point: a workspace added later
# brings its own answer with it.
set -uo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
hook="${here}/pre-push"
root="$(cd "${here}/../.." && pwd)"

missing=()

for manifest in "${root}"/*/package.json "${root}"/packages/*/package.json; do
  [ -f "${manifest}" ] || continue

  workspace="$(dirname "${manifest}")"
  name="${workspace#"${root}/"}"

  # Only what the hook can run: a workspace declaring no typecheck has
  # nothing to be named for.
  grep -q '"typecheck"[[:space:]]*:' "${manifest}" || continue

  # Either form counts: the list the hook loops over, or a line that enters
  # the workspace and runs it, which is how a workspace sharing state with
  # its own build is checked.
  grep -q "'${name}|typecheck'" "${hook}" \
    || grep -qE "cd ${name}( |/).*typecheck" "${hook}" \
    || missing+=("${name}")
done

if [ ${#missing[@]} -gt 0 ]; then
  printf 'not ok: the hook never typechecks %d workspace(s):\n' "${#missing[@]}"
  printf '    %s\n' "${missing[@]}"
  exit 1
fi

printf 'ok: every workspace that declares a typecheck is named by the hook\n'
