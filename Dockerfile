# Production Dockerfile for SaveVelt (Web PWA + Mobile API + yt-dlp + PO-Token plugin + FFmpeg)
# Optimized for Contabo VPS / Docker Compose deployment.
FROM node:20-slim

# Install Python 3 + venv, ffmpeg + ffprobe, curl, and yt-dlp + bgutil PO-Token plugin
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 \
    python3-venv \
    python3-pip \
    ffmpeg \
    curl \
    ca-certificates \
  && python3 -m venv /opt/ytdlp-venv \
  && /opt/ytdlp-venv/bin/pip install --no-cache-dir -U yt-dlp bgutil-ytdlp-pot-provider \
  && ln -sf /opt/ytdlp-venv/bin/yt-dlp /usr/local/bin/yt-dlp \
  && apt-get clean \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Skip Electron desktop binary download on Linux cloud servers (saves ~200MB & minutes!)
ENV ELECTRON_SKIP_BINARY_DOWNLOAD=1

COPY package.json ./
RUN npm install --no-audit --no-fund

COPY . .
RUN npm run build:renderer && npm run build:server

ENV NODE_ENV=production
ENV PORT=3000
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=10s --start-period=20s --retries=3 \
  CMD curl -fsS http://localhost:3000/api/health || exit 1

CMD ["node", "dist/server/server.js"]
