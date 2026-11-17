/**
 * Modul: Util zona waktu unit kerja.
 * Tanggung jawab: Hitung "hari ini" (tanggal kalender, tanpa komponen waktu)
 *   menurut zona waktu IANA unit kerja pemilik tim, dipakai pintu tulis
 *   keanggotaan tim (team-membership-writer) untuk mengisi tanggalMulai dan
 *   tanggalSelesai — lihat ADR 0003.
 *
 * Tanpa dependency Prisma/Next.js, memakai `Intl.DateTimeFormat` bawaan
 * runtime (Bun punya ICU penuh) sehingga bisa dites murni tanpa DB.
 */

/**
 * Zona waktu bawaan bila `UnitKerja.timezone` kosong atau tim tidak punya
 * `unitKerjaId`. Kinara dioperasikan untuk BPS Provinsi Kalimantan Utara
 * (WITA, UTC+8) — lihat ADR 0003 untuk alasan koreksi dari bawaan lama
 * `Asia/Jakarta` (WIB, UTC+7) yang salah untuk satker Kaltara.
 */
export const DEFAULT_UNIT_KERJA_TIMEZONE = "Asia/Makassar";

/**
 * Tanggal kalender "hari ini" pada `timezone` (IANA, mis. "Asia/Makassar"),
 * dikembalikan sebagai `Date` di tengah malam UTC merepresentasikan tanggal
 * itu (cocok untuk kolom Postgres `@db.Date`, yang hanya menyimpan bagian
 * tanggal). Zona waktu tidak valid melempar `RangeError` dari `Intl` sendiri.
 */
export function todayInTimezone(timezone: string, now: Date = new Date()): Date {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const get = (type: string) => parts.find((p) => p.type === type)?.value;
  const year = Number(get("year"));
  const month = Number(get("month"));
  const day = Number(get("day"));

  return new Date(Date.UTC(year, month - 1, day));
}
