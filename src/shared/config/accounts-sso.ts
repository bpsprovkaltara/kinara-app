/**
 * Saklar masuk SSO Accounts. Hanya literal "true" yang mengaktifkan; unset atau nilai lain
 * mempertahankan masuk kata sandi dan Google seperti sebelumnya.
 */
export function isAccountsSsoEnabled(value = process.env.ACCOUNTS_SSO_ENABLED): boolean {
  return value === 'true';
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

const SSO_ERROR_CODES = ['no_access', 'sso_denied', 'sso_unavailable'] as const;
export type SsoErrorCode = (typeof SSO_ERROR_CODES)[number];

export function parseSsoError(value: unknown): SsoErrorCode | null {
  return SSO_ERROR_CODES.find((code) => code === value) ?? null;
}

/** Validasi `rid` yang dibawa tab baru untuk mencocokkan jabat tangan antar-tab. */
export function sanitizeRequestId(value: unknown): string | null {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{8,128}$/.test(value) ? value : null;
}

/** Navigasi biasa, bukan fetch/prefetch Next.js atau prerender peramban. Peramban lama tanpa header ini diterima. */
export function isDocumentNavigation({ method, headers }: { method: string; headers: Headers }): boolean {
  return method === 'GET' && (headers.get('sec-fetch-dest') ?? 'document') === 'document' && !headers.has('sec-purpose');
}
