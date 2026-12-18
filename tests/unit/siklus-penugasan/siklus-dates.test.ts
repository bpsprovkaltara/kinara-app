/**
 * Unit tests: getWeekBounds — minggu = Minggu–Sabtu (bukan ISO Senin–Minggu).
 */

import { describe, it, expect } from 'bun:test';
import { getWeekBounds, getWeekBoundsForNthWeek } from '@/shared/utils/siklus-dates';

/**
 * Buat Date dari komponen lokal (year, month 1-based, day).
 * Pakai konstruktor Date(y,m-1,d) agar tidak ada masalah timezone
 * saat parse string — string ISO dibaca sebagai UTC.
 */
function localDate(year: number, month: number, day: number): Date {
  return new Date(year, month - 1, day);
}

/**
 * Format tanggal ke YYYY-MM-DD menggunakan komponen lokal
 * sehingga konsisten dengan cara getWeekBounds menyimpan tanggal
 * (setHours dalam zona waktu lokal).
 */
function fmt(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
}

describe('getWeekBounds — Minggu–Sabtu', () => {
  it('Rabu 4 Jun 2026 → start Minggu 31 Mei, end Sabtu 6 Jun', () => {
    // 4 Jun 2026 = Rabu (day 3); mundur 3 hari ke Minggu 1 Jun? Tidak…
    // Jun 2026: 1=Senin, 7=Minggu. Rabu 4 Jun → mundur ke Minggu 31 Mei
    const { start, end } = getWeekBounds(localDate(2026, 6, 4));
    expect(fmt(start)).toBe('2026-05-31'); // Minggu 31 Mei
    expect(fmt(end)).toBe('2026-06-06');   // Sabtu 6 Jun
  });

  it('Input hari Minggu 7 Jun 2026 → start = hari itu sendiri', () => {
    // 7 Jun 2026 = Minggu (day 0)
    const { start, end } = getWeekBounds(localDate(2026, 6, 7));
    expect(fmt(start)).toBe('2026-06-07');
    expect(fmt(end)).toBe('2026-06-13');
    expect(start.getDay()).toBe(0);
  });

  it('Input hari Sabtu 13 Jun 2026 → end = hari itu sendiri', () => {
    const { start, end } = getWeekBounds(localDate(2026, 6, 13));
    expect(fmt(end)).toBe('2026-06-13');
    expect(end.getDay()).toBe(6);
  });

  it('start selalu hari Minggu (day 0)', () => {
    // 7 hari berturut-turut dalam satu minggu yang sama
    const days = [1, 2, 3, 4, 5, 6, 7].map((d) => localDate(2026, 6, d));
    for (const d of days) {
      const { start } = getWeekBounds(d);
      expect(start.getDay()).toBe(0);
    }
  });

  it('end selalu hari Sabtu (day 6) dan selisih 6 hari dari start', () => {
    const testDates = [
      localDate(2026, 6, 1),
      localDate(2026, 6, 15),
      localDate(2026, 12, 31),
      localDate(2027, 1, 1),
    ];
    for (const d of testDates) {
      const { start, end } = getWeekBounds(d);
      expect(end.getDay()).toBe(6);
      const diff = (end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000);
      expect(diff).toBe(6);
    }
  });

  it('Senin 1 Jun 2026 → start Minggu 31 Mei, bukan 1 Jun (perbedaan dari ISO week)', () => {
    const { start } = getWeekBounds(localDate(2026, 6, 1));
    expect(fmt(start)).toBe('2026-05-31');
    expect(start.getDay()).toBe(0); // Minggu
  });
});

describe('getWeekBoundsForNthWeek', () => {
  it('Minggu ke-1 Jun 2026 — start adalah Minggu yang memuat 1 Jun', () => {
    const { start, end } = getWeekBoundsForNthWeek(2026, 6, 1);
    expect(start.getDay()).toBe(0); // Minggu
    expect(end.getDay()).toBe(6);   // Sabtu
    // 1 Jun 2026 (Senin) harus berada di antara start dan end
    const june1 = localDate(2026, 6, 1).getTime();
    expect(start.getTime()).toBeLessThanOrEqual(june1);
    expect(end.getTime()).toBeGreaterThanOrEqual(june1);
  });

  it('Minggu ke-2 = minggu ke-1 + 7 hari', () => {
    const week1 = getWeekBoundsForNthWeek(2026, 6, 1);
    const week2 = getWeekBoundsForNthWeek(2026, 6, 2);
    const diff = (week2.start.getTime() - week1.start.getTime()) / (7 * 24 * 60 * 60 * 1000);
    expect(diff).toBe(1);
  });

  it('Setiap minggu ke-n adalah Minggu–Sabtu', () => {
    for (let n = 1; n <= 4; n++) {
      const { start, end } = getWeekBoundsForNthWeek(2026, 7, n);
      expect(start.getDay()).toBe(0);
      expect(end.getDay()).toBe(6);
      const diff = (end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000);
      expect(diff).toBe(6);
    }
  });
});
