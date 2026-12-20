#!/usr/bin/env bash
# Runs infra/server/bootstrap.sh twice in a throwaway privileged Ubuntu 24.04 container (the same release as the
# Oracle VMs; arm64 on an arm64 machine) and checks what it set up: Docker, the deploy user, the env file with
# generated secrets, the firewall, cron and logrotate. The second run must change nothing (idempotence). The stack
# itself is not started: SMTP_URL stays empty, which also checks the "fill these values" path. The clone source is a
# temporary git repository with the working tree, tagged v0.0.0-test. Usage: infra/server/bootstrap-test.sh
set -euo pipefail

cd "$(dirname "$0")/../.."
NAME=rc-bootstrap-test-$$
WORK=$(mktemp -d)
trap 'docker rm --force "$NAME" >/dev/null 2>&1; rm -rf "$WORK"' EXIT

snapshot_repo() {
  git ls-files --cached --others --exclude-standard -z -- infra Makefile | xargs -0 -I{} cp --parents {} "$WORK/"
  git -C "$WORK" init --quiet
  git -C "$WORK" add --all
  git -C "$WORK" -c user.name=test -c user.email=test@localhost commit --quiet --message snapshot
  git -C "$WORK" tag v0.0.0-test
}

in_container() {
  docker exec "$NAME" bash -c "$1"
}

run_bootstrap() {
  in_container 'CASTRO_REPO_URL=/src bash /src/infra/server/bootstrap.sh --role production' | tee "$WORK/run$1.log"
}

# What one run leaves behind; the second run must produce the same text.
state() {
  in_container 'sha256sum /opt/castro/loja_de_refrigeracao/infra/.env.production /etc/cron.d/refrigeracao-castro \
    /etc/logrotate.d/refrigeracao-castro /etc/docker/daemon.json; iptables -S INPUT; id deploy'
}

check() {
  if in_container "$2" >/dev/null 2>&1; then echo "ok: $1"; else echo "FAILED: $1" >&2; exit 1; fi
}

assert_setup() {
  local env=/opt/castro/loja_de_refrigeracao/infra/.env.production
  check 'docker compose works' 'docker compose version'
  check 'deploy user in the docker group' 'id -nG deploy | grep -qw docker'
  check 'env file private to deploy' "[ \"\$(stat -c %U:%a $env)\" = deploy:600 ]"
  check 'generated database password' "grep -qE '^POSTGRES_PASSWORD=[0-9a-f]{48}$' $env"
  check 'generated JWT secret' "grep -qE '^JWT_SECRET=.{64}' $env"
  check 'role and image tag' "grep -qx CASTRO_ROLE=production $env && grep -qx IMAGE_TAG=v0.0.0-test $env"
  check 'firewall rejects the rest' "iptables -S INPUT | grep -q -- '-j REJECT' && iptables -S INPUT | grep -q tailscale0"
  check 'cron jobs' 'grep -q backup-cron.sh /etc/cron.d/refrigeracao-castro && grep -q watch.sh /etc/cron.d/refrigeracao-castro'
  check 'logrotate config is valid' 'logrotate --debug /etc/logrotate.d/refrigeracao-castro'
  check 'stack waits for the missing values' "grep -q 'not started yet: fill SMTP_URL CLOUDFLARE_TUNNEL_TOKEN' /src/run1.log"
}

# A third run with --env-file: filled values land in the settings (any character), placeholders and empty lines
# are skipped, the RCLONE_CONFIG_* lines go to a private rclone.env. The tunnel token stays empty, so no stack.
merge_secrets() {
  local env=/opt/castro/loja_de_refrigeracao/infra/.env.production
  cat >"$WORK/secrets.env" <<'SECRETS'
SMTP_URL=smtp://user%40x:k&e|y/=@smtp-relay.brevo.com:587
CLOUDFLARE_TUNNEL_TOKEN=
RCLONE_CONFIG_OFFSITE_ENDPOINT=https://<account id>.r2.cloudflarestorage.com
RCLONE_CONFIG_OFFSITE_ACCESS_KEY_ID=key-id
SECRETS
  in_container 'CASTRO_REPO_URL=/src bash /src/infra/server/bootstrap.sh --env-file /src/secrets.env' >"$WORK/run3.log"
  check 'secret with special characters' "grep -qxF 'SMTP_URL=smtp://user%40x:k&e|y/=@smtp-relay.brevo.com:587' $env"
  check 'rclone settings private' "[ \"\$(stat -c %U:%a /opt/castro/rclone.env)\" = deploy:600 ]"
  check 'rclone key set, placeholder skipped' \
    "grep -qx RCLONE_CONFIG_OFFSITE_ACCESS_KEY_ID=key-id /opt/castro/rclone.env && ! grep -q ENDPOINT /opt/castro/rclone.env"
  check 'backup uses the rclone settings' "grep -qx BACKUP_RCLONE_ENV_FILE=/opt/castro/rclone.env $env"
}

snapshot_repo
docker run --detach --privileged --name "$NAME" --volume "$WORK:/src:ro" ubuntu:24.04 sleep infinity >/dev/null
# The clone source belongs to the host user; git refuses it for the deploy user without this (container only).
in_container "printf '[safe]\n\tdirectory = *\n' >/etc/gitconfig"
run_bootstrap 1
assert_setup
state >"$WORK/state1"
run_bootstrap 2
state >"$WORK/state2"
diff "$WORK/state1" "$WORK/state2" && echo 'ok: second run changed nothing'
merge_secrets
