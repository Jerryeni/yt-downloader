import fs from 'fs';

/**
 * Shared YouTube yt-dlp argument builder with automatic PO-Token sidecar support
 * (bgutil-ytdlp-pot-provider), optional cookies/proxy, and datacenter-resilient
 * client fallback strategies so Contabo/cloud servers avoid YouTube bot-walls.
 */

export type YtClientProfile = 'default' | 'mobile_vr' | 'tv_ios';

export function isYouTubeBotOrAuthError(message: string): boolean {
  return /Sign in to confirm you.?re not a bot|confirm you.?re not a bot|HTTP Error 403|Failed to extract any player response|This content isn.?t available|login required|cookies/i.test(
    message || ''
  );
}

export function getCommonNetworkArgs(): string[] {
  const args: string[] = [];
  if (process.env.YTDLP_PROXY) {
    args.push('--proxy', process.env.YTDLP_PROXY);
  }
  const cookiesPath = process.env.YTDLP_COOKIES || '/app/config/cookies.txt';
  if (cookiesPath && fs.existsSync(cookiesPath)) {
    args.push('--cookies', cookiesPath);
  }
  return args;
}

export function getYouTubeArgs(profile: YtClientProfile = 'default'): string[] {
  const args: string[] = ['--js-runtimes', `node:${process.execPath}`];
  const extractorParts: string[] = [];

  const potUrl = (process.env.YTDLP_POT_PROVIDER_URL || '').trim();
  if (potUrl) {
    extractorParts.push(`youtubepot-bgutilhttp:base_url=${potUrl}`);
  }

  if (profile === 'mobile_vr') {
    // android_vr and tv clients frequently bypass datacenter web BotGuard challenges without cookies
    extractorParts.push('youtube:player_client=android_vr,tv,mweb');
  } else if (profile === 'tv_ios') {
    extractorParts.push('youtube:player_client=tv_embedded,ios,android');
  }

  if (extractorParts.length > 0) {
    args.push('--extractor-args', extractorParts.join(';'));
  }

  return args;
}
