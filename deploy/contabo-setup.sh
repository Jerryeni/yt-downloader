#!/usr/bin/env bash
# =====================================================================
# SaveVelt 1-Command Contabo Ubuntu 24.04 VPS Bootstrap Script
# Installs Docker, Docker Compose, UFW Firewall (22/80/443), and Swap
# =====================================================================
set -euo pipefail

echo "⚡ Preparing Contabo VPS for SaveVelt..."

apt-get update -y
apt-get install -y ca-certificates curl gnupg git ufw

if [ ! -f /swapfile ]; then
  fallocate -l 4G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
  echo "✅ 4GB swap enabled"
fi

if ! command -v docker >/dev/null 2>&1; then
  curl -fsSL https://get.docker.com | sh
  systemctl enable docker
  systemctl start docker
  echo "✅ Docker installed"
fi

ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw allow 443/udp
ufw --force enable
echo "✅ Firewall active (ports 22, 80, 443 open)"

echo ""
echo "🎉 Contabo VPS is ready for SaveVelt!"
echo "Next steps:"
echo "  1. Go to app dir:     cd /opt/savevelt"
echo "  2. Configure .env:    cp .env.example .env && nano .env"
echo "  3. Launch live:       docker compose up -d --build"
