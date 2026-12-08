# Deploy & Launch Clipvo Today on Contabo VPS (5-Minute Guide)

Everything is already configured in this repo (`Dockerfile`, `docker-compose.yml`, `Caddyfile`, `.env.example`, and `deploy/contabo-setup.sh`).

---

## Step 1: Buy Your Contabo VPS + Domain
1. **Domain:** Buy **`clipvo.app`** (or your chosen domain) on **Cloudflare Registrar** or **Namecheap**.
2. **Contabo Server:** Choose **Cloud VPS 10** (or higher — 4+ vCPU, 6–8 GB RAM, 32 TB outbound traffic, **Ubuntu 24.04 LTS**).
   - Pick **European Union** or **United States** datacenter closest to your main users.
   - Note your server’s **IPv4 address** and **root password** from the Contabo email.

---

## Step 2: Point Your Domain DNS to Contabo
In Cloudflare / Namecheap DNS settings for `clipvo.app`, add two `A` records:

| Type | Name | Value | Proxy (Cloudflare) |
| :--- | :--- | :--- | :--- |
| `A` | `@` | `<YOUR_CONTABO_IP>` | **DNS Only (Grey Cloud)** first so Caddy issues SSL cleanly |
| `A` | `www` | `<YOUR_CONTABO_IP>` | **DNS Only (Grey Cloud)** |

*(Tip: Leaving Cloudflare on "DNS Only" is also better for huge 4K video downloads & live streaming because Cloudflare's free proxy limits upload/stream timeouts.)*

---

## Step 3: SSH Into Contabo & Launch Clipvo (3 Commands)
From your Mac Terminal:

```bash
ssh root@<YOUR_CONTABO_IP>
```

Once logged into your Contabo server, run:

```bash
# 1. Clone your repo (push your latest local changes to GitHub first!)
git clone https://github.com/<YOUR_USER>/<YOUR_REPO>.git /opt/clipvo
cd /opt/clipvo

# 2. Run the 1-command VPS bootstrap (Docker + Firewall + 4GB Swap)
bash deploy/contabo-setup.sh

# 3. Configure your live domain & launch with automatic HTTPS!
cp .env.example .env
nano .env   # Verify DOMAIN=clipvo.app (save with Ctrl+O, Enter, Ctrl+X)
mkdir -p config
docker compose up -d --build
```

Verify it is LIVE with HTTPS:
```bash
curl https://clipvo.app/api/health
```
You should see `{"ok":true,"version":"2.0.0",...,"ytdlp":{"available":true},"ffmpeg":{"available":true}}`!

---

## Step 4: Keep `yt-dlp` Always Fresh (1-Line Cron Job)
YouTube and TikTok update frequently. Run this once on your Contabo server so `yt-dlp` updates automatically every night at 4 AM:

```bash
(crontab -l 2>/dev/null; echo "0 4 * * * docker exec clipvo-app yt-dlp -U >/dev/null 2>&1") | crontab -
```

---

## Step 5: Future Code Updates (1 Command)
Whenever you push new improvements to GitHub, deploy them on Contabo in 10 seconds:

```bash
cd /opt/clipvo && git pull && docker compose up -d --build
```

---

## Step 6: Build Your Android APK Pointing to `https://clipvo.app`
Once `https://clipvo.app` is live, bake your live server URL into your native Android APK on your Mac:

```bash
VITE_API_BASE_URL=https://clipvo.app npm run build:renderer
npx cap add android
npx cap sync android
npx cap open android
```
Export the signed `.apk` in Android Studio, upload it to your server or Cloudflare R2, and set `VITE_ANDROID_APK_URL` to your APK link!

---

## Important Launch-Day Tip (YouTube / TikTok Anti-Bot)
If YouTube ever asks *"Sign in to confirm you're not a bot"* from your Contabo datacenter IP:
1. Add a rotating residential proxy URL to `.env`:
   `YTDLP_PROXY=http://user:pass@proxy-host:port`
2. Or export a `cookies.txt` file into `/opt/clipvo/config/cookies.txt` and uncomment `YTDLP_COOKIES=/app/config/cookies.txt` in `.env`.
3. Restart cleanly: `docker compose up -d`
