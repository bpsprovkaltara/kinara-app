/**
 * Unit tests: helper kalender WITA untuk siklus — hasil harus sama di zona
 * mesin mana pun (server UTC, peramban WITA).
 */

import { describe, it, expect } from 'bun:test';
import {
  formatRentangMinggu,
  getWitaWeekBounds,
  toIsoDate,
  witaCalendarDate,
} from '@/shared/utils/siklus-dates';

describe('witaCalendarDate', () => {
  it('membaca tanggal menurut WITA, bukan UTC', () => {
    // 16.30 UTC = 00.30 WITA hari berikutnya
    expect(toIsoDate(witaCalendarDate(new Date('2026-12-26T16:30:00Z')))).toBe('2026-12-27');
    // 15.59 UTC = 23.59 WITA hari yang sama
    expect(toIsoDate(witaCalendarDate(new Date('2026-12-26T15:59:00Z')))).toBe('2026-12-26');
  });

  it('mengembalikan pukul 00.00 UTC agar cocok dengan kolom @db.Date', () => {
    expect(witaCalendarDate(new Date('2026-12-25T03:00:00Z')).toISOString()).toBe(
      '2026-12-25T00:00:00.000Z',
    );
  });
});

describe('getWitaWeekBounds', () => {
  it('Jumat 25 Des 2026 WITA → Minggu 20 s.d. Sabtu 26 Des (bukan Sabtu 19)', () => {
    const { start, end } = getWitaWeekBounds(new Date('2026-12-25T01:00:00Z'));
    expect(toIsoDate(start)).toBe('2026-12-20');
    expect(toIsoDate(end)).toBe('2026-12-26');
    expect(start.getUTCDay()).toBe(0);
    expect(end.getUTCDay()).toBe(6);
  });

  it('Minggu dini hari WITA sudah masuk minggu baru walau di UTC masih Sabtu', () => {
    const { start } = getWitaWeekBounds(new Date('2026-12-26T16:05:00Z'));
    expect(toIsoDate(start)).toBe('2026-12-27');
  });

  it('minggu depan melewati batas bulan dan tahun', () => {
    const { start, end } = getWitaWeekBounds(new Date('2026-12-25T01:00:00Z'), 1);
    expect(toIsoDate(start)).toBe('2026-12-27');
    expect(toIsoDate(end)).toBe('2027-01-02');
  });

  it('1 Jan 2027 tetap memakai minggu yang dimulai 27 Des 2026', () => {
    const { start } = getWitaWeekBounds(new Date('2027-01-01T02:00:00Z'));
    expect(toIsoDate(start)).toBe('2026-12-27');
  });
});

describe('formatRentangMinggu', () => {
  it('satu bulan: hanya bulan di akhir', () => {
    expect(formatRentangMinggu('2026-12-20', '2026-12-26')).toBe('20–26 Des');
  });

  it('lintas bulan: bulan di kedua sisi', () => {
    expect(formatRentangMinggu('2026-12-27', '2027-01-02')).toBe('27 Des–2 Jan');
  });
});
