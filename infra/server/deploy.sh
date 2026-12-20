#!/usr/bin/env bash
# Deploys a published version on this server (docs/OPERACAO.md section 2), as the deploy user:
#   1. backup of the running stack (infra/backup/backup.sh), so a failed migration can be undone;
#   2. checks out the tag (compose files, Caddyfile and scripts of that version) and sets IMAGE_TAG;
#   3. pulls the images from GHCR, recreates what changed and waits for /ready;
#   4. on any failure, goes back to the previous tag and exits with an error.
# Rollback is the same command with an older tag. Called by .github/workflows/deploy.yml over Tailscale SSH and by
# bootstrap.sh. Usage: infra/server/deploy.sh v1.2.0
# CASTRO_SKIP_PULL=1 uses images already on the machine (tests with locally built images).
set -euo pipefail

# git checkout rewrites this file, and bash reads scripts while running them: run from a private copy.
if [ -z "${CASTRO_DEPLOY_COPY:-}" ]; then
  copy=$(mktemp)
  cp "$0" "$copy"
  CASTRO_REPO_DIR=$(cd "$(dirname "$0")/../.." && pwd) CASTRO_DEPLOY_COPY=$copy exec bash "$copy" "$@"
fi
trap 'rm -f "$CASTRO_DEPLOY_COPY"' EXIT
# shellcheck source=infra/server/lib.sh
source "$CASTRO_REPO_DIR/infra/server/lib.sh"

TAG=${1:-}
PREVIOUS=$(env_value IMAGE_TAG)
DEPLOY_LOG=${CASTRO_DEPLOY_LOG:-$(dirname "$CASTRO_REPO_DIR")/logs/deploys.log}

check_tag() {
  if [[ ! "$TAG" =~ ^v[0-9]+\.[0-9]+\.[0-9]+([-.][0-9A-Za-z.-]+)?$ ]]; then
    echo "usage: $0 vX.Y.Z (got '$TAG')" >&2
    exit 2
  fi
}

backup_if_running() {
  if [ -z "$(compose ps --quiet --status running postgres 2>/dev/null)" ]; then return 0; fi
  log "backup before deploying $TAG"
  BACKUP_COMPOSE=$(compose_command) "$CASTRO_REPO_DIR/infra/backup/backup.sh" | tail -n 1
}

# Commands chained with || return: errexit does not apply inside a function called from an if.
switch_to() {
  log "switching to $1"
  git -C "$CASTRO_REPO_DIR" fetch --quiet --force --tags origin || return 1
  git -C "$CASTRO_REPO_DIR" -c advice.detachedHead=false checkout --quiet --force "$1" || return 1
  set_env_value IMAGE_TAG "$1" || return 1
  if [ -z "${CASTRO_SKIP_PULL:-}" ]; then compose pull --quiet || return 1; fi
  compose up --detach --remove-orphans --wait --wait-timeout 300 || return 1
  # The Caddyfile is a bind mount and checkout replaces the file, so Caddy must be recreated to read the new one.
  compose up --detach --no-deps --force-recreate --wait --wait-timeout 60 caddy || return 1
  wait_ready 120 || return 1
}

record() {
  mkdir -p "$(dirname "$DEPLOY_LOG")"
  printf '%s\t%s\t%s\n' "$(date '+%Y-%m-%d %H:%M:%S')" "$1" "$2" >>"$DEPLOY_LOG"
}

roll_back() {
  log "deploy of $TAG failed"
  record "$TAG" failed
  if [ -z "$PREVIOUS" ] || [ "$PREVIOUS" = "$TAG" ]; then exit 1; fi
  if switch_to "$PREVIOUS"; then record "$PREVIOUS" rolled-back; else record "$PREVIOUS" rollback-failed; fi
  log "back on $PREVIOUS; if $TAG changed the schema incompatibly, restore the backup above (OPERACAO.md 5)"
  exit 1
}

check_tag
backup_if_running
if ! switch_to "$TAG"; then roll_back; fi
record "$TAG" ok
log "deployed $TAG ($(ready_url) is ready)"
