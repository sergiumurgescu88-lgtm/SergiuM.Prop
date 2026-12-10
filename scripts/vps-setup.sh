#!/usr/bin/env bash
set -euo pipefail

# =============================================================================
# AurumDesk XAUUSD — Initial Ubuntu/Debian VPS Provisioning & Hardening
# Installs Docker, Docker Compose plugin, Nginx/Certbot, UFW, Fail2ban, and cron
# Usage (as root / sudo):
#   DOMAIN=trade.example.com EMAIL=ops@example.com ./scripts/vps-setup.sh
# =============================================================================

APP_DIR="${APP_DIR:-/opt/aurumdesk}"
DOMAIN="${DOMAIN:-}"
EMAIL="${EMAIL:-}"
SSH_PORT="${SSH_PORT:-22}"

if [[ "$(id -u)" -ne 0 ]]; then
  echo "Error: Run this script with sudo or as root."
  exit 1
fi

echo "==> Updating system packages..."
export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get upgrade -y
apt-get install -y ca-certificates curl gnupg lsb-release ufw fail2ban git postgresql-client redis-tools certbot

if ! command -v docker >/dev/null 2>&1; then
  echo "==> Installing Docker Engine & Docker Compose plugin..."
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
  chmod a+r /etc/apt/keyrings/docker.asc
  echo \
    "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu \
    $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | tee /etc/apt/sources.list.d/docker.list >/dev/null
  apt-get update -y
  apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
  systemctl enable docker
  systemctl start docker
fi

echo "==> Hardening SSH & configuring UFW firewall (ports ${SSH_PORT}, 80, 443)..."
if [[ -f /etc/ssh/sshd_config ]]; then
  sed -i 's/^#\?PasswordAuthentication.*/PasswordAuthentication no/' /etc/ssh/sshd_config
  sed -i 's/^#\?PermitRootLogin.*/PermitRootLogin prohibit-password/' /etc/ssh/sshd_config
  systemctl reload ssh || systemctl reload sshd || true
fi

ufw default deny incoming
ufw default allow outgoing
ufw allow "${SSH_PORT}/tcp"
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable

echo "==> Configuring Fail2ban..."
cat >/etc/fail2ban/jail.d/aurumdesk.local <<EOF
[sshd]
enabled = true
port = ${SSH_PORT}
maxretry = 5
bantime = 3600
findtime = 600
EOF
systemctl enable fail2ban
systemctl restart fail2ban

echo "==> Preparing application directory (${APP_DIR})..."
mkdir -p "${APP_DIR}/backups" "${APP_DIR}/logs" "${APP_DIR}/nginx/certbot/conf" "${APP_DIR}/nginx/certbot/www"

if [[ -n "$DOMAIN" && -n "$EMAIL" ]]; then
  echo "==> Provisioning Let's Encrypt TLS certificate for ${DOMAIN}..."
  certbot certonly --standalone --non-interactive --agree-tos \
    --email "$EMAIL" -d "$DOMAIN" \
    --config-dir "${APP_DIR}/nginx/certbot/conf" \
    --work-dir /var/lib/letsencrypt \
    --logs-dir /var/log/letsencrypt || echo "Warning: Ensure DNS A record points to this VPS and port 80 is free, then re-run certbot."

  if [[ -f "${APP_DIR}/nginx/nginx-ssl.conf.template" ]]; then
    sed "s/__DOMAIN__/${DOMAIN}/g" "${APP_DIR}/nginx/nginx-ssl.conf.template" > "${APP_DIR}/nginx/nginx.conf"
  fi
fi

echo "==> Installing daily backup (02:00 UTC) and 5-minute health monitor cron jobs..."
cat >/etc/cron.d/aurumdesk-ops <<EOF
SHELL=/bin/bash
PATH=/usr/local/sbin:/usr/local/bin:/sbin:/bin:/usr/sbin:/usr/bin
0 2 * * * root cd ${APP_DIR} && set -a && [[ -f .env ]] && source .env; set +a; ./scripts/backup-db.sh >> ${APP_DIR}/logs/backup.log 2>&1
*/5 * * * * root cd ${APP_DIR} && set -a && [[ -f .env ]] && source .env; set +a; ./scripts/monitoring.sh >> ${APP_DIR}/logs/monitoring.log 2>&1
EOF
chmod 644 /etc/cron.d/aurumdesk-ops

echo "==> VPS setup completed successfully."
echo "Next: place .env in ${APP_DIR}/.env and run ./scripts/deploy.sh --target vps --env production"
