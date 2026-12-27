import { describe, expect, it } from 'bun:test';
import { getRoleOptions, ORGANIZATION_ROLES, roleLabel } from '@/shared/constants/role.constants';

describe('roleLabel', () => {
  it('memberi label jabatan sesuai satker provinsi', () => {
    expect(roleLabel('KEPALA', 'PROVINSI')).toBe('Kepala BPS Provinsi');
    expect(roleLabel('UMUM', 'PROVINSI')).toBe('Bagian Umum');
  });

  it('memberi label jabatan sesuai satker kabupaten/kota', () => {
    expect(roleLabel('KEPALA', 'KABKOTA')).toBe('Kepala BPS Kabupaten/Kota');
    expect(roleLabel('UMUM', 'KABKOTA')).toBe('Subbagian Umum');
  });

  it('memakai label netral bila jenis satker tidak diketahui', () => {
    expect(roleLabel('KEPALA')).toBe('Kepala BPS');
    expect(roleLabel('UMUM', null)).toBe('Bagian/Subbagian Umum');
    expect(roleLabel('UMUM', 'LAINNYA')).toBe('Bagian/Subbagian Umum');
  });

  it('label role tanpa variasi satker tetap sama', () => {
    expect(roleLabel('PEGAWAI', 'KABKOTA')).toBe('Pegawai');
    expect(roleLabel('AUDITOR', 'PROVINSI')).toBe('Auditor');
  });

  it('mengembalikan kode tak dikenal apa adanya dan string kosong untuk nilai kosong', () => {
    expect(roleLabel('PPK')).toBe('PPK');
    expect(roleLabel(null)).toBe('');
    expect(roleLabel(undefined)).toBe('');
  });
});

describe('getRoleOptions', () => {
  it('mengembalikan satu opsi per role dengan label satker', () => {
    const options = getRoleOptions('KABKOTA');
    // Super Admin hanya ditawarkan kepada Super Admin.
    expect(options.map((o) => o.value)).toEqual(ORGANIZATION_ROLES.filter((role) => role !== 'SUPER_ADMIN'));
    expect(getRoleOptions('KABKOTA', 'KEPALA').some((o) => o.value === 'SUPER_ADMIN')).toBe(false);
    expect(getRoleOptions('KABKOTA', 'SUPER_ADMIN').map((o) => o.value)).toEqual([...ORGANIZATION_ROLES]);
    expect(options.find((o) => o.value === 'UMUM')?.label).toBe('Subbagian Umum');
  });

  it('tanpa satker memakai label netral', () => {
    expect(getRoleOptions().find((o) => o.value === 'KEPALA')?.label).toBe('Kepala BPS');
  });
});
