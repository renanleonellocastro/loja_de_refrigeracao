#!/usr/bin/env bash
# Fixes in the working tree every advisory that has a fixed release (docs/SEGURANCA.md section 5). Run by
# .github/workflows/security-autofix.yml, which commits the result; it is also safe to run by hand.
#   1. pnpm itself: neither Dependabot nor `pnpm audit --fix` updates "packageManager", and an advisory on it
#      fails the audit of every pull request, so it goes first.
#   2. Vulnerable packages whose accepted range already includes the fix: renew them in the lockfile.
#   3. The ones still vulnerable, because their parent caps the range: `pnpm audit --fix` adds an override.
# Usage: infra/security-autofix.sh
set -euo pipefail

cd "$(dirname "$0")/.."
PINNED_PNPM_FILES=(package.json infra/docker/api.Dockerfile infra/docker/web.Dockerfile)

# `pnpm audit` exits non zero when it finds advisories; an answer without "advisories" is a real failure.
vulnerable_packages() {
  local report
  report="$(pnpm audit --json || true)"
  jq -r 'if has("advisories") then [.advisories[].module_name] | unique | .[]
         else error("pnpm audit failed") end' <<<"$report"
}

update_pnpm() {
  local current latest file content
  current="$(jq -r '.packageManager | ltrimstr("pnpm@")' package.json)"
  latest="$(npm view "pnpm@latest-${current%%.*}" version)"
  for file in "${PINNED_PNPM_FILES[@]}"; do
    content="$(sed "s/pnpm@${current//./\\.}/pnpm@$latest/" "$file")"
    printf '%s\n' "$content" >"$file"
  done
  echo "pnpm $current -> $latest"
}

packages="$(vulnerable_packages)"
if grep -qx pnpm <<<"$packages"; then
  update_pnpm
  pnpm install --lockfile-only --no-frozen-lockfile
  packages="$(vulnerable_packages)"
fi

if [ -n "$packages" ]; then
  # Package names have no spaces, so splitting the list into arguments is safe.
  # shellcheck disable=SC2086
  pnpm update --recursive --depth Infinity --no-save --lockfile-only $packages
  packages="$(vulnerable_packages)"
fi

if [ -n "$packages" ]; then
  pnpm audit --fix || true
  pnpm install --lockfile-only --no-frozen-lockfile
  pnpm exec prettier --write pnpm-workspace.yaml
fi

echo "Still vulnerable: $(vulnerable_packages | tr '\n' ' ')"
