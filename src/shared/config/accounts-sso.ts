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
 * `maxAge` Auth.js diperpanjang setiap sesi dibaca, jadi batas absolut sejak masuk disimpan di token.
 * Diperiksa callback `jwt` dan juga middleware, yang membaca token tanpa melewati callback itu.
 */
export function isSsoSessionExpired(token: { ssoExpiresAt?: number }): boolean {
  return token.ssoExpiresAt !== undefined && Date.now() >= token.ssoExpiresAt;
}
