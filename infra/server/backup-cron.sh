#!/usr/bin/env bash
# Daily backup job installed by bootstrap.sh in /etc/cron.d (docs/OPERACAO.md section 5): runs
# infra/backup/backup.sh against the server stack and, on the first day of each month, restore-test.sh on the folder
# it just wrote. Reports to the Healthchecks.io check of HEALTHCHECKS_BACKUP_URL (start, then success or fail with
# the output as the body), which emails when a run fails or does not happen. Usage: infra/server/backup-cron.sh
set -euo pipefail
# shellcheck source=infra/server/lib.sh
source "$(dirname "$0")/lib.sh"

HC_URL=$(env_value HEALTHCHECKS_BACKUP_URL)
OUTPUT=$(mktemp)
trap 'rm -f "$OUTPUT"' EXIT

# Commands chained with || return: errexit does not apply inside a function called from an if.
backup_and_check() {
  local folder
  folder=$(BACKUP_COMPOSE=$(compose_command) "$CASTRO_REPO_DIR/infra/backup/backup.sh" | tail -n 1) || return 1
  log "backup written to $folder"
  if [ "$(date +%d)" = 01 ]; then "$CASTRO_REPO_DIR/infra/backup/restore-test.sh" "$folder" || return 1; fi
}

echo | healthchecks_ping "$HC_URL" /start
if backup_and_check >"$OUTPUT" 2>&1; then
  cat "$OUTPUT"
  tail -c 10000 "$OUTPUT" | healthchecks_ping "$HC_URL"
else
  cat "$OUTPUT"
  tail -c 10000 "$OUTPUT" | healthchecks_ping "$HC_URL" /fail
  exit 1
fi
