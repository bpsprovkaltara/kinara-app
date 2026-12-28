/**
 * Kotak cari global di kiri topbar: menu, hasil data, navigasi papan ketik,
 * dan pintasan `/`.
 */
import { beforeEach, describe, expect, it, mock } from 'bun:test';
import { act, fireEvent, screen } from '@testing-library/react';
import { buildNavGroups } from '@/presentation/components/layout/navigation';
import { mockPageApi, renderPage } from '../pages/render-page';

const push = mock();
const apiGet = mock(async (path: string, params?: Record<string, string>) => {
  if (path !== '/search') throw new Error(`Permintaan tidak tersedia di tes: ${path}`);
  if (params?.q === 'gagal') throw new Error('server mati');
  return {
    data: {
      proyek: [{ id: 'p1', name: 'Survei Harga Konsumen', code: 'PRY-01' }],
      kegiatan: [],
      aktivitas: [
        { id: 'a1', name: 'Entri data harga', code: 'AKT-01', status: 'TODO', pegawaiId: 'saya', pegawaiNama: 'Saya', rkAnggotaNama: 'RK Harga' },
      ],
      pegawai: [{ id: 'pg1', namaLengkap: 'Hartono', nip: '1990', jabatan: 'Statistisi' }],
      bahan: [],
      rkAnggota: [],
      rkKetua: [],
      tim: [],
    },
  };
});

mockPageApi({ apiGet });
mock.module('next/navigation', () => ({ useRouter: () => ({ push }) }));
mock.module('next-auth/react', () => ({ useSession: () => ({ data: { user: { pegawai: { id: 'saya', role: 'PEGAWAI' } } } }) }));
const { GlobalSearch } = await import('@/presentation/components/layout/global-search');

const input = () => screen.getByRole('combobox') as HTMLInputElement;
const type = (value: string) => fireEvent.change(input(), { target: { value } });

beforeEach(() => {
  push.mockClear();
  apiGet.mockClear();
});

describe('GlobalSearch', () => {
  it('kueri satu huruf hanya mencari menu tanpa memanggil API', async () => {
    renderPage(<GlobalSearch navGroups={buildNavGroups('PEGAWAI', false)} />);
    type('b');
    expect(await screen.findByRole('option', { name: /Bahan/ })).toBeTruthy();
    await act(() => new Promise((r) => setTimeout(r, 400)));
    expect(apiGet).not.toHaveBeenCalled();
  });

  it('menampilkan hasil data yang boleh dibuka peran ini dan membukanya dengan Enter', async () => {
    renderPage(<GlobalSearch navGroups={buildNavGroups('PEGAWAI', false)} />);
    type('harga');

    expect(await screen.findByRole('option', { name: /Survei Harga Konsumen/ })).toBeTruthy();
    expect(screen.getByRole('option', { name: /Entri data harga/ })).toBeTruthy();
    // Halaman Pegawai tidak ada di menu PEGAWAI, jadi hasilnya tidak ditawarkan.
    expect(screen.queryByRole('option', { name: /Hartono/ })).toBeNull();
    expect(apiGet).toHaveBeenCalledWith('/search', { q: 'harga' });

    fireEvent.keyDown(input(), { key: 'Enter' });
    expect(push).toHaveBeenCalledWith('/proyek/p1');
    expect(input().value).toBe('');
  });

  it('panah bawah memilih hasil berikutnya', async () => {
    renderPage(<GlobalSearch navGroups={buildNavGroups('PEGAWAI', false)} />);
    type('harga');
    await screen.findByRole('option', { name: /Entri data harga/ });

    fireEvent.keyDown(input(), { key: 'ArrowDown' });
    fireEvent.keyDown(input(), { key: 'Enter' });
    expect(push).toHaveBeenCalledWith('/task?q=Entri%20data%20harga');
  });

  it('memberi tahu bila pencarian gagal', async () => {
    renderPage(<GlobalSearch navGroups={[]} />);
    type('gagal');
    expect(await screen.findByText('Pencarian gagal. Coba lagi sebentar.')).toBeTruthy();
  });

  it('tombol / memfokuskan kotak cari, kecuali saat sedang mengetik di kolom lain', () => {
    renderPage(
      <>
        <input aria-label="kolom lain" />
        <GlobalSearch navGroups={[]} />
      </>,
    );
    const other = screen.getByLabelText('kolom lain');
    other.focus();
    fireEvent.keyDown(other, { key: '/' });
    expect(document.activeElement).toBe(other);

    fireEvent.keyDown(document.body, { key: '/' });
    expect(document.activeElement).toBe(input());
  });
});
