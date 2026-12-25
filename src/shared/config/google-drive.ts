/**
 * Modul: feature switch unggah bukti dukung ke Google Drive (server saja).
 *
 * Fitur hidup hanya bila semua variabel Google terisi dan valid; nilai kosong
 * atau kunci enkripsi yang salah ukuran membuat fitur mati (fail closed), sehingga
 * kode ini aman di-merge sebelum Google Cloud disiapkan.
 */

/** Scope Drive tunggal: hanya berkas yang dibuat atau dipilih untuk Kinara. */
export const GOOGLE_DRIVE_FILE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
export const GOOGLE_DRIVE_SCOPES = ['openid', 'email', GOOGLE_DRIVE_FILE_SCOPE] as const;
export const GOOGLE_DRIVE_CALLBACK_PATH = '/api/v1/google-drive/callback';

export interface GoogleDriveConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  /** Kunci AES-256-GCM 32 byte untuk refresh token dan cookie state OAuth. */
  encryptionKey: Buffer;
}

type Env = Record<string, string | undefined>;

function decodeKey(raw: string | undefined): Buffer | null {
  const value = raw?.trim();
  if (!value) return null;
  const key = Buffer.from(value, 'base64');
  return key.length === 32 ? key : null;
}

function resolveRedirectUri(env: Env): string | null {
  const explicit = env.GOOGLE_DRIVE_REDIRECT_URI?.trim();
  const base = explicit ? null : (env.AUTH_URL ?? env.NEXTAUTH_URL)?.trim();
  const candidate = explicit || (base ? `${base.replace(/\/+$/, '')}${GOOGLE_DRIVE_CALLBACK_PATH}` : '');
  if (!candidate) return null;
  try {
    const url = new URL(candidate);
    const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
    // Google menolak redirect http kecuali localhost; tolak lebih awal agar fitur mati, bukan rusak.
    if (url.protocol !== 'https:' && !(url.protocol === 'http:' && local)) return null;
    return url.toString();
  } catch {
    return null;
  }
}

/** Konfigurasi Drive atau `null` bila fitur mati. */
export function getGoogleDriveConfig(env: Env = process.env): GoogleDriveConfig | null {
  const clientId = env.GOOGLE_DRIVE_CLIENT_ID?.trim();
  const clientSecret = env.GOOGLE_DRIVE_CLIENT_SECRET?.trim();
  const encryptionKey = decodeKey(env.GOOGLE_TOKEN_ENC_KEY);
  const redirectUri = resolveRedirectUri(env);
  if (!clientId || !clientSecret || !encryptionKey || !redirectUri) return null;
  return { clientId, clientSecret, redirectUri, encryptionKey };
}

/** `true` hanya bila seluruh konfigurasi Google Drive valid. */
export function isGoogleDriveEnabled(env: Env = process.env): boolean {
  return getGoogleDriveConfig(env) !== null;
}
