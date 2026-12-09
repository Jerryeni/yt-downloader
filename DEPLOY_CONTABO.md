# Deploy & Launch SaveVelt on Contabo VPS (`77.216.217.244`)

Everything is preconfigured (`Dockerfile`, `docker-compose.yml`, `Caddyfile`, `.env.example`, and `deploy/contabo-setup.sh`).

---

## Step 1: Upload SaveVelt to Contabo (From Your Mac Terminal)
```bash
cd "/Users/macboookpro/Documents/Jerrys folders/yt-downloader"
rsync -avz --exclude node_modules --exclude dist --exclude release --exclude Downloads --exclude .git ./ root@77.216.217.244:/opt/savevelt/
```

---

## Step 2: SSH Into Contabo & Bootstrap Docker + Firewall + Swap
```bash
ssh root@77.216.217.244
cd /opt/savevelt
bash deploy/contabo-setup.sh
```

---

## Step 3: Launch Live!

### A) Test Immediately on Your IP (`http://77.216.217.244`)
```bash
cd /opt/savevelt
cp .env.example .env
sed -i 's/^DOMAIN=.*/DOMAIN=:80/' .env
mkdir -p config
docker compose up -d --build
```
Verify:
```bash
curl http://localhost/api/health
```
Open **`http://77.216.217.244`** in your browser!

### B) Link `savevelt.com` (or `savevelt.app`) With Automatic Free HTTPS
1. In your registrar DNS settings (Cloudflare / Namecheap), add two `A` records:
   - `A` | `@` | `77.216.217.244` *(Cloudflare: **DNS Only / Grey Cloud**)*
   - `A` | `www` | `77.216.217.244` *(Cloudflare: **DNS Only / Grey Cloud**)*
2. On Contabo, update `.env`:
   ```bash
   nano /opt/savevelt/.env
   ```
   Set `DOMAIN=savevelt.com` (or `savevelt.app`) and matching `CORS_ORIGINS`, then run:
   ```bash
   cd /opt/savevelt && docker compose up -d
   ```
   Caddy issues your free Let’s Encrypt SSL certificate automatically in ~15 seconds!

---

## Step 4: Nightly `yt-dlp` Auto-Update Cron
```bash
(crontab -l 2>/dev/null; echo "0 4 * * * docker exec savevelt-app yt-dlp -U >/dev/null 2>&1") | crontab -
```

---

## Step 5: Build Android APK Pointing to `https://savevelt.com`
```bash
VITE_API_BASE_URL=https://savevelt.com npm run build:renderer
npx cap add android
npx cap sync android
npx cap open android
```
