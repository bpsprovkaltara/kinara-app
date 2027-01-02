/**
 * Matriks peran navigasi AppShell (#66): urutan menu per peran (kerja harian dulu,
 * lalu perencanaan, pemantauan, admin); rail desktop dan sheet mobile memakai sumber yang sama.
 */
import { describe, expect, it } from 'bun:test';
import { buildNavGroups, findActiveNavId } from '@/presentation/components/layout/navigation';

const labels = (role: string | undefined, isKetuaTim: boolean) =>
  buildNavGroups(role, isKetuaTim).map((group) => `${group.title}: ${group.items.map((item) => item.label).join(', ')}`);

// Pegawai mendarat di Aktivitas Saya, jadi item itu paling atas dan Ringkasan di akhir grup.
const PEGAWAI_BIASA = [
  'Kerja Saya: Aktivitas Saya, Bahan, Ringkasan',
  'Rencana Kerja: Kegiatan, RK Anggota',
];
// Peran yang mendarat di Ringkasan (Auditor, peran tak dikenal) tanpa menu perencanaan.
const TANPA_PERENCANAAN = [
  'Kerja Saya: Ringkasan, Aktivitas Saya, Bahan',
  'Rencana Kerja: Kegiatan, RK Anggota',
];

describe('buildNavGroups', () => {
  it('Super Admin melihat menu Kepala ditambah WhatsApp Gagal', () => {
    const kepala = labels('KEPALA', false);
    expect(labels('SUPER_ADMIN', false)).toEqual([...kepala.slice(0, -1), `${kepala.at(-1)}, WhatsApp Gagal`]);
  });

  it.each([
    [
      'KEPALA',
      false,
      [
        'Kerja Saya: Ringkasan, Aktivitas Saya, Bahan',
        'Rencana Kerja: Proyek, Kegiatan, RK Anggota',
        'Perencanaan: IKU, Tim, RK Ketua, Rencana Kinerja',
        'Monitoring: Capaian, Laporan Bulanan',
        'Admin: Pegawai, Integrasi KIPAPP',
      ],
    ],
    [
      'UMUM',
      false,
      [
        'Kerja Saya: Ringkasan, Aktivitas Saya, Bahan',
        'Rencana Kerja: Proyek, Kegiatan, RK Anggota',
        'Perencanaan: Tim, RK Ketua, Rencana Kinerja',
        'Monitoring: Capaian, Laporan Bulanan',
        'Admin: Pegawai, Integrasi KIPAPP',
      ],
    ],
    // Role lama ATASAN tidak dikenali lagi: mendarat di Ringkasan tanpa menu perencanaan.
    ['ATASAN', false, TANPA_PERENCANAAN],
    ['PEGAWAI', false, PEGAWAI_BIASA],
    ['AUDITOR', false, TANPA_PERENCANAAN],
    [undefined, false, TANPA_PERENCANAAN],
    [
      'PEGAWAI',
      true,
      [
        'Kerja Saya: Aktivitas Saya, Delegasi Tugas, Bahan, Ringkasan',
        'Rencana Kerja: Proyek, Kegiatan, RK Anggota',
        'Perencanaan: IKU, Tim, RK Ketua, Rencana Kinerja',
        'Monitoring: Capaian, Laporan Bulanan',
      ],
    ],
    [
      'ATASAN',
      true,
      [
        'Kerja Saya: Ringkasan, Aktivitas Saya, Delegasi Tugas, Bahan',
        'Rencana Kerja: Proyek, Kegiatan, RK Anggota',
        'Perencanaan: IKU, Tim, RK Ketua, Rencana Kinerja',
        'Monitoring: Capaian, Laporan Bulanan',
      ],
    ],
  ])('peran %s (ketua tim: %s)', (role, isKetuaTim, expected) => {
    expect(labels(role, isKetuaTim)).toEqual(expected);
  });

  it('tidak menawarkan aksi delegasi kepada AUDITOR yang memimpin tim', () => {
    expect(labels('AUDITOR', true).some((group) => group.includes('Delegasi Tugas'))).toBe(false);
  });

  it('menaruh Bahan di grup pertama untuk setiap peran', () => {
    for (const role of ['KEPALA', 'UMUM', 'ATASAN', 'PEGAWAI', 'AUDITOR', undefined]) {
      expect(buildNavGroups(role, false)[0].items.map((item) => item.label)).toContain('Bahan');
    }
  });

  it('menampilkan Kotak Masuk hanya bila fitur hidup, dan tidak untuk AUDITOR', () => {
    const items = (role: string | undefined, kotakMasuk?: boolean) =>
      buildNavGroups(role, false, kotakMasuk === undefined ? undefined : { kotakMasuk })[0].items.map((item) => item.label);
    expect(items('PEGAWAI')).not.toContain('Kotak Masuk');
    expect(items('PEGAWAI', false)).not.toContain('Kotak Masuk');
    expect(items('PEGAWAI', true)).toEqual(['Aktivitas Saya', 'Bahan', 'Kotak Masuk', 'Ringkasan']);
    expect(items('KEPALA', true)).toContain('Kotak Masuk');
    expect(items('AUDITOR', true)).not.toContain('Kotak Masuk');
    expect(findActiveNavId('/kotak-masuk', buildNavGroups('PEGAWAI', false, { kotakMasuk: true }))).toBe('/kotak-masuk');
  });

  it('menampilkan SKP Saya setelah Aktivitas Saya hanya bila saklar hidup, dan tidak untuk AUDITOR', () => {
    const items = (role: string, skpSaya?: boolean) =>
      buildNavGroups(role, false, { skpSaya })[0].items.map((item) => item.label);
    expect(items('PEGAWAI')).not.toContain('SKP Saya');
    expect(items('PEGAWAI', true)).toEqual(['Aktivitas Saya', 'SKP Saya', 'Bahan', 'Ringkasan']);
    expect(items('KEPALA', true)).toContain('SKP Saya');
    expect(items('AUDITOR', true)).not.toContain('SKP Saya');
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
