/**
 * Matriks peran navigasi AppShell (#66): entri tiap peran sama dengan sidebar
 * sebelum migrasi, dan rail desktop serta sheet mobile memakai sumber yang sama.
 */
import { describe, expect, it } from 'bun:test';
import { buildNavGroups, findActiveNavId } from '@/presentation/components/layout/navigation';

const labels = (role: string | undefined, isKetuaTim: boolean) =>
  buildNavGroups(role, isKetuaTim).map((group) => `${group.title}: ${group.items.map((item) => item.label).join(', ')}`);

const PEGAWAI_BIASA = [
  'Overview: Dashboard',
  'Pelaksanaan: RK Anggota, Kegiatan, Bahan',
  'Aktivitas Saya: Aktivitas Saya',
];

describe('buildNavGroups', () => {
  it.each([
    [
      'KEPALA',
      false,
      [
        'Overview: Dashboard',
        'Perencanaan: IKU, Tim, RK Ketua, Proyek, Rencana Kinerja',
        'Pelaksanaan: RK Anggota, Kegiatan, Bahan',
        'Aktivitas Saya: Aktivitas Saya',
        'Monitoring: Capaian, Laporan Bulanan',
        'Admin: Pegawai, Integrasi KIPAPP',
      ],
    ],
    [
      'UMUM',
      false,
      [
        'Overview: Dashboard',
        'Perencanaan: Tim, RK Ketua, Proyek, Rencana Kinerja',
        'Pelaksanaan: RK Anggota, Kegiatan, Bahan',
        'Aktivitas Saya: Aktivitas Saya',
        'Monitoring: Capaian, Laporan Bulanan',
        'Admin: Pegawai, Integrasi KIPAPP',
      ],
    ],
    [
      'ATASAN',
      false,
      [
        'Overview: Dashboard',
        'Perencanaan: Tim, RK Ketua, Proyek, Rencana Kinerja',
        'Pelaksanaan: RK Anggota, Kegiatan, Bahan',
        'Aktivitas Saya: Aktivitas Saya',
        'Monitoring: Capaian, Laporan Bulanan',
      ],
    ],
    ['PEGAWAI', false, PEGAWAI_BIASA],
    ['AUDITOR', false, PEGAWAI_BIASA],
    [undefined, false, PEGAWAI_BIASA],
    [
      'PEGAWAI',
      true,
      [
        'Overview: Dashboard',
        'Perencanaan: Tim, RK Ketua, Proyek, Rencana Kinerja',
        'Pelaksanaan: RK Anggota, Kegiatan, Bahan',
        'Aktivitas Saya: Delegasi Tugas, Aktivitas Saya',
        'Monitoring: Laporan Bulanan',
      ],
    ],
    [
      'ATASAN',
      true,
      [
        'Overview: Dashboard',
        'Perencanaan: IKU, Tim, RK Ketua, Proyek, Rencana Kinerja',
        'Pelaksanaan: RK Anggota, Kegiatan, Bahan',
        'Aktivitas Saya: Delegasi Tugas, Aktivitas Saya',
        'Monitoring: Capaian, Laporan Bulanan',
      ],
    ],
  ])('peran %s (ketua tim: %s)', (role, isKetuaTim, expected) => {
    expect(labels(role, isKetuaTim)).toEqual(expected);
  });

  it('tidak menawarkan aksi delegasi kepada AUDITOR yang memimpin tim', () => {
    expect(labels('AUDITOR', true).some((group) => group.includes('Delegasi Tugas'))).toBe(false);
  });

  it('memakai href sebagai id item dan memberi ikon pada tiap item', () => {
    for (const item of buildNavGroups('KEPALA', true).flatMap((group) => group.items)) {
      expect(item.id).toBe(item.href);
      expect(item.icon).toBeTruthy();
    }
  });
});

describe('findActiveNavId', () => {
  const groups = buildNavGroups('KEPALA', true);

  it.each([
    ['/dashboard', '/dashboard'],
    ['/proyek', '/proyek'],
    ['/proyek/abc-123', '/proyek'],
    ['/rk-ketua/1/edit', '/rk-ketua'],
    ['/task', '/task'],
    ['/integrasi/kipapp', '/integrasi/kipapp'],
  ])('%s -> %s', (pathname, expected) => {
    expect(findActiveNavId(pathname, groups)).toBe(expected);
  });

  it('tidak menandai apa pun untuk rute di luar menu atau awalan yang hanya mirip', () => {
    expect(findActiveNavId('/dashboard/lain', groups)).toBeUndefined();
    expect(findActiveNavId('/tasks', groups)).toBeUndefined();
    expect(findActiveNavId('/profil', groups)).toBeUndefined();
  });
});
