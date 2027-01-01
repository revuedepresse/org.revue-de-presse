#!/usr/bin/env bash
#
# A push may not add an `as`, an `any` or an `unknown`. What its base already
# held is not its doing, and neither is moving it.
set -uo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
root="$(cd "${here}/../.." && pwd)"
asked="${here}/pre-push-types"
hook="${here}/pre-push"
work="$(mktemp -d)"
trap 'rm -rf "${work}"' EXIT

# The parser is the design system's. Where that workspace is not installed,
# the release it pins is fetched beside the fixture.
if [ ! -d "${root}/design-system/node_modules/vue" ]; then
  npm install --silent --no-audit --no-fund --prefix "${work}/npm" vue@3.5.48 > /dev/null \
    || { echo 'could not fetch the parser'; exit 1; }
  export NODE_PATH="${work}/npm/node_modules"
fi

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
says() {
  if grep -qF "$1" "${work}/said"; then ok=$((ok + 1)); else
    fail=$((fail + 1))
    printf 'not ok: it never says "%s"\n' "$1"
  fi
}

export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1
git init --quiet --bare "${work}/remote"
git init --quiet --initial-branch=main "${work}/one"
cd "${work}/one" || exit 1
git config user.email 'test@example.invalid'
git config user.name 'Test'
git remote add origin "${work}/remote"
mkdir -p scripts/hooks
ln -s "${asked}" scripts/hooks/pre-push-types
printf 'export const a = b as A;\n' > old.ts
git add . && git commit --quiet -m 'base'
git push --quiet origin main 2> /dev/null

on() { git checkout --quiet -B topic main; }
asks() { git add -A && git commit --quiet -m 'change' && "${asked}" > "${work}/said" 2>&1; }

on; echo 'text, as any' > notes.md; asks
check "$?" 0 'nothing typed has changed'

on; echo 'export const c = 1;' >> old.ts; asks
check "$?" 0 'an old one in a file that changed is not added'

on; git mv old.ts moved.ts; asks
check "$?" 0 'moving one is not adding one'

on; printf 'export const c = 1;\nexport const d = e as E;\n' > new.ts; asks
check "$?" 1 'a new one is refused'
says 'new.ts:2  export const d = e as E;'

on; printf 'export const a = b;\nexport const c: any = 1;\n' > old.ts; asks
check "$?" 1 'taking one keyword out does not pay for another'
says '`any` — 1 more'

on; printf '@object()\nexport class C {\n  @func()\n  of(@argument({ ignore: [] }) a: A) { return a; }\n}\n' > decorated.ts; asks
check "$?" 0 'a decorated parameter can be read'

on; printf 'export class C {\n  of(@argument() a: any) { return a; }\n}\n' > decorated.ts; asks
check "$?" 1 'and its type still counts'
says 'decorated.ts:2'

on; printf 'const = ;\n' > broken.ts; asks
check "$?" 2 'a file that cannot be read is not passed over'

on; echo 'export type A = unknown;' > new.ts; asks
"${asked}" origin/nowhere > "${work}/said" 2>&1
check "$?" 0 'no base to compare with: the push is not held up'
says 'no origin/nowhere here'

# The hook itself asks, and stops there.
on; echo 'export type A = unknown;' > new.ts; asks
printf 'refs/heads/topic %s refs/heads/topic %s\n' "$(git rev-parse HEAD)" \
  '0000000000000000000000000000000000000000' \
  | timeout 60 bash "${hook}" origin "${work}/remote" > "${work}/said" 2>&1
check "$?" 1 'the hook refuses the push'
says 'new.ts:1  export type A = unknown;'
check "$(grep -c 'the workspaces and the build' "${work}/said")" 0 'before the slow checks start'

if [ "${fail}" -gt 0 ]; then
  printf '\nnot ok: %d of %d checks failed\n' "${fail}" "$((ok + fail))"
  exit 1
fi
printf 'ok: %d checks — a push adds no as, any or unknown\n' "${ok}"
