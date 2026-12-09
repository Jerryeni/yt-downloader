/**
 * Unified Native Bridge for Capacitor (iOS / Android), Electron Desktop, and Web PWA.
 *
 * Uses Capacitor's global runtime (`window.Capacitor`) when running inside a native
 * Android APK or iOS shell so browser & Electron builds stay zero-bloat while native
 * builds automatically gain haptics, filesystem storage, native share sheet, and
 * configurable cloud server URLs.
 */

export type RuntimePlatform = 'electron' | 'capacitor-ios' | 'capacitor-android' | 'web';

interface CapacitorGlobal {
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
  Plugins?: {
    Haptics?: {
      impact?: (opts: { style: 'LIGHT' | 'MEDIUM' | 'HEAVY' }) => Promise<void>;
      notification?: (opts: { type: 'SUCCESS' | 'WARNING' | 'ERROR' }) => Promise<void>;
    };
    Clipboard?: {
      read?: () => Promise<{ value?: string }>;
      write?: (opts: { string: string }) => Promise<void>;
    };
    Filesystem?: {
      writeFile?: (opts: {
        path: string;
        data: string;
        directory?: string;
        recursive?: boolean;
      }) => Promise<{ uri: string }>;
      getUri?: (opts: { path: string; directory?: string }) => Promise<{ uri: string }>;
    };
    Share?: {
      share?: (opts: { title?: string; text?: string; url?: string; dialogTitle?: string }) => Promise<void>;
    };
  };
}

function getCap(): CapacitorGlobal | undefined {
  if (typeof window === 'undefined') return undefined;
  return (window as any).Capacitor as CapacitorGlobal | undefined;
}

export function getRuntimePlatform(): RuntimePlatform {
  if (typeof window !== 'undefined' && !!(window as any).electronAPI) {
    return 'electron';
  }
  const cap = getCap();
  if (cap?.isNativePlatform?.()) {
    const plat = cap.getPlatform?.();
    if (plat === 'ios') return 'capacitor-ios';
    if (plat === 'android') return 'capacitor-android';
  }
  return 'web';
}

export function isNativeMobile(): boolean {
  const p = getRuntimePlatform();
  return p === 'capacitor-ios' || p === 'capacitor-android';
}

const SERVER_URL_STORAGE_KEY = 'savevelt_server_url';

export function getServerBaseUrl(): string {
  if (typeof window === 'undefined') return '';
  const saved = localStorage.getItem(SERVER_URL_STORAGE_KEY)?.trim();
  if (saved) return saved.replace(/\/+$/, '');
  const envUrl = (import.meta as any).env?.VITE_API_BASE_URL;
  if (envUrl) return String(envUrl).replace(/\/+$/, '');
  // On web / PWA served by Express, relative URLs work out of the box.
  if (!isNativeMobile()) return '';
  // Default LAN dev server fallback for Capacitor builds until configured in Settings.
  return 'http://localhost:3000';
}

export function setServerBaseUrl(url: string): void {
  if (typeof window === 'undefined') return;
  const cleaned = url.trim().replace(/\/+$/, '');
  if (!cleaned) {
    localStorage.removeItem(SERVER_URL_STORAGE_KEY);
  } else {
    localStorage.setItem(SERVER_URL_STORAGE_KEY, cleaned);
  }
}

export function resolveApiUrl(pathOrUrl: string): string {
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  const base = getServerBaseUrl();
  if (!base) return pathOrUrl;
  return `${base}${pathOrUrl.startsWith('/') ? '' : '/'}${pathOrUrl}`;
}

export function triggerHaptic(kind: 'light' | 'medium' | 'success' | 'error' = 'light'): void {
  const cap = getCap();
  try {
    if (cap?.Plugins?.Haptics) {
      if (kind === 'success') {
        cap.Plugins.Haptics.notification?.({ type: 'SUCCESS' }).catch(() => {});
        return;
      }
      if (kind === 'error') {
        cap.Plugins.Haptics.notification?.({ type: 'ERROR' }).catch(() => {});
        return;
      }
      cap.Plugins.Haptics.impact?.({ style: kind === 'medium' ? 'MEDIUM' : 'LIGHT' }).catch(() => {});
      return;
    }
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(kind === 'success' ? [12, 30, 16] : kind === 'medium' ? 16 : 8);
    }
  } catch {
    // non-fatal
  }
}

export async function readNativeClipboard(): Promise<string> {
  const cap = getCap();
  try {
    if (cap?.Plugins?.Clipboard?.read) {
      const res = await cap.Plugins.Clipboard.read();
      return res?.value || '';
    }
  } catch {
    // fallback
  }
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.readText) {
      return await navigator.clipboard.readText();
    }
  } catch {
    // browser denied clipboard access
  }
  return '';
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to encode file'));
    reader.onloadend = () => {
      const result = String(reader.result || '');
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.readAsDataURL(blob);
  });
}

/**
 * Saves a media Blob to device storage:
 * - Capacitor Android/iOS: writes to Documents/SaveVelt and optionally opens system Share/Save sheet.
 * - Mobile / Desktop Browser: triggers clean file download or Web Share API.
 */
export async function saveBlobToDevice(
  blob: Blob,
  fileName: string,
  opts?: { share?: boolean }
): Promise<{ saved: boolean; uri?: string }> {
  const cap = getCap();

  // 1. Capacitor native filesystem save
  if (isNativeMobile() && cap?.Plugins?.Filesystem?.writeFile) {
    try {
      const base64 = await blobToBase64(blob);
      const written = await cap.Plugins.Filesystem.writeFile({
        path: `SaveVelt/${fileName}`,
        data: base64,
        directory: 'DOCUMENTS',
        recursive: true,
      });

      if (opts?.share && cap.Plugins.Share?.share && written?.uri) {
        await cap.Plugins.Share.share({
          title: fileName,
          url: written.uri,
          dialogTitle: 'Save or Share Media',
        });
      }
      triggerHaptic('success');
      return { saved: true, uri: written?.uri };
    } catch (err) {
      console.warn('Capacitor filesystem save fallback:', err);
    }
  }

  // 2. Web Share API (optional on iOS Safari / Android Chrome when user clicks Share)
  if (opts?.share && typeof navigator !== 'undefined' && 'share' in navigator) {
    try {
      const file = new File([blob], fileName, { type: blob.type || 'application/octet-stream' });
      if ((navigator as any).canShare?.({ files: [file] })) {
        await (navigator as any).share({ files: [file], title: fileName });
        triggerHaptic('success');
        return { saved: true };
      }
    } catch {
      // user cancelled or unsupported -> fall back to download
    }
  }

  // 3. Universal browser download trigger
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  triggerHaptic('success');
  return { saved: true };
}
