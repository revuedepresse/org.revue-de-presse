#!/usr/bin/env bash
# Bubblewrap helpers ported from legacy/fun.sh.
#
#   install_bubblewrap   — pin Node to .nvmrc via asdf and install
#                          @bubblewrap/cli globally.
#   update_twa           — run `bubblewrap update` against twa-manifest.json,
#                          which is tracked in git (it carries appVersionCode,
#                          the value Play requires to increase per upload).

set -Eeuo pipefail

install_bubblewrap() {
  if command -v asdf >/dev/null 2>&1 && [ -f "./.nvmrc" ]; then
    asdf install nodejs "$(cat ./.nvmrc)"
  fi
  npm install -g @bubblewrap/cli
}

# Bubblewrap (and the gradle build it spawns) refuses to run when both
# ANDROID_HOME and ANDROID_SDK_ROOT are set to different paths. Bubblewrap
# pins ANDROID_HOME to ~/.bubblewrap/android_sdk; if the user also has
# Homebrew's android-commandlinetools on PATH, ANDROID_SDK_ROOT collides
# and gradle aborts. Clear the legacy variable for any TWA invocation.
unset ANDROID_SDK_ROOT

# Floors, not pins: `bubblewrap update` rewrites app/build.gradle from its own
# template on every run, and these are applied afterwards only when what the
# template wrote is lower. A template that has moved ahead is left alone.
ABH_MIN_VERSION="2.7.2"
TARGET_SDK_VERSION="36"

# What _verify_artefacts holds the built bundle to, so a build that lost the
# pin above fails here instead of at upload.
MIN_TARGET_SDK_VERSION="36"

# AGP's default rules file carries `-dontoptimize`; only the -optimize variant
# lets R8 do more than shrink and obfuscate.
R8_PROGUARD_FILE="proguard-android-optimize.txt"

# Raised together: each plugin release has a minimum Gradle.
ANDROID_PLUGIN_MIN_VERSION="9.0.1"
GRADLE_MIN_VERSION="9.1.0"

# The lower of two dotted versions; either one when they are equal.
_lower_version() {
  printf '%s\n%s\n' "$1" "$2" | sort -V | head -1
}

_pin_gradle_overrides() {
  local gradle="app/build.gradle"
  [ -f "$gradle" ] || return 0
  local found
  found="$(grep -oE "androidbrowserhelper:[0-9]+\\.[0-9]+\\.[0-9]+" "$gradle" | head -1 |
    sed -E 's|.*:||' || true)"
  if [ -n "$found" ] && [ "$found" = "$(_lower_version "$found" "$ABH_MIN_VERSION")" ] &&
    [ "$found" != "$ABH_MIN_VERSION" ]; then
    sed -i.tmp -E "s|(androidbrowserhelper:)[0-9]+\\.[0-9]+\\.[0-9]+|\\1${ABH_MIN_VERSION}|" "$gradle"
    rm -f "${gradle}.tmp"
    printf '✓ raised androidbrowserhelper from %s to %s in %s\n' \
      "$found" "${ABH_MIN_VERSION}" "$gradle"
  fi
  found="$(grep -oE "targetSdkVersion [0-9]+" "$gradle" | head -1 | sed -E 's|[^0-9]||g' || true)"
  if [ -n "$found" ] && [ "$found" -lt "$TARGET_SDK_VERSION" ]; then
    sed -i.tmp -E "s|(targetSdkVersion )[0-9]+|\\1${TARGET_SDK_VERSION}|" "$gradle"
    rm -f "${gradle}.tmp"
    printf '✓ raised targetSdkVersion from %s to %s in %s\n' \
      "$found" "${TARGET_SDK_VERSION}" "$gradle"
  fi
  pnpm --silent exec tsx scripts/pin-release-rules.ts "$gradle" "${R8_PROGUARD_FILE}"
  pnpm --silent exec tsx scripts/raise-android-tools.ts . \
    "${ANDROID_PLUGIN_MIN_VERSION}" "${GRADLE_MIN_VERSION}"
}

# Wait for the staged manifest to answer. Ten seconds in 100ms steps: the
# server is node starting on loopback, so this is up in well under a second
# and the ceiling only matters when something is wrong.
_await_manifest_server() {
  local attempt=0
  while [ "$attempt" -lt 100 ]; do
    curl -sf -o /dev/null --max-time 1 "$1" && return 0
    attempt=$((attempt + 1))
    sleep 0.1
  done

  return 1
}

# Bubblewrap (`update` and `build`) always fetches webManifestUrl. When the
# production deploy lags behind the next TWA we want to ship, swap the URL
# to a local server hosting public/manifest.webmanifest + icons for the
# duration of the bubblewrap call, then restore.
_with_local_manifest() {
  local original_url http_status needs_local_serve=0 srv_pid="" stage_dir rc=0
  original_url="$(grep -oE '"webManifestUrl": *"[^"]+"' twa-manifest.json | head -1 | sed -E 's/.*"webManifestUrl": *"([^"]+)"/\1/')"
  if [ -n "$original_url" ]; then
    http_status="$(curl -s -o /dev/null -w '%{http_code}' "$original_url" || true)"
    [ "$http_status" != "200" ] && needs_local_serve=1
  fi
  if [ "$needs_local_serve" = "1" ]; then
    printf 'webManifestUrl unreachable (status %s); serving local copy on 127.0.0.1:8765.\n' "$http_status"
    stage_dir="$(mktemp -d)"
    cp public/manifest.webmanifest "$stage_dir/"
    cp public/revue-de-presse_512x512_006663.png "$stage_dir/" 2>/dev/null || true
    cp public/revue-de-presse_512x512_monochrome.png "$stage_dir/" 2>/dev/null || true
    cp public/revue-de-presse_48x48_monochrome.png "$stage_dir/" 2>/dev/null || true
    if [ ! -x node_modules/.bin/tsx ]; then
      printf 'node_modules/.bin/tsx is missing — run `pnpm install` before building the TWA.\n' >&2
      rm -rf "$stage_dir"
      return 1
    fi
    # exec, and the runner rather than `pnpm exec`, so $! is the process that
    # ends up holding the port: killing a wrapper leaves the server orphaned
    # on 8765, and the next build then serves the stale staging directory.
    (exec node_modules/.bin/tsx scripts/serve-manifest.ts "$stage_dir" 8765 >/dev/null 2>&1) &
    srv_pid=$!
    if ! _await_manifest_server "http://127.0.0.1:8765/manifest.webmanifest"; then
      printf 'The local manifest server did not come up on 127.0.0.1:8765.\n' >&2
      kill "$srv_pid" 2>/dev/null || true
      rm -rf "$stage_dir"
      return 1
    fi
    cp twa-manifest.json twa-manifest.json.bak
    sed -i.tmp -E "s|\"webManifestUrl\": *\"[^\"]+\"|\"webManifestUrl\": \"http://127.0.0.1:8765/manifest.webmanifest\"|" twa-manifest.json
    rm -f twa-manifest.json.tmp
  fi
  "$@" || rc=$?
  if [ "$needs_local_serve" = "1" ]; then
    mv twa-manifest.json.bak twa-manifest.json
    [ -n "$srv_pid" ] && kill "$srv_pid" 2>/dev/null || true
    # Resync manifest-checksum.txt to the restored manifest so a subsequent
    # plain `bubblewrap build` doesn't detect a change and try to re-fetch
    # the still-unreachable production webManifestUrl. (Bubblewrap stores
    # SHA-1 of twa-manifest.json contents in manifest-checksum.txt and
    # triggers an update if the hash differs.)
    if [ -f manifest-checksum.txt ]; then
      printf '%s' "$(shasum -a 1 twa-manifest.json | awk '{print $1}')" > manifest-checksum.txt
    fi
  fi
  return $rc
}

update_twa() {
  if [ ! -f ./twa-manifest.json ]; then
    printf 'twa-manifest.json missing — it is tracked in git; restore it with `git checkout -- twa-manifest.json`.\n' >&2
    return 1
  fi
  _with_local_manifest bubblewrap update
  _pin_gradle_overrides
}

# Signing passwords come from the environment, or from ./.env when it holds
# them. An exported value always wins, so CI can pass them without a file.
_load_signing_env() {
  local env_file name value
  for name in BUBBLEWRAP_KEYSTORE_PASSWORD BUBBLEWRAP_KEY_PASSWORD; do
    [ -n "${!name:-}" ] && continue
    # .env.local last, so it wins: it is the per-machine override both Nuxt
    # and the social packages use, and looking only in .env sent anyone who
    # followed that convention to "No signing passwords" with the value sat
    # in a file beside it.
    for env_file in ./.env ./.env.local; do
      [ -f "$env_file" ] || continue
      value="$(sed -nE "s/^[[:space:]]*(export[[:space:]]+)?${name}=(.*)$/\\2/p" "$env_file" | tail -1)"
      value="${value%$'\r'}"
      case "$value" in
        \"*\") value="${value#\"}"; value="${value%\"}" ;;
        \'*\') value="${value#\'}"; value="${value%\'}" ;;
      esac
      if [ -n "$value" ]; then
        export "$name=$value"
      fi
    done
  done

  # The script runs under `set -e`, and a file that simply does not name the
  # variable must not read as failure.
  return 0
}

# Refuse to hand over a bundle Play would reject for its target API level.
_verify_artefacts() {
  local bundle apk aapt2 target code apk_target manifest_code optimised shrunk facts
  bundle="$(pwd)/app-release-bundle.aab"
  apk="$(pwd)/app-release-signed.apk"

  if [ ! -f "$bundle" ]; then
    printf '\n✗ No bundle at %s — the build produced nothing to upload.\n' "$bundle" >&2
    return 1
  fi

  # targetSdkVersion=36 / versionCode=32 / r8Optimised=true / ..., one field a line.
  facts="$(pnpm --silent exec tsx scripts/read-bundle-facts.ts "$bundle" || true)"
  target="$(printf '%s\n' "$facts" | sed -n 's/^targetSdkVersion=//p')"
  code="$(printf '%s\n' "$facts" | sed -n 's/^versionCode=//p')"
  optimised="$(printf '%s\n' "$facts" | sed -n 's/^r8Optimised=//p')"
  shrunk="$(printf '%s\n' "$facts" | sed -n 's/^resourcesOptimised=//p')"

  case "$target" in
    '' | *[!0-9]*)
      printf '\n✗ Could not read targetSdkVersion from %s. Refusing to call this build good.\n' \
        "$bundle" >&2
      return 1
      ;;
  esac

  if [ "$target" -lt "$MIN_TARGET_SDK_VERSION" ]; then
    printf '\n✗ %s targets API %s; Play requires %s or higher.\n' \
      "$bundle" "$target" "$MIN_TARGET_SDK_VERSION" >&2
    printf '  The targetSdkVersion pin did not reach app/build.gradle. Run `make build-twa`\n' >&2
    printf '  rather than `bubblewrap build`, then check the file:\n' >&2
    printf '    grep targetSdkVersion app/build.gradle\n' >&2
    return 1
  fi

  aapt2="$(ls -d "${HOME}"/.bubblewrap/android_sdk/build-tools/*/aapt2 2>/dev/null | sort -V | tail -1 || true)"
  if [ -n "$aapt2" ] && [ -f "$apk" ]; then
    apk_target="$("$aapt2" dump badging "$apk" 2>/dev/null |
      sed -nE "s/.*targetSdkVersion:'([0-9]+)'.*/\1/p" | head -1 || true)"
    case "$apk_target" in
      '' | *[!0-9]*) : ;;
      *)
        if [ "$apk_target" -lt "$MIN_TARGET_SDK_VERSION" ]; then
          printf '\n✗ %s targets API %s; Play requires %s or higher.\n' \
            "$apk" "$apk_target" "$MIN_TARGET_SDK_VERSION" >&2
          return 1
        fi
        ;;
    esac
  fi

  manifest_code="$(grep -oE '"appVersionCode": *[0-9]+' twa-manifest.json | head -1 |
    sed -E 's/[^0-9]+//' || true)"
  if [ -n "$code" ] && [ -n "$manifest_code" ] && [ "$code" != "$manifest_code" ]; then
    printf '\n! Bundle version code %s, twa-manifest.json %s. One of the two is stale;\n' \
      "$code" "$manifest_code" >&2
    printf '  commit the manifest the build wrote, or rebuild before uploading.\n' >&2
  fi

  if [ "$optimised" = "false" ]; then
    printf '\n! R8 shrank and obfuscated this bundle but did not optimise it, which is\n' >&2
    printf '  the Play Console recommendation on memory and performance. Check that\n' >&2
    printf '  app/build.gradle still names %s:\n' "$R8_PROGUARD_FILE" >&2
    printf '    grep -A3 "release {" app/build.gradle\n' >&2
  fi

  if [ "$shrunk" != "true" ]; then
    printf '\n! R8 reports no optimised resource shrinking in this bundle, which the Play\n' >&2
    printf '  Console recommends. Check that both of these still carry their floors:\n' >&2
    printf '    grep shrinkResources app/build.gradle; grep tools.build:gradle build.gradle\n' >&2
  fi

  printf '\n✓ bundle targets API %s, version code %s\n' "$target" "${code:-unknown}"
}

# Say which file was built and what version Play reads from it. Two bundles
# of the same name, one stale, is an upload rejected for a version code
# already used.
_report_artefacts() {
  local aapt2 apk bundle line
  bundle="$(pwd)/app-release-bundle.aab"
  apk="$(pwd)/app-release-signed.apk"
  [ -f "$bundle" ] || return 0
  printf '\n'
  aapt2="$(ls -d "${HOME}"/.bubblewrap/android_sdk/build-tools/*/aapt2 2>/dev/null | sort -V | tail -1 || true)"
  if [ -n "$aapt2" ] && [ -f "$apk" ]; then
    line="$("$aapt2" dump badging "$apk" 2>/dev/null | head -1 || true)"
    [ -n "$line" ] && printf 'Built %s\n' "${line#package: }"
  fi
  printf 'Upload this file:\n  %s\n' "$bundle"
  { find "${HOME}/repositories" -name app-release-bundle.aab ! -path "$bundle" 2>/dev/null || true; } |
    while read -r other; do
      printf 'Older bundle of the same name, do NOT upload:\n  %s (%s)\n' \
        "$other" "$(date -r "$other" '+%Y-%m-%d %H:%M' 2>/dev/null)"
    done
}

build_twa() {
  if [ ! -f ./twa-manifest.json ]; then
    printf 'twa-manifest.json missing — run `make update-twa` first.\n' >&2
    return 1
  fi
  _load_signing_env
  if [ -z "${BUBBLEWRAP_KEYSTORE_PASSWORD:-}" ] || [ -z "${BUBBLEWRAP_KEY_PASSWORD:-}" ]; then
    printf 'No signing passwords. Put BUBBLEWRAP_KEYSTORE_PASSWORD and BUBBLEWRAP_KEY_PASSWORD in nuxt/.env, or export them, or run `bubblewrap build` directly.\n' >&2
    return 1
  fi
  # Run update + build inside one local-manifest session so neither call
  # re-fetches the unreachable production webManifestUrl.
  _with_local_manifest bash -c "
    set -e
    bubblewrap update
    $(declare -f _lower_version)
    $(declare -f _pin_gradle_overrides)
    ABH_MIN_VERSION='${ABH_MIN_VERSION}' TARGET_SDK_VERSION='${TARGET_SDK_VERSION}' \
      R8_PROGUARD_FILE='${R8_PROGUARD_FILE}' \
      ANDROID_PLUGIN_MIN_VERSION='${ANDROID_PLUGIN_MIN_VERSION}' \
      GRADLE_MIN_VERSION='${GRADLE_MIN_VERSION}' _pin_gradle_overrides
    # Decline the 'twa-manifest.json changed' prompt — update just synced.
    printf 'n\n' | bubblewrap build --skipPwaValidation
  "
  _verify_artefacts
  _report_artefacts
}

if [ "${1-}" = "install" ]; then install_bubblewrap; fi
if [ "${1-}" = "update" ]; then update_twa; fi
if [ "${1-}" = "build" ]; then build_twa; fi
