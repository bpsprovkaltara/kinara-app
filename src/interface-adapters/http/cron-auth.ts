/**
 * Modul: HTTP adapter: cron-auth.ts
 * Tanggung jawab: Verifikasi header secret cron dengan perbandingan
 *   constant-time (cegah timing attack). Dipakai semua route cron/penugasan.
 */

import { timingSafeEqual } from 'crypto';

/**
 * Mengembalikan true bila `provided` cocok dengan env CRON_SECRET.
 * Perbandingan constant-time: panjang beda → langsung false (panjang memang
 * bukan rahasia), panjang sama → timingSafeEqual.
 * CRON_SECRET tak diset atau provided null → false (fail-closed).
 */
export function isValidCronSecret(provided: string | null | undefined): boolean {
  const expected = process.env.CRON_SECRET;
  if (!expected || !provided) return false;

  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;

  return timingSafeEqual(a, b);
}
