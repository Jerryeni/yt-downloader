# SaveVelt Mobile (Capacitor APK / iOS) & Cloud Deployment Guide

SaveVelt runs from **one single codebase** across:
1. **Hosted Mobile Web App / PWA** (iOS Safari + Android Chrome "Add to Home Screen")
2. **Native Android APK** (Capacitor + Android Studio)
3. **Native iOS App** (Capacitor + Xcode)
4. **Desktop App** (Electron macOS & Windows)

---

## 1. Run Locally (Web + Mobile Preview)

Make sure **Node.js 20+**, **Python 3**, **yt-dlp**, and **ffmpeg** are installed:

```bash
npm install
npm run web
```

Open `http://localhost:3000` on your computer or `http://<YOUR_LAN_IP>:3000` on your phone!

For hot-reload frontend development against the local backend:
```bash
# Vite dev server automatically proxies /api to http://localhost:3000
npm run dev:web
```

---

## 2. Host the Cloud Backend + PWA (Docker — 1 Command)

The included [`Dockerfile`](./Dockerfile) pre-installs **Node 20 + Python 3 + yt-dlp + FFmpeg** and builds both the mobile frontend and API server.

Deploy directly on **Railway**, **Render**, **Fly.io**, **Coolify**, or any VPS:
```bash
docker build -t savevelt .
docker run -p 3000:3000 -e MAX_CONCURRENT_JOBS=4 -e JOB_TTL_MINUTES=45 savevelt
```

### Recommended Environment Variables for Production
- `PORT=3000`
- `MAX_CONCURRENT_JOBS=4` — server-side parallel download slots
- `JOB_TTL_MINUTES=45` — auto-cleans temp downloads after 45 minutes
- `MAX_FILESIZE=1500M` — prevents single-file abuse
- `YTDLP_PROXY=http://user:pass@proxy-host:port` — optional residential proxy for high-volume YouTube/TikTok traffic
- `YTDLP_COOKIES=/app/cookies.txt` — optional Netscape cookie file for age-restricted/logged-in platforms
- `CORS_ORIGINS=https://yourapp.com,capacitor://localhost,https://localhost`

---

## 3. Build Native Android APK (Capacitor)

```bash
npm install
npm run build:renderer
npx cap add android
npx cap sync android
npx cap open android
```

In Android Studio:
1. Wait for Gradle sync to finish.
2. Go to **Build → Build Bundle(s) / APK(s) → Build APK(s)** (or **Generate Signed APK** for release distribution on your website).
3. To bake your hosted backend URL into the APK, build with:
   ```bash
   VITE_API_BASE_URL=https://api.yourdomain.com npm run cap:sync
   ```
   Users can also update the Cloud Engine Server URL anytime in **Settings**.

---

## 4. Build Native iOS App (Capacitor — Requires macOS + Xcode)

```bash
npm install
npm run build:renderer
npx cap add ios
npx cap sync ios
npx cap open ios
```

Select your team/signing certificate in Xcode and run on your iPhone or export an `.ipa`.
