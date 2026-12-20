#!/usr/bin/env bash
# Health watch installed by bootstrap.sh in /etc/cron.d, every 5 minutes (docs/OPERACAO.md section 9):
#   * /ready on 127.0.0.1 answers 200: pings HEALTHCHECKS_READY_URL. No ping for 10 minutes means an alert email
#     (server off, stack down or database unreachable).
#   * errors (pino level 50 or 60) logged by the API or the worker in the last 5 minutes: pings
#     HEALTHCHECKS_ERRORS_URL/fail with the lines as the body, so the alert email shows them; none: success ping.
# The public address is watched from outside by UptimeRobot (or the Uptime Kuma of ADR 0012).
# Usage: infra/server/watch.sh
set -euo pipefail
# shellcheck source=infra/server/lib.sh
source "$(dirname "$0")/lib.sh"

check_ready() {
  if curl -fsS --max-time 10 "$(ready_url)" >/dev/null 2>&1; then
    echo | healthchecks_ping "$(env_value HEALTHCHECKS_READY_URL)"
  else
    log "not ready: $(ready_url)"
  fi
}

check_errors() {
  local errors
  errors=$(compose logs --since 5m --no-color --no-log-prefix api worker 2>&1 | grep -E '"level":(50|60)' || true)
  if [ -z "$errors" ]; then
    echo | healthchecks_ping "$(env_value HEALTHCHECKS_ERRORS_URL)"
    return
  fi
  log "$(printf '%s\n' "$errors" | wc -l) error lines in the last 5 minutes"
  printf '%s\n' "$errors" | tail -c 10000 | healthchecks_ping "$(env_value HEALTHCHECKS_ERRORS_URL)" /fail
}

check_ready
check_errors
