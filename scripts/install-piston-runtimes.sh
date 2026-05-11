#!/usr/bin/env bash
# ────────────────────────────────────────────────────────────────────────────
# Install language runtimes into the Piston sandbox — defensively.
# ────────────────────────────────────────────────────────────────────────────
#
# Piston ships without languages pre-installed; they're fetched on demand
# via the /packages API. We pin exact versions here so every dev machine
# and every prod node runs identical runtimes.
#
# Why this script is defensive (not just a fire-and-forget loop):
#   - Installs CAN fail (network, missing package in Piston's catalog,
#     half-extracted volume). A silent failure produces "runtime is
#     unknown" errors at execute time, which is much harder to debug
#     than "this script failed".
#   - We verify each install by re-querying /runtimes afterwards. If
#     the expected (language, version) doesn't appear, we surface it
#     clearly and exit non-zero so CI / first-run setup notices.
#
# Usage:
#   ./scripts/install-piston-runtimes.sh
#
# Edit LANGUAGES to add/remove runtimes. Versions MUST exist in Piston's
# package catalog (https://github.com/engineer-man/piston/tree/master/packages).
# Check what's installable with:
#   curl -s http://localhost:2000/api/v2/packages | jq

set -euo pipefail

PISTON_BASE_URL="${PISTON_BASE_URL:-http://localhost:2000}"

# language → version. Must match `PISTON_LANGUAGE_MAPPING` in
# backend/src/coding-interview/executor.types.ts — if you change a
# version here, change it there too.
declare -a LANGUAGES=(
  # Use the language names Piston REGISTERS the runtime under (visible
  # in /api/v2/runtimes), NOT the names accepted by /api/v2/packages.
  # `node` would install fine but the runtime is registered as
  # `javascript` — using the registered name keeps install + execute
  # in sync. See the comment in executor.types.ts.
  "javascript:20.11.1"
  "typescript:5.0.3"
  "python:3.12.0"
  "java:15.0.2"
  "go:1.16.2"
  # C# deferred — Piston's catalog has csharp.net@5.0.201, not 6.12.0
  # we originally pinned. No Phase A problem ships C# starter code, so
  # this is a no-op for v1. Re-enable in Phase B after verifying with:
  #   curl -s http://localhost:2000/api/v2/packages \
  #     | jq '.[] | select(.language | test("csharp"; "i"))'
)

cyan()  { printf '\033[36m%s\033[0m' "$1"; }
green() { printf '\033[32m%s\033[0m' "$1"; }
red()   { printf '\033[31m%s\033[0m' "$1"; }
amber() { printf '\033[33m%s\033[0m' "$1"; }

echo "Installing Piston language packages from ${PISTON_BASE_URL}"
echo

# Sanity check 1: Piston is reachable at all.
if ! curl -s -f -o /dev/null "${PISTON_BASE_URL}/api/v2/runtimes"; then
  echo "$(red ERROR): cannot reach Piston at ${PISTON_BASE_URL}." >&2
  echo "        Is the container running? Try:  docker compose ps" >&2
  exit 1
fi

# Sanity check 2: Piston's package catalog isn't empty. If it is, the
# container can't reach its package index — usually a network issue
# inside Docker.
catalog_count=$(curl -s "${PISTON_BASE_URL}/api/v2/packages" | jq 'length' 2>/dev/null || echo 0)
if [ "${catalog_count}" -eq 0 ]; then
  echo "$(red ERROR): Piston's package catalog is empty." >&2
  echo "        The container can't reach the package index." >&2
  echo "        Check network with:  docker compose exec karworks-piston curl -I https://github.com" >&2
  exit 1
fi
echo "Piston has $(cyan "${catalog_count}") installable runtimes in its catalog."
echo

# Snapshot of what's installed BEFORE we touch anything.
installed_before=$(curl -s "${PISTON_BASE_URL}/api/v2/runtimes")
echo "Already installed: $(echo "${installed_before}" | jq -r 'length // 0') runtime(s)."
echo

fail_count=0
for entry in "${LANGUAGES[@]}"; do
  language="${entry%%:*}"
  version="${entry##*:}"
  label="${language}@${version}"

  # Skip if already installed — same (language, version) pair appearing
  # in the runtimes list means we don't need to re-install.
  if echo "${installed_before}" \
       | jq -e --arg l "${language}" --arg v "${version}" \
            'any(.[]; .language == $l and .version == $v)' >/dev/null 2>&1; then
    echo "$(amber "↻") ${label}  already installed"
    continue
  fi

  printf "%s %-30s … " "$(cyan "→")" "${label}"
  response=$(curl -s -w '\n__HTTP_CODE__:%{http_code}' \
    -X POST "${PISTON_BASE_URL}/api/v2/packages" \
    -H "Content-Type: application/json" \
    -d "{\"language\":\"${language}\",\"version\":\"${version}\"}")
  http_code="${response##*__HTTP_CODE__:}"
  body="${response%__HTTP_CODE__:*}"

  # "Already installed" can come back with non-200 in some Piston builds.
  # Treat it as success regardless of status code — the post-install
  # /runtimes verification below catches any genuine inconsistency.
  if echo "${body}" | grep -q '"Already installed"'; then
    echo "$(amber "↻") (already installed, server-reported)"
    continue
  fi
  if [ "${http_code}" != "200" ]; then
    echo "$(red FAILED) (HTTP ${http_code})"
    echo "    ${body}"
    fail_count=$((fail_count + 1))
    continue
  fi

  # Verify it actually shows up in /runtimes — Piston returns 200 even
  # when an install half-fails in some edge cases.
  if curl -s "${PISTON_BASE_URL}/api/v2/runtimes" \
       | jq -e --arg l "${language}" --arg v "${version}" \
            'any(.[]; .language == $l and .version == $v)' >/dev/null 2>&1; then
    echo "$(green OK)"
  else
    echo "$(red "INSTALLED BUT NOT REGISTERED")"
    echo "    response was: ${body}"
    fail_count=$((fail_count + 1))
  fi
done

echo
echo "Final runtimes registered with Piston:"
curl -s "${PISTON_BASE_URL}/api/v2/runtimes" | jq -r '.[] | "  · " + .language + "@" + .version'
echo

if [ "${fail_count}" -gt 0 ]; then
  echo "$(red "${fail_count} runtime(s) failed to install.") See messages above."
  exit 1
fi

echo "$(green "All requested runtimes installed.")"
