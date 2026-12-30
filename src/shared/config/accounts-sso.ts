/**
 * Saklar masuk SSO Accounts. Hanya literal "true" yang mengaktifkan; unset atau nilai lain
 * mempertahankan masuk kata sandi dan Google seperti sebelumnya.
 */
export function isAccountsSsoEnabled(value = process.env.ACCOUNTS_SSO_ENABLED): boolean {
  return value === 'true';
}

/**
 * Kebijakan kata sandi web saat SSO aktif. Kosong/`true` = semua akun; `emergency_only` = hanya
 * akun lokal tanpa `menaraPegawaiId`. Nilai lain melempar supaya salah ketik tidak membuka akses.
 */
export function isPasswordEmergencyOnly(value = process.env.ACCOUNTS_ALLOW_PASSWORD_LOGIN): boolean {
  if (!value || value === 'true') return false;
  if (value === 'emergency_only') return true;
  throw new Error('ACCOUNTS_ALLOW_PASSWORD_LOGIN harus "true" atau "emergency_only".');
}

/** Umur sesi web saat SSO aktif, selaras dengan sesi Accounts. */
export const SSO_SESSION_SECONDS = 12 * 60 * 60;

/**
 * Cookie sesi web yang tidak boleh dipakai lagi. Diperiksa callback `jwt` dan juga middleware, yang
 * membaca token tanpa melewati callback itu. Bearer mobile tidak lewat sini.
 * - `maxAge` Auth.js diperpanjang setiap sesi dibaca, jadi batas absolut sejak masuk disimpan di token.
 * - Saat SSO aktif, token tanpa `authMethod` terbit sebelum SSO dinyalakan: pemiliknya masuk ulang.
 */
export function isWebSessionRejected(token: { ssoExpiresAt?: number; authMethod?: string }): boolean {
  if (token.ssoExpiresAt !== undefined && Date.now() >= token.ssoExpiresAt) return true;
  return isAccountsSsoEnabled() && token.authMethod === undefined;
}

/** Penanda bahwa pemeriksaan senyap baru saja dicoba; mencegah pengalihan berulang. */
export const SSO_PROBE_COOKIE = 'sso_probe';

export const SSO_CHANNEL_NAME = 'bps-sso-auth';
export const SSO_STORAGE_KEY = 'bps-sso-result';

export type SsoErrorCode = 'no_access' | 'sso_denied' | 'sso_unavailable';

export const SSO_NO_ACCESS_MESSAGE =
  'Data pegawai Anda belum terdaftar atau sedang tidak aktif di aplikasi ini. Hubungi tim Kepegawaian.';

export const SSO_ERROR_MESSAGES: Record<SsoErrorCode, string> = {
  no_access: SSO_NO_ACCESS_MESSAGE,
  sso_denied: 'Proses masuk melalui SSO dibatalkan atau kedaluwarsa. Silakan coba lagi.',
  sso_unavailable:
    'Layanan SSO sedang tidak dapat dihubungi. Coba lagi sebentar lagi, atau gunakan akses admin darurat.',
};

export function parseSsoError(value: unknown): SsoErrorCode | null {
  return typeof value === 'string' && Object.hasOwn(SSO_ERROR_MESSAGES, value) ? (value as SsoErrorCode) : null;
}

/** Validasi `rid` yang dibawa tab baru untuk mencocokkan jabat tangan antar-tab. */
export function sanitizeRequestId(value: unknown): string | null {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{8,128}$/.test(value) ? value : null;
}

/** Navigasi biasa, bukan fetch/prefetch Next.js atau prerender peramban. Peramban lama tanpa header ini diterima. */
export function isDocumentNavigation({ method, headers }: { method: string; headers: Headers }): boolean {
  return method === 'GET' && (headers.get('sec-fetch-dest') ?? 'document') === 'document' && !headers.has('sec-purpose');
}
