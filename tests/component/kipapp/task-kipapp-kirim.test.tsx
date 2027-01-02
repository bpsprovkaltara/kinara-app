import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { KipappRencanaAktivitas } from '@/application/services/kipapp/kipapp-kirim-service';
import type { KipappDeliverySummary } from '@/core/services/kipapp-kirim';
import type { KipappExtensionConfig } from '@/shared/config/kipapp-extension';
import { FakeKipappBridge } from '@/shared/kipapp-bridge/fake-bridge';
import { KipappBridgeProvider } from '@/presentation/providers/kipapp-bridge-provider';

const PEGAWAI = { id: 'peg-1', nip: '199001012015011001', nipBps: '340000001', namaLengkap: 'Pegawai Uji', role: 'PEGAWAI' };
mock.module('next-auth/react', () => ({
  useSession: () => ({ status: 'authenticated', data: { user: { id: 'user-1', pegawai: PEGAWAI } } }),
}));
const { default: TaskPage } = await import('@/app/(dashboard)/task/page');

const CONFIG: KipappExtensionConfig = {
  extensionId: 'test-ext-id',
  installUrl: 'https://chromewebstore.google.com/detail/test-ext-id',
  minExtensionVersion: '0.2.0',
  kipappUrl: 'https://kipapp.bps.go.id',
  devFixtureMode: false,
};
const PROFILE = { kipappPegawaiId: null, nip: null, nipBps: '340000001', nama: 'Pegawai Uji', jabatan: null, unitKerja: null };
const SKP = 'skp-4';

const delivery = (extra: Partial<KipappDeliverySummary> = {}): KipappDeliverySummary => ({
  eligible: true, ineligibilityReason: null, status: 'belum_dikirim', siapKirim: true, bisaDitandai: true,
  isian: { capaian: null, progres: 100, masukCapaianSkp: true }, hasLocalOnlyEvidence: false, hasUncheckedEvidence: false,
  dikirimDinilai: false, triwulan: [], ...extra,
});
const tugas = (id: string, name: string, kipappDelivery: KipappDeliverySummary) => ({
  id, name, code: `AKT-${id}`, status: 'DONE', statusTautan: 'TERTAUT', pegawaiId: PEGAWAI.id,
  rkAnggota: { id: 'rk-tim', name: 'RK tim', pegawaiId: PEGAWAI.id },
  startDate: '2026-11-02', dueDate: '2026-11-05', kipappDelivery,
});
const rencana = (aktivitasId: string, nama: string, extra: Partial<KipappRencanaAktivitas> = {}): KipappRencanaAktivitas => ({
  aktivitasId, nama, alasan: null, hasLocalOnlyEvidence: false, hasUncheckedEvidence: false, triwulanTanpaRk: [], adaBelumPasti: false, resi: [],
  segmen: [{
    tahun: 2026, triwulan: 4, segmentStart: '2026-11-02', segmentEnd: '2026-11-05', action: 'create', externalId: null,
    payloadHash: 'hash', rkSkpId: 'rk-skp-1', rkNama: 'RK uji', kipappSkpId: SKP, kipappRkId: 'rk-1',
    kegiatan: nama, capaian: nama, progres: 100, masukCapaianSkp: true, dataDukung: null,
  }],
  ...extra,
});

const originalFetch = globalThis.fetch;
let tasks: unknown[];
let plan: KipappRencanaAktivitas[];
let writes: Array<{ method: string; path: string; body: any }>;
let bridge: FakeKipappBridge;

beforeEach(() => {
  tasks = [tugas('a1', 'Rapat evaluasi', delivery())];
  plan = [rencana('a1', 'Rapat evaluasi')];
  writes = [];
  bridge = new FakeKipappBridge({ activeProfile: PROFILE });
  globalThis.fetch = mock(async (input: string, init?: RequestInit) => {
    const url = new URL(input, 'http://localhost');
    const path = url.pathname.replace('/api/v1', '');
    const method = init?.method ?? 'GET';
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    if (method !== 'GET') writes.push({ method, path, body });
    let data: unknown = [];
    if (path.endsWith('/kirim/prepare')) {
      data = { aktivitas: plan.filter((item) => body.aktivitasIds.includes(item.aktivitasId)), externalIdKinara: [] };
    } else if (path.endsWith('/rk-skp') && method === 'GET') {
      data = {
        jenis: 'PASANGAN',
        triwulan: [{
          tahun: 2026, triwulan: 4, dipilihId: null,
          pilihan: [
            { id: 'rk-skp-1', nama: 'RK uji', jenis: 'UTAMA', namaTim: 'Tim', disarankan: true },
            { id: 'rk-skp-2', nama: 'RK lain', jenis: 'UTAMA', namaTim: 'Tim', disarankan: false },
          ],
        }],
      };
    } else if (path === '/aktivitas' && method === 'GET') data = tasks;
    else if (method !== 'GET') data = {};
    return new Response(JSON.stringify({ success: true, data, total: Array.isArray(data) ? data.length : 0 }), {
      headers: { 'content-type': 'application/json' },
    });
  }) as unknown as typeof fetch;
});
afterEach(() => {
  globalThis.fetch = originalFetch;
});

function renderPage() {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <KipappBridgeProvider bridge={bridge} config={CONFIG} browserSupport={{ supported: true }}>
        <TaskPage />
      </KipappBridgeProvider>
    </QueryClientProvider>,
  );
}
async function klik(name: string | RegExp) {
  const tombol = await screen.findByRole('button', { name });
  await waitFor(() => expect((tombol as HTMLButtonElement).disabled).toBe(false));
  await act(async () => { fireEvent.click(tombol); });
}
const resi = () => writes.filter((item) => item.path.endsWith('/kirim/receipt'));

describe('/task: Kirim Pelaksanaan ke KIPAPP', () => {
  it('menampilkan status, alasan, dan hanya tombol yang berlaku untuk tiap aktivitas', async () => {
    tasks = [
      tugas('a1', 'Rapat evaluasi', delivery({ hasUncheckedEvidence: true })),
      tugas('a2', 'Sudah ada', delivery({ status: 'terkirim' })),
      tugas('a3', 'Tidak pasti', delivery({ status: 'perlu_dicek' })),
      tugas('a4', 'Belum ditandai', delivery({ eligible: false, status: null, siapKirim: false })),
      tugas('a5', 'Tanpa RK', delivery({ eligible: false, ineligibilityReason: 'Pilih RK di SKP dulu.' })),
    ];
    renderPage();
    expect(await screen.findByRole('button', { name: 'Kirim Rapat evaluasi ke KIPAPP' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Periksa Tidak pasti ke KIPAPP' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Tandai Belum ditandai siap kirim' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Sudah ada ke KIPAPP/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Tanpa RK ke KIPAPP/ })).toBeNull();
    expect(screen.getByText('Tersimpan di KIPAPP, belum dikirim untuk dinilai.')).toBeTruthy();
    expect(screen.getByText('Pilih RK di SKP dulu.')).toBeTruthy();
    expect(screen.getByText('Bukti belum diperiksa')).toBeTruthy();
  });

  it('tanda siap kirim cukup satu klik', async () => {
    tasks = [tugas('a4', 'Belum ditandai', delivery({ eligible: false, status: null, siapKirim: false }))];
    renderPage();
    await klik('Tandai Belum ditandai siap kirim');
    await waitFor(() =>
      expect(writes).toEqual([{ method: 'PATCH', path: '/aktivitas/a4/isian-kirim', body: { siapKirim: true } }]),
    );
  });

  it('tanpa peringatan langsung terkirim, mencatat resi, dan menampilkan hasilnya', async () => {
    renderPage();
    await klik('Kirim Rapat evaluasi ke KIPAPP');
    expect(await screen.findByText('1 berhasil, 0 gagal.')).toBeTruthy();
    expect(bridge.pelaksanaan.get(SKP)).toHaveLength(1);
    expect(resi().map((item) => item.body.hasil)).toEqual(['terkirim']);
  });

  it('peringatan muncul sebelum ada yang tertulis, dan Batal tidak mengirim apa pun', async () => {
    plan = [rencana('a1', 'Rapat evaluasi', { hasUncheckedEvidence: true })];
    renderPage();
    await klik('Kirim Rapat evaluasi ke KIPAPP');
    const dialog = await screen.findByRole('dialog', { name: 'Periksa sebelum mengirim' });
    expect(within(dialog).getByText('Bukti dukung belum diperiksa ketua.')).toBeTruthy();
    expect(bridge.pelaksanaan.get(SKP)).toBeUndefined();

    await klik('Batal');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(resi()).toEqual([]);

    await klik('Kirim Rapat evaluasi ke KIPAPP');
    await klik('Tetap kirim 1 Pelaksanaan');
    expect(await screen.findByText('1 berhasil, 0 gagal.')).toBeTruthy();
  });

  it('kirim semua melanjutkan antrean saat satu gagal, lalu hanya yang gagal diperiksa ulang', async () => {
    tasks = [tugas('a1', 'Rapat evaluasi', delivery()), tugas('a2', 'Entri data', delivery())];
    plan = [rencana('a1', 'Rapat evaluasi'), rencana('a2', 'Entri data')];
    bridge.failNextWrite('INVALID_REQUEST', 'Ditolak KIPAPP.');
    renderPage();
    await klik('Kirim semua yang siap dikirim');
    expect(await screen.findByText('1 berhasil, 1 gagal.')).toBeTruthy();
    expect(screen.getByText('Ditolak KIPAPP.')).toBeTruthy();

    await klik('Periksa yang gagal');
    expect(await screen.findByText('1 berhasil, 0 gagal.')).toBeTruthy();
    expect(writes.filter((item) => item.path.endsWith('/prepare')).map((item) => item.body.aktivitasIds)).toEqual([
      ['a1', 'a2'],
      ['a1'],
    ]);
  });

  it('akun KIPAPP milik orang lain: tidak ada yang dibaca atau dikirim', async () => {
    bridge.setActiveProfile({ ...PROFILE, nipBps: '340000002', nama: 'Orang Lain' });
    renderPage();
    await klik('Kirim Rapat evaluasi ke KIPAPP');
    expect(await screen.findByRole('dialog', { name: 'Tidak dapat mengirim' })).toBeTruthy();
    expect(writes).toEqual([]);
  });

  it('hapus juga di KIPAPP: gagal di sana berarti aktivitas di Kinara tidak dihapus', async () => {
    tasks = [tugas('a1', 'Rapat evaluasi', delivery({ status: 'terkirim' }))];
    plan = [rencana('a1', 'Rapat evaluasi', {
      segmen: [],
      resi: [{ id: 'resi-1', tahun: 2026, triwulan: 4, kipappSkpId: SKP, externalId: 'keg-1', tidakTerpakai: false, dikirimDinilai: false }],
    })];
    bridge.failNextWrite('LOCKED', 'SKP terkunci.');
    renderPage();
    await klik(/^Hapus/);
    await klik('Hapus di Kinara dan KIPAPP');
    expect((await screen.findByRole('alert')).textContent).toContain('SKP terkunci. Aktivitas di Kinara belum dihapus.');
    expect(writes.filter((item) => item.method === 'DELETE')).toEqual([]);

    await klik('Hapus di Kinara dan KIPAPP');
    await waitFor(() =>
      expect(writes.filter((item) => item.method === 'DELETE').map((item) => item.path)).toEqual([
        '/integrations/kipapp/kirim/receipt/resi-1',
        '/aktivitas/a1',
      ]),
    );
  });

  it('kiriman yang belum pasti tidak bisa dianggap terhapus di KIPAPP', async () => {
    tasks = [tugas('a1', 'Rapat evaluasi', delivery({ status: 'perlu_dicek' }))];
    renderPage();
    await klik(/^Hapus/);
    const hapus = (await screen.findByRole('button', { name: 'Hapus di Kinara dan KIPAPP' })) as HTMLButtonElement;
    expect(hapus.disabled).toBe(true);
    expect(screen.getByText(/Tekan Periksa di daftar dulu/)).toBeTruthy();
  });

  it.each([[true, true], [false, false]])(
    'aktivitas terkirim dengan tanda siap kirim %p: kotaknya terkunci %p',
    async (siapKirim, terkunci) => {
      tasks = [tugas('a1', 'Rapat evaluasi', delivery({ status: 'perlu_kirim_ulang', siapKirim }))];
      renderPage();
      await klik('Isian kirim Rapat evaluasi');
      const kotak = (await screen.findByRole('checkbox', { name: /Siap kirim/ })) as HTMLButtonElement;
      expect(kotak.disabled).toBe(terkunci);
    },
  );

  it('isian menyimpan RK yang disarankan hanya sesudah Simpan, dan capaian bawaan tetap mengikuti judul', async () => {
    renderPage();
    await klik('Isian kirim Rapat evaluasi');
    const pilihRk = (await screen.findByLabelText('RK di SKP triwulan IV 2026')) as HTMLSelectElement;
    expect(pilihRk.value).toBe('rk-skp-1');
    expect(writes).toEqual([]);
    fireEvent.change(screen.getByLabelText('Progres (%)'), { target: { value: '60' } });
    await klik('Simpan');
    await waitFor(() => expect(writes).toHaveLength(2));
    expect(writes).toEqual([
      { method: 'PATCH', path: '/aktivitas/a1/rk-skp', body: { tahun: 2026, triwulan: 4, rkSkpId: 'rk-skp-1' } },
      { method: 'PATCH', path: '/aktivitas/a1/isian-kirim', body: { capaian: null, progres: 60, masukCapaianSkp: true } },
    ]);
  });
});
