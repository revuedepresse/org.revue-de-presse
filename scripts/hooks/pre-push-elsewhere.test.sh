#!/usr/bin/env bash
#
# While another push has the engine, the checks may run elsewhere, through a
# command of the author's. Its word is taken only when it says that they
# passed: anything unclear leaves the push waiting, as if there were none.
set -uo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# Short, because gpg's agent listens on a socket and its path has a limit.
work="$(mktemp -d /tmp/elseXXXXXX)"
holder=''
export GNUPGHOME="${work}/keys" HOME="${work}"
trap '[ -n "${holder}" ] && kill -9 "${holder}" 2>/dev/null; gpgconf --kill gpg-agent 2>/dev/null; rm -rf "${work}"' EXIT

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
gpg --batch --quiet --passphrase '' --quick-gen-key 'test@example.invalid' ed25519 sign never 2>/dev/null
git config --global user.name 'Test'
git config --global user.email 'test@example.invalid'
git config --global user.signingkey 'test@example.invalid'
git config --global init.defaultBranch main

printf '#!/usr/bin/env bash\necho "$2" >> "%s/here"\n' "${work}" > "${work}/bin/dagger"
printf '#!/usr/bin/env bash\nexit 0\n' > "${work}/bin/docker"
cat > "${work}/bin/elsewhere" <<FAKE
#!/usr/bin/env bash
printf '%s %s\n' "\$(cat "\$1/a.txt")" "\${*:2}" >> "${work}/elsewhere"
exit "\$(cat "${work}/answer")"
FAKE
chmod +x "${work}"/bin/*
export PATH="${work}/bin:${PATH}"

git init --quiet --bare "${work}/remote"
git init --quiet "${work}/one"
cd "${work}/one" || exit 1
git remote add origin "${work}/remote"
mkdir -p scripts/hooks nuxt
cp "${here}"/pre-push "${here}"/pre-push-* scripts/hooks/
echo '{}' > dagger.json
echo one > a.txt
git add . && git commit --quiet -m 'one'
git push --quiet origin main 2>/dev/null
ln -s "${work}/one/scripts/hooks/pre-push" .git/hooks/pre-push
git checkout --quiet -b topic
echo two > a.txt
git commit --quiet -am 'two'

hold() {
  rm -f "${work}/held"
  bash -c "source '${here}/pre-push-one-at-a-time'; one_at_a_time; touch '${work}/held'; exec sleep 60" > /dev/null 2>&1 &
  holder=$!
  local tries=0
  until [ -e "${work}/held" ] || [ "${tries}" -ge 100 ]; do sleep 0.1; tries=$((tries + 1)); done
}
let_go() { kill -9 "${holder}" 2>/dev/null; wait "${holder}" 2>/dev/null; holder=''; }

# pushes <seconds>: what became of it, and where the checks ran.
pushes() {
  rm -f "${work}/here" "${work}/elsewhere"
  git -C "${work}/remote" for-each-ref --format='delete %(refname)' refs/checks refs/heads/topic | git -C "${work}/remote" update-ref --stdin
  timeout "$1" git push --quiet origin topic > "${work}/said" 2>&1
  printf 'pushed:%s here:%s elsewhere:%s signed:%s\n' \
    "$(git -C "${work}/remote" for-each-ref refs/heads/topic | grep -c .)" \
    "$(cat "${work}/here" 2>/dev/null | tr '\n' ' ')" "$(cat "${work}/elsewhere" 2>/dev/null)" \
    "$(git -C "${work}/remote" for-each-ref refs/checks | grep -c .)"
}
says() { grep -c "$1" "${work}/said"; }

ran_here='pushed:1 here:all browser-suite  elsewhere: signed:1'
waited='pushed:0 here: elsewhere:two all browser-suite signed:0'

echo 0 > "${work}/answer"
git config --global checks.elsewhere "${work}/bin/elsewhere"
check "$(pushes 60)" "${ran_here}" 'nobody is ahead: the checks run here, command or not'

hold
check "$(pushes 60)" 'pushed:1 here: elsewhere:two all browser-suite signed:1' 'somebody is ahead: they pass elsewhere, and the push goes'

echo 1 > "${work}/answer"
check "$(pushes 60)" "${waited}" 'they fail elsewhere: the push stops'
check "$(says 'failed elsewhere')" 1 'and says where'
check "$(says 'waiting')" 0 'without waiting to fail again'

for answer in 75 2 137; do
  echo "${answer}" > "${work}/answer"
  check "$(pushes 4)" "${waited}" "no answer from there (${answer}): nothing is pushed on its word"
  check "$(says 'waiting')" 1 'and the push waits its turn'
done

( sleep 2; kill -9 "${holder}" ) &
check "$(pushes 60)" 'pushed:1 here:all browser-suite  elsewhere:two all browser-suite signed:1' 'then runs its checks here'
wait "${holder}" 2>/dev/null
holder=''

hold
for none in unset missing; do
  if [ "${none}" = unset ]; then git config --global --unset checks.elsewhere; else git config --global checks.elsewhere "${work}/none"; fi
  check "$(pushes 4)" 'pushed:0 here: elsewhere: signed:0' "the command is ${none}: the push waits, as before"
  check "$(says 'waiting')$(says 'elsewhere')" 10 'and nothing is said of elsewhere'
done
let_go

if [ "${fail}" -gt 0 ]; then
  printf '\nnot ok: %d of %d checks failed\n' "${fail}" "$((ok + fail))"
  exit 1
fi
printf 'ok: %d checks — checks that ran elsewhere are believed only when they passed\n' "${ok}"
