/**
 * Modul: Sesi KIPAPP di sisi ekstensi.
 * Tanggung jawab: KIPAPP mengautentikasi API lewat header `X-Auth` (JWT), bukan cookie.
 * Header itu disalin dari permintaan halaman KIPAPP sendiri dan hanya disimpan di
 * `chrome.storage.session` (memori peramban, hilang saat peramban ditutup).
 * Token tidak pernah dikirim ke Web Kinara.
 */

import { DEFAULT_KIPAPP_BASE_URL } from '../../src/shared/kipapp-bridge/protocol';

export interface KipappSession {
  getAuthHeader(): Promise<string | null>;
  clear(): Promise<void>;
}

export interface SessionStorageArea {
  get(key: string): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
  remove(key: string): Promise<void>;
}

export interface SentHeadersDetails {
  initiator?: string;
  requestHeaders?: { name: string; value?: string }[];
}

export interface SendHeadersEvent {
  addListener(
    listener: (details: SentHeadersDetails) => void,
    filter: { urls: string[] },
    extraInfoSpec: string[],
  ): void;
}

const STORAGE_KEY = 'kipappAuthHeader';

export function createKipappSession(
  storage: SessionStorageArea,
): KipappSession & { save(header: string): Promise<void> } {
  return {
    async getAuthHeader() {
      const value = (await storage.get(STORAGE_KEY))[STORAGE_KEY];
      return typeof value === 'string' ? value : null;
    },
    save: (header) => storage.set({ [STORAGE_KEY]: header }),
    clear: () => storage.remove(STORAGE_KEY),
  };
}

/** Pantau permintaan API dari halaman KIPAPP; permintaan ekstensi atau situs lain diabaikan. */
export function watchKipappAuth(
  onSendHeaders: SendHeadersEvent,
  session: { save(header: string): Promise<void> },
): void {
  onSendHeaders.addListener(
    (details) => {
      if (details.initiator !== DEFAULT_KIPAPP_BASE_URL) return;
      const header = details.requestHeaders?.find((h) => h.name.toLowerCase() === 'x-auth')?.value;
      if (header?.startsWith('Bearer ')) void session.save(header);
    },
    { urls: [`${DEFAULT_KIPAPP_BASE_URL}/api/*`] },
    ['requestHeaders'],
  );
}

/** Baca NIP dari token yang masih berlaku; tanda tangan tetap diperiksa server KIPAPP. */
export function readNipFromAuthHeader(header: string | null): string | null {
  const body = header?.split('.')[1];
  if (!body) return null;
  try {
    const claims = JSON.parse(atob(body.replace(/-/g, '+').replace(/_/g, '/'))) as {
      nip?: unknown;
      exp?: unknown;
    };
    if (typeof claims.exp !== 'number' || claims.exp * 1000 <= Date.now()) return null;
    const nip = String(claims.nip ?? '').trim();
    return /^(\d{9}|\d{18})$/.test(nip) ? nip : null;
  } catch {
    return null;
  }
}
