export type PlatformId =
  | 'youtube'
  | 'tiktok'
  | 'instagram'
  | 'facebook'
  | 'twitter'
  | 'twitch'
  | 'soundcloud'
  | 'vimeo'
  | 'reddit'
  | 'pinterest'
  | 'dailymotion'
  | 'kick'
  | 'other';

export interface PlatformInfo {
  id: PlatformId;
  name: string;
  shortName: string;
  color: string;
  bgSubtle: string;
  supportsWatermarkFree?: boolean;
  supportsLive?: boolean;
  supportsSearch?: boolean;
}

export const PLATFORMS: Record<PlatformId, PlatformInfo> = {
  youtube: {
    id: 'youtube',
    name: 'YouTube',
    shortName: 'YT',
    color: '#FF0033',
    bgSubtle: 'rgba(255, 0, 51, 0.14)',
    supportsLive: true,
    supportsSearch: true,
  },
  tiktok: {
    id: 'tiktok',
    name: 'TikTok',
    shortName: 'TT',
    color: '#00F2EA',
    bgSubtle: 'rgba(0, 242, 234, 0.14)',
    supportsWatermarkFree: true,
    supportsLive: true,
  },
  instagram: {
    id: 'instagram',
    name: 'Instagram',
    shortName: 'IG',
    color: '#E1306C',
    bgSubtle: 'rgba(225, 48, 108, 0.14)',
    supportsWatermarkFree: true,
  },
  facebook: {
    id: 'facebook',
    name: 'Facebook',
    shortName: 'FB',
    color: '#1877F2',
    bgSubtle: 'rgba(24, 119, 242, 0.14)',
    supportsLive: true,
  },
  twitter: {
    id: 'twitter',
    name: 'X (Twitter)',
    shortName: 'X',
    color: '#A1A1AA',
    bgSubtle: 'rgba(161, 161, 170, 0.16)',
  },
  twitch: {
    id: 'twitch',
    name: 'Twitch',
    shortName: 'TW',
    color: '#9146FF',
    bgSubtle: 'rgba(145, 70, 255, 0.16)',
    supportsLive: true,
  },
  soundcloud: {
    id: 'soundcloud',
    name: 'SoundCloud',
    shortName: 'SC',
    color: '#FF5500',
    bgSubtle: 'rgba(255, 85, 0, 0.14)',
  },
  vimeo: {
    id: 'vimeo',
    name: 'Vimeo',
    shortName: 'VM',
    color: '#1AB7EA',
    bgSubtle: 'rgba(26, 183, 234, 0.14)',
  },
  reddit: {
    id: 'reddit',
    name: 'Reddit',
    shortName: 'RD',
    color: '#FF4500',
    bgSubtle: 'rgba(255, 69, 0, 0.14)',
  },
  pinterest: {
    id: 'pinterest',
    name: 'Pinterest',
    shortName: 'PN',
    color: '#E60023',
    bgSubtle: 'rgba(230, 0, 35, 0.14)',
  },
  dailymotion: {
    id: 'dailymotion',
    name: 'Dailymotion',
    shortName: 'DM',
    color: '#0066DC',
    bgSubtle: 'rgba(0, 102, 220, 0.14)',
  },
  kick: {
    id: 'kick',
    name: 'Kick',
    shortName: 'KK',
    color: '#53FC18',
    bgSubtle: 'rgba(83, 252, 24, 0.14)',
    supportsLive: true,
  },
  other: {
    id: 'other',
    name: 'Web Video',
    shortName: 'WEB',
    color: '#1DB954',
    bgSubtle: 'rgba(29, 185, 84, 0.14)',
  },
};

export const FEATURED_PLATFORMS: PlatformInfo[] = [
  PLATFORMS.youtube,
  PLATFORMS.tiktok,
  PLATFORMS.instagram,
  PLATFORMS.facebook,
  PLATFORMS.twitter,
  PLATFORMS.twitch,
  PLATFORMS.soundcloud,
  PLATFORMS.vimeo,
  PLATFORMS.reddit,
];

export function detectPlatform(rawUrl: string): PlatformInfo {
  const lower = (rawUrl || '').toLowerCase();
  if (lower.includes('youtube.com') || lower.includes('youtu.be') || lower.includes('music.youtube.com')) {
    return PLATFORMS.youtube;
  }
  if (lower.includes('tiktok.com') || lower.includes('vm.tiktok.com') || lower.includes('vt.tiktok.com')) {
    return PLATFORMS.tiktok;
  }
  if (lower.includes('instagram.com') || lower.includes('instagr.am')) {
    return PLATFORMS.instagram;
  }
  if (lower.includes('facebook.com') || lower.includes('fb.watch') || lower.includes('fb.com') || lower.includes('m.facebook.com')) {
    return PLATFORMS.facebook;
  }
  if (lower.includes('twitter.com') || lower.includes('x.com') || lower.includes('t.co')) {
    return PLATFORMS.twitter;
  }
  if (lower.includes('twitch.tv') || lower.includes('clips.twitch.tv')) {
    return PLATFORMS.twitch;
  }
  if (lower.includes('soundcloud.com') || lower.includes('on.soundcloud.com')) {
    return PLATFORMS.soundcloud;
  }
  if (lower.includes('vimeo.com')) {
    return PLATFORMS.vimeo;
  }
  if (lower.includes('reddit.com') || lower.includes('redd.it')) {
    return PLATFORMS.reddit;
  }
  if (lower.includes('pinterest.com') || lower.includes('pin.it')) {
    return PLATFORMS.pinterest;
  }
  if (lower.includes('dailymotion.com') || lower.includes('dai.ly')) {
    return PLATFORMS.dailymotion;
  }
  if (lower.includes('kick.com')) {
    return PLATFORMS.kick;
  }
  return PLATFORMS.other;
}

export function isSupportedVideoUrl(text: string): boolean {
  const trimmed = (text || '').trim();
  if (!/^https?:\/\/[^\s]+$/i.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    const knownHosts = [
      'youtube.com',
      'youtu.be',
      'tiktok.com',
      'instagram.com',
      'instagr.am',
      'facebook.com',
      'fb.watch',
      'twitter.com',
      'x.com',
      'twitch.tv',
      'soundcloud.com',
      'vimeo.com',
      'reddit.com',
      'redd.it',
      'pinterest.com',
      'pin.it',
      'dailymotion.com',
      'dai.ly',
      'kick.com',
      'bilibili.com',
      'rumble.com',
      'loom.com',
    ];
    return knownHosts.some((h) => host === h || host.endsWith(`.${h}`));
  } catch {
    return false;
  }
}

export function looksLikeUrl(text: string): boolean {
  return /^https?:\/\/[^\s]+\.[^\s]+/i.test((text || '').trim());
}
