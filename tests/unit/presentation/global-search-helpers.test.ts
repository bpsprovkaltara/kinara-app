/**
 * Pencarian global: menu yang cocok dengan kueri, tujuan membuka hasil Bahan,
 * dan grup hasil data yang hanya mengarah ke halaman milik peran itu.
 */
import { describe, expect, it } from 'bun:test';
import {
  bahanTarget,
  buildSearchTargetGroups,
  matchMenuItems,
  type GlobalSearchResponse,
} from '@/presentation/components/layout/global-search-helpers';
import { buildNavGroups } from '@/presentation/components/layout/navigation';

const hrefs = (role: string, query: string) =>
  matchMenuItems(buildNavGroups(role, false), query).map((match) => match.item.href);

describe('matchMenuItems', () => {
  it('kueri kosong menampilkan semua menu peran itu', () => {
    const all = buildNavGroups('PEGAWAI', false).flatMap((group) => group.items.map((item) => item.href));
    expect(hrefs('PEGAWAI', '')).toEqual(all);
  });

  it('mencocokkan label tanpa membedakan huruf besar kecil', () => {
    expect(hrefs('PEGAWAI', 'BAHAN')).toEqual(['/bahan']);
    expect(hrefs('PEGAWAI', 'aktiv')).toEqual(['/task']);
  });

  it('mencocokkan nama grup', () => {
    expect(hrefs('KEPALA', 'admin')).toEqual(['/pegawai', '/integrasi/kipapp']);
  });

  it('tidak menampilkan menu yang tidak dimiliki peran', () => {
    expect(hrefs('PEGAWAI', 'pegawai')).toEqual([]);
  });
});

describe('bahanTarget', () => {
  it('tautan https dibuka di tab baru', () => {
    expect(bahanTarget({ judul: 'Pedoman', url: 'https://contoh.test/a b', filePath: null })).toEqual({
      kind: 'external',
      href: 'https://contoh.test/a%20b',
    });
  });

  it('berkas unggahan dibuka lewat rute uploads', () => {
    expect(bahanTarget({ judul: 'SK', url: null, filePath: 'u/123/sk.pdf' })).toEqual({
      kind: 'external',
      href: '/api/v1/uploads/u/123/sk.pdf',
    });
  });

  it.each(['javascript:alert(1)', 'data:text/html,hai', 'bukan url'])('skema %p tidak dibuka langsung', (url) => {
    expect(bahanTarget({ judul: 'Catatan & Rapat', url, filePath: null })).toEqual({
      kind: 'internal',
      href: '/bahan?q=Catatan%20%26%20Rapat',
    });
  });
});

const RESULTS: GlobalSearchResponse = {
  bahan: [{ id: 'b1', judul: 'Pedoman Survei', url: 'https://contoh.test/p', filePath: null }],
  proyek: [{ id: 'p1', name: 'Survei Harga', code: 'PRY-01' }],
  kegiatan: [{ id: 'k1', name: 'Pencacahan', code: 'KEG 01' }],
  aktivitas: [
    { id: 'a1', name: 'Entri data', code: 'AKT-01', status: 'TODO', pegawaiId: 'saya', pegawaiNama: 'Saya', rkAnggotaNama: 'RK Entri' },
    { id: 'a2', name: 'Validasi', code: 'AKT-02', status: 'DONE', pegawaiId: 'lain', pegawaiNama: 'Rina', rkAnggotaNama: 'RK Validasi' },
    { id: 'a3', name: 'Tanpa RK', code: 'AKT-03', status: 'TODO', pegawaiId: 'lain', pegawaiNama: 'Rina', rkAnggotaNama: null },
  ],
  rkAnggota: [{ id: 'ra1', name: 'RK Entri', code: 'RKA-01' }],
  rkKetua: [{ id: 'rk1', name: 'RK Tim', code: 'RKK-01' }],
  tim: [{ id: 't1', name: 'Tim Harga & Inflasi' }],
  pegawai: [{ id: 'pg1', namaLengkap: 'Rina', nip: '1990', jabatan: 'Statistisi' }],
};

const groupsFor = (role: string, isKetuaTim = false) =>
  buildSearchTargetGroups(RESULTS, { pegawaiId: 'saya', navGroups: buildNavGroups(role, isKetuaTim) });
const kinds = (role: string, isKetuaTim = false) => groupsFor(role, isKetuaTim).map((group) => group.kind);
const hrefOf = (role: string, id: string) =>
  groupsFor(role).flatMap((group) => group.targets).find((target) => target.id === id)?.href;

describe('buildSearchTargetGroups', () => {
  it('tanpa hasil mengembalikan daftar kosong', () => {
    expect(buildSearchTargetGroups(null, { navGroups: buildNavGroups('KEPALA', false) })).toEqual([]);
    expect(buildSearchTargetGroups({}, { navGroups: buildNavGroups('KEPALA', false) })).toEqual([]);
  });

  it('KEPALA melihat semua jenis hasil, urut dari yang paling sering dibuka', () => {
    expect(kinds('KEPALA')).toEqual(['bahan', 'proyek', 'kegiatan', 'aktivitas', 'rkAnggota', 'rkKetua', 'tim', 'pegawai']);
  });

  it('PEGAWAI tidak ditawari Tim, RK Ketua, dan Pegawai karena halamannya tidak ada di menunya', () => {
    expect(kinds('PEGAWAI')).toEqual(['bahan', 'proyek', 'kegiatan', 'aktivitas', 'rkAnggota']);
  });

  it('ketua tim ditawari Tim dan RK Ketua, tetapi bukan Pegawai', () => {
    expect(kinds('PEGAWAI', true)).toEqual(['bahan', 'proyek', 'kegiatan', 'aktivitas', 'rkAnggota', 'rkKetua', 'tim']);
  });

  it('setiap hasil membuka halaman yang tepat dengan kueri terisi', () => {
    expect(hrefOf('KEPALA', 'proyek:p1')).toBe('/proyek/p1');
    expect(hrefOf('KEPALA', 'kegiatan:k1')).toBe('/kegiatan?q=Pencacahan');
    expect(hrefOf('KEPALA', 'rkAnggota:ra1')).toBe('/rk-anggota?q=RK%20Entri');
    expect(hrefOf('KEPALA', 'rkKetua:rk1')).toBe('/rk-ketua?q=RK%20Tim');
    expect(hrefOf('KEPALA', 'tim:t1')).toBe('/tim?q=Tim%20Harga%20%26%20Inflasi');
    expect(hrefOf('KEPALA', 'pegawai:pg1')).toBe('/pegawai/pg1');
  });

  it('aktivitas sendiri dibuka di Aktivitas Saya; milik anggota lain lewat RK Anggota-nya', () => {
    const aktivitas = groupsFor('KEPALA').find((group) => group.kind === 'aktivitas')!.targets;
    expect(aktivitas.map((t) => [t.id, t.href, t.hint])).toEqual([
      ['aktivitas:a1', '/task?q=Entri%20data', undefined],
      ['aktivitas:a2', '/rk-anggota?q=RK%20Validasi', 'Rina'],
    ]);
  });

  it('nama yang melebihi batas pencarian daftar dipotong tanpa merusak emoji', () => {
    const href = (name: string) =>
      buildSearchTargetGroups({ kegiatan: [{ id: 'k', name, code: 'KEG-01' }] }, { navGroups: buildNavGroups('KEPALA', false) })[0].targets[0].href;
    expect(href('a'.repeat(120))).toBe(`/kegiatan?q=${'a'.repeat(100)}`);
    expect(href(`${'a'.repeat(99)}😀b`)).toBe(`/kegiatan?q=${'a'.repeat(99)}`);
  });

  it('bahan bertautan dibuka di tab baru', () => {
    const [bahan] = groupsFor('PEGAWAI')[0].targets;
    expect(bahan).toMatchObject({ href: 'https://contoh.test/p', external: true, hint: 'Buka tautan' });
  });
});
