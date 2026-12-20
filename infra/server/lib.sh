# Shared helpers of the server scripts (deploy.sh, backup-cron.sh, watch.sh). Sourced, never executed.
# The settings live in infra/.env.production, the same file the Compose stack reads (docs/OPERACAO.md section 3).
# shellcheck shell=bash

CASTRO_REPO_DIR=${CASTRO_REPO_DIR:-$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)}
CASTRO_ENV_FILE=${CASTRO_ENV_FILE:-$CASTRO_REPO_DIR/infra/.env.production}
CASTRO_COMPOSE_FILES="-f infra/compose.production.yaml -f infra/compose.tunnel.yaml"

log() {
  printf '%s %s\n' "$(date '+%Y-%m-%d %H:%M:%S')" "$*"
}

# Value of NAME in the env file, without the surrounding double quotes; empty when missing.
env_value() {
  local line
  line=$(grep -E "^$1=" "$CASTRO_ENV_FILE" 2>/dev/null | tail -n 1 || true)
  line=${line#*=}
  line=${line%\"}
  printf '%s' "${line#\"}"
}

# Sets NAME=VALUE in a file (set_value_in FILE NAME VALUE): replaces the line in place, or appends it. The value
# goes through ENVIRON, so tokens with any character survive; cat keeps the owner and the mode of the file.
set_value_in() {
  touch "$1"
  SET_VALUE=$3 awk -v name="$2" 'index($0, name "=") == 1 { print name "=" ENVIRON["SET_VALUE"]; found = 1; next }
    { print } END { if (!found) print name "=" ENVIRON["SET_VALUE"] }' "$1" >"$1.new"
  cat "$1.new" >"$1"
  rm -f "$1.new"
}

set_env_value() {
  set_value_in "$CASTRO_ENV_FILE" "$1" "$2"
}

# Compose command of the stack, relative to the repository root. Production adds the cloudflared service.
compose_command() {
  local profile=''
  if [ "$(env_value CASTRO_ROLE)" = production ]; then profile=' --profile tunnel'; fi
  printf 'docker compose %s --env-file %s%s' "$CASTRO_COMPOSE_FILES" "$CASTRO_ENV_FILE" "$profile"
}

compose() {
  # Word splitting of the command is intended: it holds the flags.
  # shellcheck disable=SC2046
  (cd "$CASTRO_REPO_DIR" && $(compose_command) "$@")
}

ready_url() {
  printf 'http://127.0.0.1:%s/ready' "$(env_value CASTRO_HTTP_PORT | grep . || echo 8080)"
}

# Waits until /ready answers 200, up to $1 seconds (default 180).
wait_ready() {
  local deadline=$((SECONDS + ${1:-180}))
  until curl -fsS --max-time 5 "$(ready_url)" >/dev/null 2>&1; do
    if [ "$SECONDS" -ge "$deadline" ]; then return 1; fi
    sleep 3
  done
}

# Pings a Healthchecks.io check: healthchecks_ping <url> [/start|/fail], with stdin as the body (up to 10 KB).
# Does nothing when the url is empty, so the scripts work before the check exists.
healthchecks_ping() {
  if [ -z "$1" ]; then cat >/dev/null; return 0; fi
  head -c 10000 | curl -fsS --max-time 10 --retry 3 --output /dev/null --data-binary @- "$1${2:-}" ||
    log "warning: could not ping Healthchecks.io"
}
