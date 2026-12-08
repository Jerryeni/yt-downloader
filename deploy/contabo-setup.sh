#!/usr/bin/env bash
# =====================================================================
# Clipvo 1-Command Contabo Ubuntu 24.04 VPS Bootstrap Script
# Installs Docker, Docker Compose, UFW Firewall (22/80/443), and Swap
# =====================================================================
set -euo pipefail

echo "⚡ Preparing Contabo VPS for Clipvo..."

# 1. Update packages & install prerequisites
apt-get update -y
apt-get install -y ca-certificates curl gnupg git ufw

# 2. Add 4GB swap (prevents OOM during simultaneous 4K FFmpeg merges)
if [ ! -f /swapfile ]; then
  fallocate -l 4G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
  echo "✅ 4GB swap enabled"
fi

# 3. Install Docker Engine & Docker Compose plugin
if ! command -v docker >/dev/null 2>&1; then
  curl -fsSL https://get.docker.com | sh
  systemctl enable docker
  systemctl start docker
  echo "✅ Docker installed"
fi

# 4. Configure firewall (SSH, HTTP, HTTPS only)
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw allow 443/udp
ufw --force enable
echo "✅ Firewall active (ports 22, 80, 443 open)"

echo ""
echo "🎉 Contabo VPS is ready for Clipvo!"
echo "Next steps:"
echo "  1. Clone your repo:   git clone <YOUR_PRIVATE_REPO_URL> /opt/clipvo && cd /opt/clipvo"
echo "  2. Configure .env:    cp .env.example .env && nano .env"
echo "  3. Launch live:       docker compose up -d --build"
