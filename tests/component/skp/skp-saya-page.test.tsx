import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { KipappExtensionConfig } from '@/shared/config/kipapp-extension';
import { FakeKipappBridge } from '@/shared/kipapp-bridge/fake-bridge';
import type { FetchOwnSkpParams, KipappBridgeResponse, FetchOwnSkpResponseData } from '@/shared/kipapp-bridge/protocol';
import { KipappBridgeProvider } from '@/presentation/providers/kipapp-bridge-provider';

const PEGAWAI = { id: 'peg-1', nip: '199001012015011001', nipBps: '340000001', namaLengkap: 'Pegawai Uji', role: 'PEGAWAI' };
mock.module('next-auth/react', () => ({
  useSession: () => ({ status: 'authenticated', data: { user: { id: 'user-1', pegawai: PEGAWAI } } }),
}));
const { default: SkpSayaPage } = await import('@/app/(dashboard)/skp/page');

const CONFIG: KipappExtensionConfig = {
  extensionId: 'test-ext-id',
  installUrl: 'https://chromewebstore.google.com/detail/test-ext-id',
  minExtensionVersion: '0.2.0',
  kipappUrl: 'https://kipapp.bps.go.id',
  devFixtureMode: false,
};
const PROFILE = { kipappPegawaiId: null, nip: null, nipBps: '340000001', nama: null, jabatan: null, unitKerja: null };
// Tahun lalu, agar triwulan bawaan selalu IV dan tes tidak bergantung pada tanggal hari ini.
const TAHUN = new Date().getFullYear() - 1;
const SKP = [
  {
    id: 's4', kipappSkpId: 'kipapp-s4', triwulan: 4, status: 'Sedang dibuat', syncedAt: '2026-12-31T01:00:00.000Z',
    rk: [
      { id: 'r1', kipappRkId: 'kipapp-r1', rkTim: null, jumlahBuktiDukung: 2, jenis: 'UTAMA', nama: 'Mengolah data survei', rkAtasan: 'RK atasan', namaTim: 'Tim Dua', jumlahCapaian: 0, iki: [{ id: 'i1', teks: 'Tabulasi 4 dokumen' }] },
      { id: 'r2', kipappRkId: 'kipapp-r2', rkTim: null, jumlahBuktiDukung: null, jenis: 'TAMBAHAN', nama: 'Membantu pelatihan', rkAtasan: null, namaTim: null, jumlahCapaian: null, iki: [] },
    ],
  },
];

const originalFetch = globalThis.fetch;
let stored: unknown[];
let posts: unknown[];
let getStatus: number;
let kirimDibuka: boolean;
let patches: unknown[];

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

beforeEach(() => {
  stored = [];
  posts = [];
  getStatus = 200;
  kirimDibuka = false;
  patches = [];
  globalThis.fetch = mock(async (input: string, init?: RequestInit) => {
    const url = new URL(input, 'http://localhost');
    if (url.pathname === '/api/v1/periode') {
      return json({ success: true, data: [{ id: 'p', year: TAHUN, isActive: true }] });
    }
    if (url.pathname === '/api/v1/rk-anggota') {
      return json({ success: true, data: [{ id: 'rk-tim', name: 'Mengolah data survei' }] });
    }
    if (init?.method === 'PATCH') {
      patches.push(JSON.parse(String(init.body)));
      return json({ success: true, data: null });
    }
    if (init?.method === 'POST') {
      posts.push(JSON.parse(String(init.body)));
      stored = SKP;
    } else if (getStatus !== 200) {
      return json({ error: 'Sinkron SKP belum dibuka untuk akun Anda.' }, getStatus);
    }
    return json({ success: true, data: url.searchParams.get('tahun') === String(TAHUN) || init?.method === 'POST' ? stored : [], kirimDibuka });
  }) as unknown as typeof fetch;
});
afterEach(() => {
  globalThis.fetch = originalFetch;
});

function renderPage(bridge: FakeKipappBridge) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <KipappBridgeProvider bridge={bridge} config={CONFIG} browserSupport={{ supported: true }}>
        <SkpSayaPage />
      </KipappBridgeProvider>
    </QueryClientProvider>,
  );
}
const tombol = () => screen.findByRole('button', { name: 'Sinkron SKP' }) as Promise<HTMLButtonElement>;
const klikSinkron = async () => {
  await waitFor(async () => expect((await tombol()).disabled).toBe(false));
  await act(async () => {
    fireEvent.click(await tombol());
  });
};

describe('halaman SKP Saya', () => {
  it('mengambil SKP lewat ekstensi, menyimpannya, lalu menampilkan RK dan IKI per triwulan', async () => {
    const bridge = new FakeKipappBridge({ activeProfile: PROFILE });
    const fetchOwnSkp = mock(async ({ tahun }: FetchOwnSkpParams): Promise<KipappBridgeResponse<FetchOwnSkpResponseData>> => ({
      ok: true,
      data: { tahun, skp: [] },
    }));
    bridge.setFetchOwnSkpHandler(fetchOwnSkp);
    renderPage(bridge);

    expect(await screen.findByText(`Belum ada SKP ${TAHUN} di Kinara`)).toBeTruthy();
    await klikSinkron();

    expect(await screen.findByText('Mengolah data survei')).toBeTruthy();
    expect(fetchOwnSkp).toHaveBeenCalledWith({ tahun: TAHUN });
    expect(posts).toEqual([{ tahun: TAHUN, skp: [] }]);
    expect(screen.getByText('RK Utama (1)')).toBeTruthy();
    expect(screen.getByText('RK Tambahan (1)')).toBeTruthy();
    expect(screen.getByText('Tabulasi 4 dokumen')).toBeTruthy();
    expect(screen.getByText('Belum ada IKI.')).toBeTruthy();
    // 0 tetap tampil; jumlah yang tidak diketahui tidak ditulis sebagai 0.
    expect(screen.getAllByText(/^Capaian di KIPAPP/).map((node) => node.textContent)).toEqual(['Capaian di KIPAPP: 0']);
    expect(screen.getByText('Sedang dibuat')).toBeTruthy();
    expect(screen.getByText(/Terakhir disinkronkan/)).toBeTruthy();
  });

  it('memberi tahu triwulan yang SKP-nya belum ada dan mengarahkan ke KIPAPP', async () => {
    stored = SKP;
    renderPage(new FakeKipappBridge({ activeProfile: PROFILE }));
    fireEvent.mouseDown(await screen.findByRole('tab', { name: 'TW II' }), { button: 0 });
    expect(await screen.findByText(`SKP triwulan II ${TAHUN} belum ada di KIPAPP`)).toBeTruthy();
    expect(screen.getByRole('link', { name: /Buka KIPAPP/ }).getAttribute('href')).toBe(CONFIG.kipappUrl);
  });

  it('menahan sinkron bila akun KIPAPP milik orang lain atau ekstensi belum bisa membaca SKP', async () => {
    const first = renderPage(new FakeKipappBridge({ activeProfile: { ...PROFILE, nipBps: '340000002' } }));
    expect(await screen.findByText('Akun KIPAPP tidak cocok')).toBeTruthy();
    expect((await tombol()).disabled).toBe(true);
    first.unmount();

    renderPage(new FakeKipappBridge({ version: '0.2.0', activeProfile: PROFILE, capabilities: ['PING', 'GET_ACTIVE_PROFILE', 'FETCH_IMPORT_SCOPE'] }));
    expect(await screen.findByText('Ekstensi Anda belum bisa membaca SKP.')).toBeTruthy();
    expect((await tombol()).disabled).toBe(true);
    expect(posts).toEqual([]);
  });

  it('galat dari KIPAPP tampil dan tidak ada yang dikirim ke Kinara', async () => {
    const bridge = new FakeKipappBridge({ activeProfile: PROFILE });
    bridge.setFetchOwnSkpHandler(async () => ({
      ok: false,
      error: { code: 'INVALID_REQUEST', message: 'Tahun ini tidak tersedia di KIPAPP.' },
    }));
    renderPage(bridge);
    await klikSinkron();
    expect((await screen.findByRole('alert')).textContent).toBe('Tahun ini tidak tersedia di KIPAPP.');
    expect(posts).toEqual([]);
  });

  it('pegawai di luar daftar uji coba melihat penjelasan, bukan tombol', async () => {
    getStatus = 403;
    renderPage(new FakeKipappBridge({ activeProfile: PROFILE }));
    expect(await screen.findByText('SKP Saya belum dibuka')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Sinkron SKP' })).toBeNull();
  });

  const buka = async (name: string) => {
    const tombolAksi = (await screen.findByRole('button', { name })) as HTMLButtonElement;
    await waitFor(() => expect(tombolAksi.disabled).toBe(false));
    await act(async () => { fireEvent.click(tombolAksi); });
  };

  it('menampilkan yang belum lengkap tanpa menganggap jumlah yang tidak diketahui sebagai kurang', async () => {
    stored = SKP;
    renderPage(new FakeKipappBridge({ activeProfile: PROFILE }));
    const daftar = await screen.findByRole('region', { name: 'Kelengkapan SKP' });
    expect(daftar.textContent).toContain('2 dari 2 RK belum lengkap');
    expect(daftar.textContent).toContain('Mengolah data survei: belum ada capaian');
    expect(daftar.textContent).toContain('Membantu pelatihan: belum ada IKI');
    expect(daftar.textContent).not.toContain('bukti dukung,');
    // Saklar Kirim tertutup: tidak ada tombol tulis.
    expect(screen.queryByRole('button', { name: /^Tambah/ })).toBeNull();
  });

  it('membuat RK Tambahan dan IKI di KIPAPP lalu menyinkronkan ulang', async () => {
    stored = SKP;
    kirimDibuka = true;
    const bridge = new FakeKipappBridge({ activeProfile: PROFILE });
    renderPage(bridge);

    await buka('Tambah RK Tambahan');
    fireEvent.change(await screen.findByLabelText('Rencana kinerja'), { target: { value: ' Menyusun panduan ' } });
    await buka('Simpan ke KIPAPP');
    await waitFor(() => expect(posts).toHaveLength(1));
    expect(bridge.createdRk).toEqual([{ tahun: TAHUN, skpId: 'kipapp-s4', nama: 'Menyusun panduan' }]);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    await buka('Tambah IKI untuk Membantu pelatihan');
    expect(screen.getByText(/^Kuantitas:/)).toBeTruthy();
    expect(screen.getByText(/^Kualitas:/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Indikator dan targetnya'), { target: { value: 'Jumlah panduan, target 1' } });
    await buka('Simpan ke KIPAPP');
    await waitFor(() => expect(bridge.createdIki).toEqual([
      { tahun: TAHUN, skpId: 'kipapp-s4', rkId: 'kipapp-r2', teks: 'Jumlah panduan, target 1' },
    ]));
  });

  it('hasil yang belum pasti meminta pegawai memeriksa dulu dan tidak menutup form', async () => {
    stored = SKP;
    kirimDibuka = true;
    const bridge = new FakeKipappBridge({ activeProfile: PROFILE });
    bridge.failNextWrite('UNKNOWN_OUTCOME', 'mentah');
    renderPage(bridge);
    await buka('Tambah RK Tambahan');
    fireEvent.change(await screen.findByLabelText('Rencana kinerja'), { target: { value: 'Menyusun panduan' } });
    await buka('Simpan ke KIPAPP');
    expect((await screen.findByRole('alert')).textContent).toContain('Belum pasti tersimpan');
    expect(posts).toEqual([]);
  });

  it('bertanya dulu sebelum membuang teks yang belum disimpan; form kosong langsung tertutup', async () => {
    stored = SKP;
    kirimDibuka = true;
    renderPage(new FakeKipappBridge({ activeProfile: PROFILE }));
    await buka('Tambah RK Tambahan');
    await buka('Batal');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    for (const tutup of [
      () => buka('Batal'),
      async () => { fireEvent.keyDown(screen.getByLabelText('Rencana kinerja'), { key: 'Escape' }); },
    ]) {
      await buka('Tambah RK Tambahan');
      fireEvent.change(await screen.findByLabelText('Rencana kinerja'), { target: { value: 'Menyusun panduan' } });
      await tutup();
      await buka('Lanjut mengisi');
      expect((screen.getByLabelText('Rencana kinerja') as HTMLTextAreaElement).value).toBe('Menyusun panduan');
      await tutup();
      await buka('Buang');
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    }
  });

  it('pasangan RK tim hanya untuk RK Utama dan tersimpan setelah dipilih', async () => {
    stored = SKP;
    kirimDibuka = true;
    renderPage(new FakeKipappBridge({ activeProfile: PROFILE }));
    const pilih = await screen.findByLabelText('RK tim untuk Mengolah data survei');
    expect(screen.queryByLabelText('RK tim untuk Membantu pelatihan')).toBeNull();
    expect(screen.getByText('Mengolah data survei (nama sama)')).toBeTruthy();
    fireEvent.change(pilih, { target: { value: 'rk-tim' } });
    await waitFor(() => expect(patches).toEqual([{ rkSkpId: 'r1', rkAnggotaId: 'rk-tim' }]));
  });
});
