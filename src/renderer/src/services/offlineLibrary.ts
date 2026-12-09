/**
 * Offline Media Vault powered by IndexedDB.
 *
 * Lets mobile Web/PWA and Capacitor users keep downloaded videos & audio right
 * inside the app Library for instant offline playback (Spotify Downloads feel),
 * plus export/save to phone storage anytime.
 */

import { PlatformId } from '../../../shared/platforms';

export interface OfflineMediaRecord {
  id: string;
  url: string;
  title: string;
  channel: string;
  thumbnail: string;
  platform: PlatformId;
  formatType: 'video' | 'audio';
  quality: string;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  durationFormatted?: string;
  savedAt: number;
  blob?: Blob;
}

const DB_NAME = 'savevelt_offline_vault';
const DB_VERSION = 1;
const STORE_NAME = 'media_items';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      return reject(new Error('IndexedDB unavailable'));
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('savedAt', 'savedAt', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open offline library'));
  });
}

export const offlineLibrary = {
  async saveItem(record: OfflineMediaRecord): Promise<void> {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  },

  async listMetadata(): Promise<Omit<OfflineMediaRecord, 'blob'>[]> {
    try {
      const db = await openDb();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).getAll();
        req.onsuccess = () => {
          const items = (req.result || [])
            .map((r: OfflineMediaRecord) => {
              const { blob: _blob, ...meta } = r;
              return meta;
            })
            .sort((a, b) => b.savedAt - a.savedAt);
          resolve(items);
        };
        req.onerror = () => reject(req.error);
      });
    } catch {
      return [];
    }
  },

  async getItem(id: string): Promise<OfflineMediaRecord | null> {
    try {
      const db = await openDb();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(id);
        req.onsuccess = () => resolve((req.result as OfflineMediaRecord) || null);
        req.onerror = () => reject(req.error);
      });
    } catch {
      return null;
    }
  },

  async deleteItem(id: string): Promise<void> {
    try {
      const db = await openDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      // ignore
    }
  },

  async clearAll(): Promise<void> {
    try {
      const db = await openDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      // ignore
    }
  },

  async getStorageUsageBytes(): Promise<number> {
    const items = await this.listMetadata();
    return items.reduce((acc, item) => acc + (item.fileSizeBytes || 0), 0);
  },
};
