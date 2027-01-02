import { beforeEach, describe, expect, it, mock } from 'bun:test';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { mockPageApi, renderPage } from './render-page';

const proyek = { id: 'proyek-uji', code: 'PRY-01', name: 'Survei Harga' };
const kegiatan = { id: 'kegiatan-uji', proyekId: proyek.id, code: 'KEG-01', name: 'Pencacahan Pasar', proyek };
const panduan = { scope: 'UNIT', deskripsi: 'Petunjuk lapangan', filePath: 'staged/p/a.pdf', id: 'bahan-1', judul: 'Panduan Pencacahan', url: 'https://contoh.test/panduan', tags: ['panduan'] };
const kuesioner = { scope: 'UNIT', id: 'bahan-2', judul: 'Kuesioner Harga', url: null, tags: [] };

let role = 'KEPALA';
let query = '';
let links = [{ id: 'link-1', bahanId: panduan.id, bahan: panduan }];

const apiGet = mock<(path: string, params?: Record<string, string>) => Promise<unknown>>(async (path) => {
  if (path === `/kegiatan/${kegiatan.id}`) return { data: kegiatan };
  if (path === `/kegiatan/${kegiatan.id}/bahan`) return { data: links };
  if (path === '/bahan') return { data: [panduan, kuesioner, { ...kuesioner, id: 'private', scope: 'PERSONAL', judul: 'Rahasia' }] };
  if (path === '/kegiatan') return { data: [kegiatan], pagination: { total: 60, totalPages: 3 } };
  if (path === '/proyek') return { data: [proyek] };
  throw new Error(`Permintaan tidak tersedia di tes: ${path}`);
});
const apiPost = mock<(path: string, data: unknown) => Promise<unknown>>(async () => ({ data: {} }));
const apiDelete = mock<(path: string) => Promise<unknown>>(async () => ({}));

mockPageApi({ apiGet, apiPost, apiDelete });
mock.module('next-auth/react', () => ({
  useSession: () => ({ status: 'authenticated', data: { user: { pegawai: { role, unitKerja: { id: 'unit-uji' } } } } }),
}));
mock.module('next/navigation', () => ({
  useParams: () => ({ id: kegiatan.id }),
  useSearchParams: () => new URLSearchParams(query),
}));
const { default: KegiatanBahanPage } = await import('@/app/(dashboard)/kegiatan/[id]/bahan/page');
const { default: KegiatanPage } = await import('@/app/(dashboard)/kegiatan/page');

const href = (name: string) => screen.getByRole('link', { name }).getAttribute('href');

beforeEach(() => {
  role = 'KEPALA';
  query = '';
  links = [{ id: 'link-1', bahanId: panduan.id, bahan: panduan }];
  apiGet.mockClear();
  apiPost.mockClear();
  apiDelete.mockClear();
});

describe('halaman Bahan kegiatan', () => {
  it('melampirkan bahan dari library', async () => {
    renderPage(<KegiatanBahanPage />);
    expect(await screen.findByText('Panduan Pencacahan')).toBeTruthy();
    expect(screen.getByRole('heading', { name: kegiatan.name })).toBeTruthy();

    expect(apiGet).toHaveBeenCalledWith('/bahan', expect.objectContaining({ scope: 'UNIT' }));
    expect(screen.getByText(/bahan pribadi/i)).toBeTruthy();
    expect(screen.getByText('Pilih bahan unit kerja')).toBeTruthy();
    const trigger = screen.getByRole('combobox', { name: 'Lampirkan dari pustaka' });
    await act(async () => {
      fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false, pointerType: 'mouse' });
    });
    const option = await screen.findByRole('option', { name: 'Kuesioner Harga' });
    expect(screen.queryByRole('option', { name: 'Rahasia' })).toBeNull();
    await act(async () => { fireEvent.click(option); });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Lampirkan' }));
    });
    await waitFor(() => expect(apiPost).toHaveBeenCalledWith(`/kegiatan/${kegiatan.id}/bahan`, { bahanId: kuesioner.id }));
  });

  it('membuka dan melepas bahan yang terlampir', async () => {
    renderPage(<KegiatanBahanPage />);
    const lepas = await screen.findByRole('button', { name: 'Lepas bahan Panduan Pencacahan' });
    expect(href('Buka')).toBe(panduan.url);
    expect(screen.getByText('Petunjuk lapangan')).toBeTruthy();
    expect(href('Buka berkas')).toBe('/api/v1/uploads/staged/p/a.pdf');
    expect(href('Kelola pustaka')).toBe('/bahan');
    await act(async () => {
      fireEvent.click(lepas);
    });
    await waitFor(() => expect(apiDelete).toHaveBeenCalledWith(`/kegiatan/${kegiatan.id}/bahan/${panduan.id}`));
  });

  it('hanya menampilkan bahan bagi auditor', async () => {
    role = 'AUDITOR';
    renderPage(<KegiatanBahanPage />);
    expect(await screen.findByText('Panduan Pencacahan')).toBeTruthy();
    expect(href('Buka')).toBe(panduan.url);
    expect(screen.queryByRole('button', { name: 'Lampirkan' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Lepas bahan/ })).toBeNull();
  });

  it('kembali ke posisi daftar semula', async () => {
    query = 'q=pasar&proyek=proyek-uji&halaman=2&lain=x';
    renderPage(<KegiatanBahanPage />);
    await screen.findByRole('heading', { name: kegiatan.name });
    expect(href('Kembali ke Kegiatan')).toBe('/kegiatan?q=pasar&proyek=proyek-uji&halaman=2');
  });

  it('kembali ke tab Kegiatan bila dibuka dari proyek', async () => {
    query = 'dari=proyek';
    renderPage(<KegiatanBahanPage />);
    await screen.findByRole('heading', { name: kegiatan.name });
    expect(href('Kembali ke Proyek')).toBe(`/proyek/${proyek.id}?tab=kegiatan`);
    expect(href(proyek.name)).toBe(`/proyek/${proyek.id}?tab=kegiatan`);
  });

  it('memberi jalan kembali bila kegiatan tidak ditemukan', async () => {
    apiGet.mockImplementationOnce(async () => {
      throw new Error('404');
    });
    renderPage(<KegiatanBahanPage />);
    expect(await screen.findByText('Kegiatan tidak ditemukan')).toBeTruthy();
    expect(href('Kembali ke Kegiatan')).toBe('/kegiatan');
  });
});

describe('daftar Kegiatan', () => {
  it('memulihkan cari, filter, dan halaman dari URL, lalu membawanya ke tautan Bahan', async () => {
    query = 'q=pasar&proyek=proyek-uji&halaman=2';
    renderPage(<KegiatanPage />);
    await screen.findByText(kegiatan.name);
    // Debounce cari tidak mengembalikan daftar ke halaman 1.
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 350));
    });
    const calls = apiGet.mock.calls.filter(([path]) => path === '/kegiatan');
    expect(calls.map(([, params]) => params as unknown)).toEqual([{ page: 2, limit: 20, proyekId: proyek.id, search: 'pasar' }]);
    expect(href(`Bahan kegiatan ${kegiatan.name}`)).toBe('/kegiatan/kegiatan-uji/bahan?q=pasar&proyek=proyek-uji&halaman=2');
  });

  it('kembali ke halaman 1 saat kata cari diubah', async () => {
    query = 'halaman=2';
    renderPage(<KegiatanPage />);
    await screen.findByText(kegiatan.name);
    fireEvent.change(screen.getByPlaceholderText('Cari kegiatan...'), { target: { value: 'harga' } });
    await waitFor(() => {
      expect(apiGet.mock.calls.at(-1)).toEqual(['/kegiatan', { page: 1, limit: 20, search: 'harga' }] as never);
    }, { timeout: 2000 });
  });
});
