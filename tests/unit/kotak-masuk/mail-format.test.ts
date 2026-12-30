import { describe, expect, it } from 'bun:test';
import {
  addressInitials,
  displayAddress,
  formatBytes,
  formatMailDateLong,
  formatMailTime,
} from '@/presentation/components/kotak-masuk/mail-format';

// 25 Des 2026 12.00 WITA
const NOW = new Date('2026-12-25T04:00:00Z');

describe('formatMailTime (WITA)', () => {
  it('jam untuk hari ini, "Kemarin", tanggal tahun ini, dan tahun untuk lampau', () => {
    expect(formatMailTime('2026-12-25T01:14:00Z', NOW)).toBe('09.14');
    // 15.30Z = 24 Des 23.30 WITA → kemarin.
    expect(formatMailTime('2026-12-24T15:30:00Z', NOW)).toBe('Kemarin');
    // 24 Des 16.30Z = 25 Des 00.30 WITA → hari ini.
    expect(formatMailTime('2026-12-24T16:30:00Z', NOW)).toBe('00.30');
    expect(formatMailTime('2026-12-20T03:00:00Z', NOW)).toBe('20 Des');
    expect(formatMailTime('2025-06-02T03:00:00Z', NOW)).toBe('2 Jun 2025');
    expect(formatMailTime(null, NOW)).toBe('');
    expect(formatMailTime('rusak', NOW)).toBe('');
  });

  it('tanggal lengkap pembaca surel dengan WITA', () => {
    expect(formatMailDateLong('2026-12-25T01:14:00Z')).toBe('Jum, 25 Des 2026, 09.14 WITA');
    expect(formatMailDateLong(null)).toBe('');
    expect(formatMailDateLong('rusak')).toBe('');
  });
});

describe('alamat dan ukuran', () => {
  it('memakai nama, lalu alamat, lalu teks cadangan', () => {
    expect(displayAddress({ name: 'Subbag Umum', address: 'u@x.id' })).toBe('Subbag Umum');
    expect(displayAddress({ name: null, address: 'u@x.id' })).toBe('u@x.id');
    expect(displayAddress({ name: null, address: null })).toBe('(tanpa pengirim)');
    expect(displayAddress(null)).toBe('(tanpa pengirim)');
  });

  it('inisial dua kata pertama', () => {
    expect(addressInitials({ name: 'subbag umum (demo)', address: null })).toBe('SU');
    expect(addressInitials({ name: null, address: 'rina@x.id' })).toBe('RX');
    expect(addressInitials({ name: '---', address: null })).toBe('?');
  });

  it('ukuran berkas ringkas', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(214 * 1024)).toBe('214 KB');
    expect(formatBytes(3.5 * 1024 * 1024)).toBe('3,5 MB');
  });
});
