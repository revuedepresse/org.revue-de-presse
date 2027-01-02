#!/usr/bin/env bash
#
# The browser suite is skipped when this digest has passed before, so a file
# the suite reads and the digest leaves out is a failure nobody sees.
set -uo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
reads="${here}/browser-suite-reads"
module="${here}/../../.dagger/src/index.ts"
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

kept_from_the_suite="$(sed -n '/^const NOT_FOR_THE_BROWSER = \[/,/^\];/p' "${module}" \
  | sed -n "s/^  '\(.*\)',\$/\1/p" | sed 's|/\*\*$||')"
for name in $(bash "${reads}" --without); do
  grep -qxF "${name}" <<< "${kept_from_the_suite}"
  check "$?" 0 "the module keeps ${name} from the suite"
done

cd "${work}" || exit 1
git init --quiet .
digest() {
  git add --all && bash "${reads}" "$(git write-tree)"
}
mkdir -p nuxt/social e2e social/linkedin scripts/hooks .dagger/src .github/workflows
for file in nuxt/app.vue nuxt/social/card.vue e2e/one.spec.ts social/linkedin/post.ts \
  scripts/hooks/pre-push scripts/hooks/browser-suite-reads .dagger/src/index.ts \
  .github/workflows/test.yml README.md netlify.toml dagger.lock; do
  echo one > "${file}"
done

changes() {
  local before after
  before="$(digest)"
  "${@:2}"
  after="$(digest)"
  if [ "${before}" = "${after}" ]; then
    check same "$1" "$*"
  else
    check other "$1" "$*"
  fi
}
write() { echo two > "$1"; }

changes same write social/linkedin/post.ts
changes same write social/linkedin/new.ts
changes same write scripts/hooks/pre-push
changes same write README.md
changes other write nuxt/app.vue
changes other write nuxt/social/card.vue
changes other write e2e/one.spec.ts
changes other write .dagger/src/index.ts
changes other write .github/workflows/test.yml
changes other write scripts/hooks/browser-suite-reads
changes other write netlify.toml
changes other write dagger.lock
changes other write 'nuxt/a name with spaces.vue'
changes other write never-seen-before.json
changes other chmod +x nuxt/app.vue
changes other mv nuxt/app.vue nuxt/other.vue
changes other rm e2e/one.spec.ts

said="$(bash "${reads}" no-such-tree 2> /dev/null)"
check "$?:${said}" 128: 'without a tree to read it fails and says nothing'

printf '%d ok, %d not ok\n' "${ok}" "${fail}"
[ "${fail}" -eq 0 ]
