# Production Dockerfile for Clipvo (Web PWA + Mobile API + yt-dlp + FFmpeg)
# Optimized for Contabo VPS / Docker Compose deployment.
FROM node:20-slim

# Install Python 3 (3.11+), ffmpeg + ffprobe, curl, and latest official yt-dlp binary
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 \
    ffmpeg \
    curl \
    ca-certificates \
  && curl -fL https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp -o /usr/local/bin/yt-dlp \
  && chmod a+rx /usr/local/bin/yt-dlp \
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
