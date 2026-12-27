import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import {
  firstSelectableTime,
  formatDateTimeValue,
  formatDateValue,
  parseDateTimeValue,
  parseDateValue,
  withDay,
  withTime,
} from '@/shared/utils/date-time-input';

const asli = process.env.TZ;

// Barat dan timur UTC: pergeseran hari muncul hanya di salah satunya.
for (const zona of ['Asia/Makassar', 'America/New_York']) {
  describe(`nilai string tanggal di ${zona}`, () => {
    beforeAll(() => { process.env.TZ = zona; });
    afterAll(() => {
      if (asli === undefined) delete process.env.TZ;
      else process.env.TZ = asli;
    });

    it('membaca dan menulis hari yang sama', () => {
      const date = parseDateValue('2026-12-28');
      expect(date?.getDate()).toBe(28);
      expect(date?.getHours()).toBe(0);
      expect(formatDateValue(date)).toBe('2026-12-28');
      expect(formatDateValue(parseDateValue('2026-12-28T00:00:00.000Z'))).toBe('2026-12-28');
    });

    it('membaca dan menulis jam yang sama', () => {
      const date = parseDateTimeValue('2026-12-28T07:35');
      expect(date?.getHours()).toBe(7);
      expect(formatDateTimeValue(date!)).toBe('2026-12-28T07:35');
    });
  });
}

describe('nilai kosong atau tidak valid', () => {
  it.each(['', null, undefined, 'besok', '2026-99-99'])('%p menjadi kosong', (value) => {
    expect(parseDateValue(value)).toBeNull();
    expect(parseDateTimeValue(value)).toBeNull();
  });

  it('tanggal kosong ditulis sebagai string kosong', () => {
    expect(formatDateValue(undefined)).toBe('');
    expect(formatDateValue(null)).toBe('');
  });
});

describe('batas waktu paling awal', () => {
  it('dibulatkan ke atas ke kelipatan lima menit', () => {
    expect(formatDateTimeValue(firstSelectableTime(new Date(2026, 11, 28, 9, 0, 0)))).toBe('2026-12-28T09:00');
    expect(formatDateTimeValue(firstSelectableTime(new Date(2026, 11, 28, 9, 0, 1)))).toBe('2026-12-28T09:05');
    expect(formatDateTimeValue(firstSelectableTime(new Date(2026, 11, 28, 23, 57)))).toBe('2026-12-29T00:00');
  });

  it('memilih hari memakai 08.00, jam sebelumnya, atau batas paling awal', () => {
    const earliest = new Date(2026, 11, 28, 9, 5);
    const besok = new Date(2026, 11, 29);
    expect(formatDateTimeValue(withDay(null, besok, earliest))).toBe('2026-12-29T08:00');
    expect(formatDateTimeValue(withDay(new Date(2026, 11, 30, 14, 20), besok, earliest))).toBe('2026-12-29T14:20');
    expect(formatDateTimeValue(withDay(null, new Date(2026, 11, 28), earliest))).toBe('2026-12-28T09:05');
  });

  it('mengganti jam atau menit tidak melewati batas paling awal', () => {
    const earliest = new Date(2026, 11, 28, 9, 5);
    const selected = new Date(2026, 11, 28, 10, 0);
    expect(formatDateTimeValue(withTime(selected, { minute: 30 }, earliest))).toBe('2026-12-28T10:30');
    expect(formatDateTimeValue(withTime(selected, { hour: 9 }, earliest))).toBe('2026-12-28T09:05');
  });
});
