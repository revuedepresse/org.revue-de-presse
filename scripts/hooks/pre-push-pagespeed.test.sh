#!/usr/bin/env bash
#
# The pages are measured when a push changes what they are made of, and a push
# that does not touch them is not made to wait.
set -uo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
work="$(mktemp -d)"
trap 'rm -rf "${work}"' EXIT
cd "${work}" || exit 1

git init --quiet --initial-branch=main .
git config user.email test@example.invalid
git config user.name test
git config commit.gpgsign false
git commit --quiet --allow-empty -m base
git update-ref refs/remotes/origin/main HEAD

ok=0
fail=0
after() {
  local wanted="$1" answer=no file
  shift
  git checkout --quiet -B topic origin/main
  for file in "$@"; do
    mkdir -p "$(dirname "${file}")"
    echo x > "${file}"
  done
  git add -A
  git commit --quiet -m topic
  "${here}/pre-push-pagespeed" needed && answer=yes
  if [ "${answer}" = "${wanted}" ]; then
    ok=$((ok + 1))
  else
    fail=$((fail + 1))
    printf 'not ok: %s — wanted %s, got %s\n' "$*" "${wanted}" "${answer}"
  fi
}

after yes nuxt/components/AppShell.vue
after yes design-system/src/styles/components.css
after yes design-system/src/images/badge.webp
after yes packages/addresses/src/dates.ts
after yes nuxt/pnpm-lock.yaml
after yes e2e/support/perf/budgets.ts
after yes README.md nuxt/layouts/default.vue
after no README.md
after no nuxt/utils/dates.spec.ts design-system/tests/unit/one.test.ts
after no social/bluesky/src/index.ts .github/workflows/test.yml
after no e2e/tests/hydration.spec.ts

git update-ref -d refs/remotes/origin/main
if "${here}/pre-push-pagespeed" needed; then
  ok=$((ok + 1))
else
  fail=$((fail + 1))
  printf 'not ok: with no base to compare with, the pages are measured\n'
fi

if [ "${fail}" -gt 0 ]; then
  printf '\nnot ok: %d of %d checks failed\n' "${fail}" "$((ok + fail))"
  exit 1
fi
printf 'ok: %d checks — pages are measured when a push changes them\n' "${ok}"
