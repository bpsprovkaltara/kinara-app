import { describe, expect, it } from 'bun:test';
import { kegiatanListQuery, readKegiatanListState } from '@/presentation/components/kegiatan/kegiatan-list-state';

const read = (query: string) => readKegiatanListState(new URLSearchParams(query));

describe('posisi daftar Kegiatan di URL', () => {
  it('kembali sama setelah ditulis lalu dibaca', () => {
    const state = { search: 'harga & jasa', proyekId: 'proyek-1', page: 3 };
    expect(kegiatanListQuery(state)).toBe('?q=harga+%26+jasa&proyek=proyek-1&halaman=3');
    expect(read(kegiatanListQuery(state))).toEqual(state);
  });

  it('tidak menulis apa pun untuk posisi bawaan', () => {
    expect(kegiatanListQuery({ search: '', proyekId: '', page: 1 })).toBe('');
    expect(readKegiatanListState(null)).toEqual({ search: '', proyekId: '', page: 1 });
  });

  it.each(['halaman=0', 'halaman=-2', 'halaman=1.5', 'halaman=abc', 'halaman='])('menganggap %s halaman 1', (query) => {
    expect(read(query).page).toBe(1);
  });
});
