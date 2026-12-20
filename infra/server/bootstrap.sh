#!/usr/bin/env bash
# One command setup of an Ubuntu server (Oracle Ampere A1, arm64, or any amd64) for the Refrigeração Castro stack
# (ADR 0012, docs/OPERACAO.md section 2). Idempotent: run it again after filling infra/.env.production, after a
# failure, or to repair the server; each step only changes what is missing.
#
#   1. packages, automatic security updates with a 04:00 reboot, time zone America/Sao_Paulo;
#   2. Docker Engine with the Compose plugin (official repository) and Docker log rotation;
#   3. the "deploy" user (member of the docker group) owning /opt/castro;
#   4. the repository in /opt/castro/loja_de_refrigeracao and infra/.env.production, created from the sample with
#      generated POSTGRES_PASSWORD and JWT_SECRET (an existing file is kept; --env-file installs a filled one);
#   5. Tailscale (only with TS_AUTHKEY, once) with Tailscale SSH; staging also gets Tailscale Serve on HTTPS;
#   6. firewall: nothing open to the internet but SSH (also closed with LOCK_PUBLIC_SSH=1), everything on tailscale0;
#   7. cron: daily backup at 03:30 and the health watch every 5 minutes; logrotate for their logs;
#   8. the stack (deploy.sh with IMAGE_TAG), with cloudflared in production, once the required values are filled.
#
# Usage, as root (the download is checked before running it):
#   curl -fsSLo bootstrap.sh https://raw.githubusercontent.com/renanleonellocastro/loja_de_refrigeracao/main/infra/server/bootstrap.sh
#   less bootstrap.sh && sudo TS_AUTHKEY=tskey-auth-... bash bootstrap.sh --role production
# Options:
#   --role production|staging   production runs cloudflared; staging is published by Tailscale Serve (default: the
#                               role already in infra/.env.production, else production)
#   --ref <tag or branch>       checkout for a new clone (default: newest v* tag, else main); deploy.sh moves it later
#   --env-file <path>           file with the values to set (infra/server/secrets.sample.env, filled): each filled
#                               line replaces the same name in infra/.env.production; the rest is kept
# Environment: CASTRO_REPO_URL (another clone source, used by bootstrap-test.sh), TS_AUTHKEY (Tailscale auth key, used only while the machine is logged out), TS_HOSTNAME (default loja
# or homologacao), LOCK_PUBLIC_SSH=1 (remove the public SSH rule once Tailscale is up).
set -euo pipefail

REPO_URL=${CASTRO_REPO_URL:-https://github.com/renanleonellocastro/loja_de_refrigeracao.git}
CASTRO_HOME=/opt/castro
REPO_DIR=$CASTRO_HOME/loja_de_refrigeracao
ENV_FILE=$REPO_DIR/infra/.env.production
DEPLOY_USER=deploy
ROLE=''
REF=''
SOURCE_ENV=''
export DEBIAN_FRONTEND=noninteractive

say() {
  printf '\n==> %s\n' "$*"
}

die() {
  printf 'error: %s\n' "$*" >&2
  exit 1
}

has_systemd() {
  [ -d /run/systemd/system ]
}

as_deploy() {
  runuser -u "$DEPLOY_USER" -- "$@"
}

parse_args() {
  while [ $# -gt 0 ]; do
    case "$1" in
      --role) ROLE=${2:?--role needs a value}; shift 2 ;;
      --ref) REF=${2:?--ref needs a value}; shift 2 ;;
      --env-file) SOURCE_ENV=$(realpath "${2:?--env-file needs a path}"); shift 2 ;;
      *) die "unknown option $1 (see the header of this script)" ;;
    esac
  done
  case "$ROLE" in '' | production | staging) ;; *) die "--role must be production or staging" ;; esac
}

check_system() {
  if [ "$(id -u)" -ne 0 ]; then die 'run as root (sudo bash bootstrap.sh ...)'; fi
  # shellcheck source=/dev/null
  . /etc/os-release
  if [ "${ID:-}" != ubuntu ]; then die "Ubuntu only (found ${ID:-unknown})"; fi
  say "Ubuntu $VERSION_ID on $(dpkg --print-architecture)"
}

# ---------------------------------------------------------------------------------------------------------------
# 1. Packages, automatic updates and time zone

install_packages() {
  say 'Packages and automatic security updates'
  echo 'iptables-persistent iptables-persistent/autosave_v4 boolean true' | debconf-set-selections
  echo 'iptables-persistent iptables-persistent/autosave_v6 boolean true' | debconf-set-selections
  apt-get update -qq
  apt-get install -y -qq ca-certificates curl git gnupg jq openssl cron logrotate iptables iptables-persistent \
    unattended-upgrades tzdata >/dev/null
  printf '%s\n' 'APT::Periodic::Update-Package-Lists "1";' 'APT::Periodic::Unattended-Upgrade "1";' \
    >/etc/apt/apt.conf.d/20auto-upgrades
  printf '%s\n' 'Unattended-Upgrade::Automatic-Reboot "true";' 'Unattended-Upgrade::Automatic-Reboot-Time "04:00";' \
    >/etc/apt/apt.conf.d/52refrigeracao-castro
}

configure_timezone() {
  if has_systemd; then
    timedatectl set-timezone America/Sao_Paulo
  else
    ln -sf /usr/share/zoneinfo/America/Sao_Paulo /etc/localtime
    echo America/Sao_Paulo >/etc/timezone
  fi
}

# ---------------------------------------------------------------------------------------------------------------
# 2. Docker

add_apt_repository() { # name key_url line
  install -d -m 0755 /etc/apt/keyrings
  if [ ! -s "/etc/apt/keyrings/$1.asc" ]; then curl -fsSL "$2" -o "/etc/apt/keyrings/$1.asc"; fi
  echo "$3" >"/etc/apt/sources.list.d/$1.list"
  apt-get update -qq
}

install_docker() {
  say 'Docker Engine and Compose'
  if ! command -v docker >/dev/null; then
    add_apt_repository docker https://download.docker.com/linux/ubuntu/gpg \
      "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $VERSION_CODENAME stable"
    apt-get install -y -qq docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin >/dev/null
  fi
  configure_docker_logs
  start_docker
  docker compose version >/dev/null 2>&1 || die 'docker compose plugin missing (apt-get install docker-compose-plugin)'
  docker compose version
}

# Containers log to the "local" driver with rotation, so logs never fill the disk.
configure_docker_logs() {
  local wanted='{"log-driver": "local", "log-opts": {"max-size": "20m", "max-file": "5"}}'
  if [ "$(cat /etc/docker/daemon.json 2>/dev/null)" = "$wanted" ]; then return; fi
  install -d /etc/docker
  echo "$wanted" >/etc/docker/daemon.json
  if docker info >/dev/null 2>&1 && has_systemd; then systemctl restart docker; fi
}

# Without systemd (a test container) dockerd is started by hand.
start_docker() {
  if has_systemd; then systemctl enable --now docker containerd >/dev/null 2>&1; return; fi
  if docker info >/dev/null 2>&1; then return; fi
  nohup dockerd >/var/log/dockerd.log 2>&1 &
  for _ in $(seq 1 30); do docker info >/dev/null 2>&1 && return; sleep 1; done
  die 'dockerd did not start (see /var/log/dockerd.log)'
}

# ---------------------------------------------------------------------------------------------------------------
# 3. Deploy user

create_deploy_user() {
  say "User $DEPLOY_USER and $CASTRO_HOME"
  if ! id "$DEPLOY_USER" >/dev/null 2>&1; then useradd --create-home --shell /bin/bash "$DEPLOY_USER"; fi
  usermod -aG docker "$DEPLOY_USER"
  install -d -o "$DEPLOY_USER" -g "$DEPLOY_USER" -m 0750 "$CASTRO_HOME" "$CASTRO_HOME/backups" "$CASTRO_HOME/logs"
}

# ---------------------------------------------------------------------------------------------------------------
# 4. Repository and env file

checkout_repo() {
  say "Repository in $REPO_DIR"
  if [ ! -d "$REPO_DIR/.git" ]; then as_deploy git clone --quiet "$REPO_URL" "$REPO_DIR"; fi
  as_deploy git -C "$REPO_DIR" fetch --quiet --force --tags origin
  if [ -z "$REF" ] && [ -n "${CLONED_NOW:-}" ]; then REF=$(default_ref); fi
  if [ -n "$REF" ]; then as_deploy git -C "$REPO_DIR" -c advice.detachedHead=false checkout --quiet "$REF"; fi
  echo "checked out: $(as_deploy git -C "$REPO_DIR" describe --tags --always)"
}

default_ref() {
  as_deploy git -C "$REPO_DIR" tag --list 'v*' --sort=-v:refname | head -n 1 | grep . || echo main
}

prepare_env_file() {
  say "Settings in $ENV_FILE"
  if [ ! -f "$ENV_FILE" ]; then
    install -m 0600 "$REPO_DIR/infra/env.production.sample" "$ENV_FILE"
    echo 'created from infra/env.production.sample'
  fi
  if [ -n "$SOURCE_ENV" ]; then merge_env_file; fi
  # Without --role the server keeps the role it already has.
  ROLE=${ROLE:-$(env_value CASTRO_ROLE)}
  ROLE=${ROLE:-production}
  echo "role: $ROLE"
  fill_generated_values
  secure_env_file
}

# Copies every filled NAME=value of --env-file (infra/server/secrets.sample.env) into the settings. The
# RCLONE_CONFIG_* lines go to their own file, the one backup.sh hands to rclone.
merge_env_file() {
  local line name rclone_env=$CASTRO_HOME/rclone.env
  (umask 077 && touch "$rclone_env")
  while IFS= read -r line || [ -n "$line" ]; do
    if [[ ! "$line" =~ ^[A-Z][A-Z0-9_]*=. ]]; then continue; fi
    name=${line%%=*}
    if [[ "$line" =~ \<[a-z\ ]+\> ]]; then echo "skipped $name: still a <placeholder>"; continue; fi
    case "$name" in
      RCLONE_CONFIG_*) set_value_in "$rclone_env" "$name" "${line#*=}"; set_env_value BACKUP_RCLONE_ENV_FILE "$rclone_env" ;;
      *) set_env_value "$name" "${line#*=}" ;;
    esac
    echo "set $name"
  done <"$SOURCE_ENV"
  chown "$DEPLOY_USER:$DEPLOY_USER" "$rclone_env"
}

# sed -i (set_env_value) run as root leaves the file owned by root; only the deploy user may read it.
secure_env_file() {
  chown "$DEPLOY_USER:$DEPLOY_USER" "$ENV_FILE"
  chmod 0600 "$ENV_FILE"
}

# Hex keeps the password safe inside DATABASE_URL. Values already filled are never replaced.
fill_generated_values() {
  fill_if_empty POSTGRES_PASSWORD "$(openssl rand -hex 24)"
  fill_if_empty JWT_SECRET "$(openssl rand -base64 48 | tr -d '\n')"
  fill_if_empty CASTRO_HTTP_PORT 8080
  fill_if_empty BACKUP_DIR "$CASTRO_HOME/backups"
  fill_if_empty IMAGE_TAG "$(checked_out_tag)"
  set_env_value CASTRO_ROLE "$ROLE"
}

# The v* tag of the checkout, if HEAD is exactly one; its images are on GHCR.
checked_out_tag() {
  as_deploy git -C "$REPO_DIR" describe --tags --exact-match --match 'v*' 2>/dev/null || true
}

fill_if_empty() {
  if [ -z "$(env_value "$1")" ]; then set_env_value "$1" "$2"; fi
}

# ---------------------------------------------------------------------------------------------------------------
# 5. Tailscale

tailscale_up() {
  command -v tailscale >/dev/null && tailscale status >/dev/null 2>&1
}

install_tailscale() {
  say 'Tailscale'
  if tailscale_up; then echo 'already connected'; configure_tailscale_serve; return; fi
  if [ -z "${TS_AUTHKEY:-}" ]; then echo 'TS_AUTHKEY not set: skipped (run again with it to join the tailnet)'; return; fi
  if ! command -v tailscale >/dev/null; then
    add_apt_repository tailscale "https://pkgs.tailscale.com/stable/ubuntu/$VERSION_CODENAME.noarmor.gpg" \
      "deb [signed-by=/etc/apt/keyrings/tailscale.asc] https://pkgs.tailscale.com/stable/ubuntu $VERSION_CODENAME main"
    apt-get install -y -qq tailscale >/dev/null
  fi
  if has_systemd; then systemctl enable --now tailscaled >/dev/null 2>&1; fi
  tailscale up --auth-key="$TS_AUTHKEY" --hostname="${TS_HOSTNAME:-$(default_hostname)}" --ssh
  configure_tailscale_serve
}

default_hostname() {
  if [ "$ROLE" = production ]; then echo loja; else echo homologacao; fi
}

# Staging has no public address: Tailscale Serve gives it https://<machine>.<tailnet>.ts.net, which becomes DOMAIN.
configure_tailscale_serve() {
  if [ "$ROLE" != staging ]; then return; fi
  local name
  name=$(tailscale status --json | jq -r '.Self.DNSName' | sed 's/\.$//')
  tailscale serve --bg --https=443 "http://127.0.0.1:$(env_value CASTRO_HTTP_PORT)" >/dev/null
  if [ "$(env_value DOMAIN)" = refrigeracaocastro.com.br ]; then set_env_value DOMAIN "$name"; fi
  echo "staging published at https://$name"
}

# ---------------------------------------------------------------------------------------------------------------
# 6. Firewall

ensure_input_rule() {
  iptables -C INPUT "$@" 2>/dev/null || iptables -I INPUT 1 "$@"
}

# Oracle's Ubuntu image already rejects everything but SSH; other images get the same rules here. Docker publishes
# the stack only on 127.0.0.1, so no rule is needed for it.
configure_firewall() {
  say 'Firewall'
  ensure_input_rule -p tcp -m state --state NEW -m tcp --dport 22 -j ACCEPT
  ensure_input_rule -i tailscale0 -j ACCEPT
  ensure_input_rule -i lo -j ACCEPT
  ensure_input_rule -m state --state RELATED,ESTABLISHED -j ACCEPT
  if ! grep -q -- '-j REJECT' <<<"$(iptables -S INPUT)"; then
    iptables -A INPUT -j REJECT --reject-with icmp-host-prohibited
  fi
  lock_public_ssh
  netfilter-persistent save >/dev/null 2>&1 || die 'could not save the iptables rules'
  iptables -S INPUT
}

lock_public_ssh() {
  if [ "${LOCK_PUBLIC_SSH:-}" != 1 ]; then return; fi
  if ! tailscale_up; then echo 'LOCK_PUBLIC_SSH ignored: Tailscale is not connected'; return; fi
  while iptables -D INPUT -p tcp -m state --state NEW -m tcp --dport 22 -j ACCEPT 2>/dev/null; do :; done
  echo 'public SSH closed: use Tailscale SSH'
}

# ---------------------------------------------------------------------------------------------------------------
# 7. Cron and log rotation

install_cron() {
  say 'Cron (backup 03:30, health watch every 5 minutes) and logrotate'
  local server=$REPO_DIR/infra/server logs=$CASTRO_HOME/logs
  cat >/etc/cron.d/refrigeracao-castro <<CRON
# Installed by infra/server/bootstrap.sh (docs/OPERACAO.md sections 5 and 9). Server time: America/Sao_Paulo.
SHELL=/bin/bash
PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
30 3 * * * $DEPLOY_USER $server/backup-cron.sh >>$logs/backup.log 2>&1
*/5 * * * * $DEPLOY_USER $server/watch.sh >>$logs/watch.log 2>&1
CRON
  chmod 0644 /etc/cron.d/refrigeracao-castro
  install_logrotate "$logs"
  if has_systemd; then systemctl enable --now cron >/dev/null 2>&1; fi
}

install_logrotate() {
  cat >/etc/logrotate.d/refrigeracao-castro <<ROTATE
$1/*.log {
	weekly
	rotate 12
	compress
	delaycompress
	missingok
	notifempty
	copytruncate
	su $DEPLOY_USER $DEPLOY_USER
}
ROTATE
}

# ---------------------------------------------------------------------------------------------------------------
# 8. Stack

missing_values() {
  local name names=(DOMAIN POSTGRES_PASSWORD JWT_SECRET SMTP_URL IMAGE_TAG)
  if [ "$ROLE" = production ]; then names+=(CLOUDFLARE_TUNNEL_TOKEN); fi
  for name in "${names[@]}"; do
    if [ -z "$(env_value "$name")" ]; then printf '%s ' "$name"; fi
  done
}

start_stack() {
  say 'Stack'
  local missing
  missing=$(missing_values)
  if [ -n "$missing" ]; then
    echo "not started yet: fill ${missing% } in $ENV_FILE (docs/OPERACAO.md section 3) and run this script again"
    return
  fi
  as_deploy env CASTRO_DEPLOY_LOG="$CASTRO_HOME/logs/deploys.log" "$REPO_DIR/infra/server/deploy.sh" \
    "$(env_value IMAGE_TAG)"
}

main() {
  parse_args "$@"
  check_system
  install_packages
  configure_timezone
  install_docker
  create_deploy_user
  if [ ! -d "$REPO_DIR/.git" ]; then CLONED_NOW=1; fi
  checkout_repo
  export CASTRO_REPO_DIR=$REPO_DIR CASTRO_ENV_FILE=$ENV_FILE
  # shellcheck source=infra/server/lib.sh
  source "$REPO_DIR/infra/server/lib.sh"
  prepare_env_file
  install_tailscale
  secure_env_file
  configure_firewall
  install_cron
  start_stack
  say "Done. Next steps: docs/OPERACAO.md section 2"
}

main "$@"
