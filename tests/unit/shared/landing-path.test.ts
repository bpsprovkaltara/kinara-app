/**
 * Halaman pertama setelah login: pegawai (termasuk ketua tim) ke Aktivitas Saya,
 * peran pemantau dan peran tak dikenal ke Ringkasan.
 */
import { describe, expect, it } from 'bun:test';
import { landingPathForRole } from '@/shared/utils/landing-path';

describe('landingPathForRole', () => {
  it('PEGAWAI langsung ke Aktivitas Saya', () => {
    expect(landingPathForRole('PEGAWAI')).toBe('/task');
  });

  it.each(['PPK', 'ADMIN_HR', 'ATASAN', 'AUDITOR'])('%s ke Ringkasan', (role) => {
    expect(landingPathForRole(role)).toBe('/dashboard');
  });

  it.each([undefined, null, '', 'pegawai', 'LAIN'])('peran %p tidak dikenal tetap ke Ringkasan', (role) => {
    expect(landingPathForRole(role as string | null | undefined)).toBe('/dashboard');
  });
});
