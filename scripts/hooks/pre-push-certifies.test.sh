#!/usr/bin/env bash
#
# A push whose checks passed leaves a signed word about the tree it checked,
# and the build believes it for that tree, that key and those checks alone.
# Everything else must read as "not covered", which only means the checks run.
set -uo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# Short, because gpg's agent listens on a socket and its path has a limit.
work="$(mktemp -d /tmp/certXXXXXX)"
export GNUPGHOME="${work}/keys" HOME="${work}"
trap 'gpgconf --kill gpg-agent 2>/dev/null; rm -rf "${work}"' EXIT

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

export GIT_CONFIG_GLOBAL="${work}/gitconfig" GIT_CONFIG_NOSYSTEM=1
mkdir -m 700 "${GNUPGHOME}"
mkdir -p "${work}/bin"
for who in trusted stranger; do
  gpg --batch --quiet --passphrase '' --quick-gen-key "${who}@example.invalid" ed25519 sign never 2>/dev/null
done
git config --global user.name 'Test'
git config --global user.email 'trusted@example.invalid'
git config --global user.signingkey 'trusted@example.invalid'
git config --global init.defaultBranch main

# Stands in for the engine: it notes what it was given and answers as told.
cat > "${work}/bin/dagger" <<FAKE
#!/usr/bin/env bash
printf '%s %s\n' "\$2" "\$(cat a.txt)" >> "${work}/given"
[ ! -e "${work}/refuse" ]
FAKE
printf '#!/usr/bin/env bash\nexit 0\n' > "${work}/bin/docker"
chmod +x "${work}/bin/dagger" "${work}/bin/docker"
export PATH="${work}/bin:${PATH}"

git init --quiet --bare "${work}/remote"
git init --quiet "${work}/one"
cd "${work}/one" || exit 1
git remote add origin "${work}/remote"
mkdir -p scripts/hooks
cp "${here}"/pre-push "${here}"/pre-push-* "${here}"/checks-cover scripts/hooks/ 2>/dev/null
gpg --armor --export 'trusted@example.invalid' > scripts/hooks/checks-pubkey.asc
echo '{}' > dagger.json
echo one > a.txt
git add . && git commit --quiet -m 'one'
git push --quiet origin main 2>/dev/null
ln -s "${work}/one/scripts/hooks/pre-push" .git/hooks/pre-push

tree() { git rev-parse "$1^{tree}"; }
left() { git -C "${work}/remote" for-each-ref --format='%(refname)' refs/checks | grep -c "$(tree HEAD)"; }

# What the build does: a fresh copy of what it would merge, and the base.
covers() {
  rm -rf "${work}/build"
  git clone --quiet --no-local "${work}/remote" "${work}/build" 2>/dev/null
  (
    cd "${work}/build" || exit 1
    git checkout --quiet --detach "origin/$1"
    [ -z "${2:-}" ] || git merge --quiet --no-edit "origin/$2" > /dev/null 2>&1
    "${work}/one/scripts/hooks/checks-cover" "$(git rev-parse "${3:-origin/main}")" "${4:-e2e}" \
      > /dev/null 2>&1 && echo yes || echo no
  )
}

git checkout --quiet -b topic
echo two > a.txt
git commit --quiet -am 'two'
echo unfinished > a.txt
git push --quiet origin topic > "${work}/said" 2>&1
check "$?" 0 'checks that pass let the push through'
check "$(sort -u "${work}/given" | tr '\n' ',')" 'all two,browser-suite two,' 'the commit is what is checked, not what lies about'
git checkout --quiet a.txt
check "$(left)" 1 'and leave a word about the tree they checked'
check "$(covers topic)" yes 'which the build believes'
check "$(covers topic '' origin/main 'workspaces and build')" yes 'for each of the checks it names'
check "$(covers topic '' origin/main perf)" no 'and for no other'

git checkout --quiet main
echo moved > b.txt
git add b.txt && git commit --quiet -m 'moved'
git push --quiet origin main > /dev/null 2>&1
check "$(covers topic main)" no 'the base moved: what would be merged was never checked'

git checkout --quiet -b keyless main
git rm --quiet scripts/hooks/checks-pubkey.asc
git commit --quiet -m 'keyless'
git push --quiet origin keyless > /dev/null 2>&1
check "$(covers topic '' origin/keyless)" no 'the base holds no key: the branch cannot bring its own'

git checkout --quiet -b refused main
echo three > a.txt
git commit --quiet -am 'three'
touch "${work}/refuse"
git push --quiet origin refused > /dev/null 2>&1
check "$?" 1 'checks that fail stop the push'
check "$(left)" 0 'and leave no word'
rm "${work}/refuse"

git config user.signingkey 'stranger@example.invalid'
git push --quiet origin refused > /dev/null 2>&1
check "$(left)" 1 'another key can leave a word'
check "$(covers refused)" no 'and is not believed'
git config --unset user.signingkey

# A word given about one tree, filed under another.
git -C "${work}/remote" update-ref "refs/checks/$(tree refused)" "$(git -C "${work}/remote" rev-parse "refs/checks/$(tree topic)")"
check "$(covers refused)" no 'a word about another tree does not carry over'

git checkout --quiet -b unsigned main
echo four > a.txt
git commit --quiet -am 'four'
git config user.signingkey 'nobody@example.invalid'
git push --quiet origin unsigned > /dev/null 2>&1
check "$?" 0 'no key to sign with: the push still goes'
check "$(covers unsigned)" no 'and the build runs its checks'

if [ "${fail}" -gt 0 ]; then
  printf '\nnot ok: %d of %d checks failed\n' "${fail}" "$((ok + fail))"
  exit 1
fi
printf 'ok: %d checks — the build believes a signed word about the very tree, and nothing else\n' "${ok}"
