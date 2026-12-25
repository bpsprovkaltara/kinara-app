/**
 * Pencarian global: menu yang cocok dengan kueri, dan tujuan membuka hasil Bahan.
 */
import { describe, expect, it } from 'bun:test';
import { bahanTarget, matchMenuItems } from '@/presentation/components/layout/global-search-helpers';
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
