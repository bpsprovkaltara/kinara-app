/**
 * Modul: Util: siklus-dates.ts
 * Tanggung jawab: Helper tanggal untuk batas minggu/bulan siklus penugasan.
 *
 * Konvensi minggu: Minggu (day 0) = hari pertama, Sabtu (day 6) = hari terakhir.
 * Berbeda dari standar ISO 8601 (Senin–Minggu) — disesuaikan kebutuhan lokal.
 */

/**
 * Hitung batas minggu (Minggu–Sabtu) yang mencakup tanggal `date`.
 * Jika `date` adalah Minggu, `start` = hari itu sendiri.
 * Jika `date` adalah Sabtu, `end` = hari itu sendiri.
 */
export function getWeekBounds(date = new Date()): { start: Date; end: Date } {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  // Mundur ke hari Minggu (day 0); getDay() sudah mengembalikan 0 untuk Minggu
  const start = new Date(d);
  start.setDate(d.getDate() - d.getDay());
  // Maju 6 hari ke Sabtu
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  return { start, end };
}

/**
 * Hitung batas minggu ke-`n` (1-based) dalam bulan/tahun tertentu.
 * Minggu ke-1 = minggu yang mengandung tanggal 1 bulan tersebut.
 * Iterasi maju dari tanggal 1 hingga menemukan urutan minggu ke-n.
 *
 * Contoh: getWeekBoundsForNthWeek(2026, 6, 1) → minggu yang memuat 1 Jun 2026.
 *
 * @param year  Tahun kalender
 * @param month Bulan (1-based: Jan=1)
 * @param n     Urutan minggu dalam bulan (1-based)
 */
export function getWeekBoundsForNthWeek(
  year: number,
  month: number,
  n: number,
): { start: Date; end: Date } {
  // Tanggal 1 bulan tersebut
  const firstOfMonth = new Date(year, month - 1, 1);
  // Batas minggu yang memuat tanggal 1
  const firstWeek = getWeekBounds(firstOfMonth);

  // Geser maju (n-1) * 7 hari untuk mendapat minggu ke-n
  const weekStart = new Date(firstWeek.start);
  weekStart.setDate(weekStart.getDate() + (n - 1) * 7);
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekStart.getDate() + 6);

  return { start: weekStart, end: weekEnd };
}

/** Util: getMonthBounds. */
export function getMonthBounds(date = new Date()): { start: Date; end: Date } {
  const start = new Date(date.getFullYear(), date.getMonth(), 1);
  const end = new Date(date.getFullYear(), date.getMonth() + 1, 0);
  return { start, end };
}

/** Util: addDays. */
export function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

/**
 * Util: isCrossMonth.
 * Kembalikan true jika `start` dan `end` berada di bulan yang berbeda.
 * Digunakan untuk memberi indikator visual pada siklus mingguan lintas bulan.
 */
export function isCrossMonth(start: Date, end: Date): boolean {
  return start.getMonth() !== end.getMonth() || start.getFullYear() !== end.getFullYear();
}
