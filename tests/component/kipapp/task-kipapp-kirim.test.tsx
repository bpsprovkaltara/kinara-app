import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';
import { toLocalIsoDate } from '@/shared/utils/pwa';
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
mock.module('@/presentation/components/shared/date-field', () => ({
  DateField: ({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) => (
    <input aria-label={label} value={value} onChange={(event) => onChange(event.target.value)} />
  ),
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
const kegiatanId = '11111111-1111-4111-8111-111111111111';
const rkAnggotaId = '22222222-2222-4222-8222-222222222222';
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
let summaries: KipappDeliverySummary[];
let tasks: unknown[];
let total: number | undefined;
let receiptError: number | undefined;
let plan: KipappRencanaAktivitas[];
let writes: Array<{ method: string; path: string; body: any }>;
let bridge: FakeKipappBridge;
let rkTim: unknown[];
let daftar: Array<string | null>;

beforeEach(() => {
  total = undefined;
  receiptError = undefined;
  tasks = [tugas('a1', 'Rapat evaluasi', delivery())];
  plan = [rencana('a1', 'Rapat evaluasi')];
  summaries = [];
  writes = [];
  daftar = [];
  rkTim = [{ id: 'rka-1', code: 'RKA-1', name: 'RK uji', anggota: [] }];
  bridge = new FakeKipappBridge({ activeProfile: PROFILE });
  globalThis.fetch = mock(async (input: string, init?: RequestInit) => {
    const url = new URL(input, 'http://localhost');
    const path = url.pathname.replace('/api/v1', '');
    const method = init?.method ?? 'GET';
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    if (method !== 'GET') writes.push({ method, path, body });
    if (receiptError && path.endsWith('/kirim/receipt')) {
      return Response.json({ error: 'Gagal mencatat' }, { status: receiptError });
    }
    let data: unknown = [];
    if (path === '/integrations/kipapp/skp') {
      return Response.json({ success: true, kirimDibuka: true, data: [
        { triwulan: 4, rk: [{ id: 'rk-4', nama: 'Rapat', jenis: 'UTAMA' }] },
      ] });
    }
    if (path === '/aktivitas' && method === 'POST') data = { id: 'baru' };
    else if (path.endsWith('/isian-kirim')) data = summaries.shift() ?? delivery();
    else if (path.endsWith('/kirim/prepare')) {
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
    } else if (path === '/kegiatan') data = [{ id: kegiatanId, code: 'K1', name: 'Survei' }];
    else if (path === `/kegiatan/${kegiatanId}/rk-anggota`) data = [{ id: 'join', rkAnggotaId }];
    else if (path === '/rk-anggota') data = rkTim;
    else if (path === '/aktivitas' && method === 'GET') {
      daftar.push(url.searchParams.get('statusTautan'));
      if (total) return Response.json({ success: true, data: tasks, total });
      data = tasks;
    }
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
    expect(screen.getByRole('button', { name: 'Kirim Belum ditandai ke KIPAPP' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Sudah ada ke KIPAPP/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Tanpa RK ke KIPAPP/ })).toBeNull();
    expect(screen.getByText('Tersimpan di KIPAPP, belum dikirim untuk dinilai.')).toBeTruthy();
    expect(screen.getByText('Pilih RK di SKP dulu.')).toBeTruthy();
    expect(screen.getByText('Bukti belum diperiksa')).toBeTruthy();
  });

  it('tanpa dukungan Kirim, tanda siap kirim cukup satu klik', async () => {
    bridge = new FakeKipappBridge({ activeProfile: PROFILE, capabilities: [] });
    tasks = [tugas('a4', 'Belum ditandai', delivery({ eligible: false, status: null, siapKirim: false }))];
    renderPage();
    await klik('Tandai Belum ditandai siap kirim');
    await waitFor(() =>
      expect(writes).toEqual([{ method: 'PATCH', path: '/aktivitas/a4/isian-kirim', body: { siapKirim: true } }]),
    );
  });

  it('catat saja menautkan RK sesuai tenggat setelah aktivitas tersimpan', async () => {
    renderPage();
    await klik('Tambah Aktivitas');
    const dialog = within(await screen.findByRole('dialog', { name: 'Tambah Aktivitas' }));
    fireEvent.change(dialog.getByLabelText('Tenggat'), { target: { value: '2026-11-02' } });
    expect(dialog.queryByLabelText('RK di SKP (opsional)')).toBeNull();
    fireEvent.click(dialog.getByRole('checkbox', { name: /catat saja/ }));
    fireEvent.change(await dialog.findByLabelText('RK di SKP (opsional)'), { target: { value: 'rk-4' } });
    fireEvent.change(dialog.getByPlaceholderText('Nama aktivitas'), { target: { value: 'Rapat' } });
    await klik('Simpan');
    await waitFor(() => expect(writes).toHaveLength(2));
    expect(writes[0]).toMatchObject({ method: 'POST', path: '/aktivitas', body: { name: 'Rapat', dueDate: '2026-11-02' } });
    expect(writes[0].body.kegiatanId).toBeUndefined();
    expect(writes[0].body.rkSkp).toBeUndefined();
    expect(writes[1]).toEqual({ method: 'PATCH', path: '/aktivitas/baru/rk-skp', body: { tahun: 2026, triwulan: 4, rkSkpId: 'rk-4' } });
    // Halaman berpindah ke tab tempat catatan itu berada, supaya tidak terlihat hilang.
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Tertaut RK SKP' }).getAttribute('aria-pressed')).toBe('true'),
    );
  });

  it('pegawai tanpa RK tim: form langsung mode catatan, tanpa baris cepat yang menuntut RK tim', async () => {
    rkTim = [];
    renderPage();
    await waitFor(() => expect(screen.queryByPlaceholderText('Ketik aktivitas baru…')).toBeNull());
    await klik('Tambah Aktivitas');
    const dialog = within(await screen.findByRole('dialog', { name: 'Tambah Aktivitas' }));
    expect(dialog.getByRole('checkbox', { name: /catat saja/ }).getAttribute('aria-checked')).toBe('true');
    expect((dialog.getByLabelText('Tenggat') as HTMLInputElement).value).toBe(toLocalIsoDate(new Date()));
  });

  it('pegawai tanpa RK tim: semua catatannya langsung tampil, dan tetap di sana sesudah mencatat', async () => {
    rkTim = [];
    renderPage();
    const semua = await screen.findByRole('button', { name: 'Semua catatan' });
    expect(semua.getAttribute('aria-pressed')).toBe('true');
    await waitFor(() => expect(daftar.at(-1)).toBe('BELUM_TERTAUT,TERTAUT_RK_SKP,PERLU_TAUTAN_ULANG'));
    await klik('Tambah Aktivitas');
    const dialog = within(await screen.findByRole('dialog', { name: 'Tambah Aktivitas' }));
    fireEvent.change(dialog.getByPlaceholderText('Nama aktivitas'), { target: { value: 'Rapat' } });
    await klik('Simpan');
    await waitFor(() => expect(writes).toHaveLength(1));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByRole('button', { name: 'Semua catatan' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('pegawai dengan RK tim: form dan baris cepat seperti biasa', async () => {
    renderPage();
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 50)); });
    expect(await screen.findByPlaceholderText('Ketik aktivitas baru…')).toBeTruthy();
    await klik('Tambah Aktivitas');
    const dialog = within(await screen.findByRole('dialog', { name: 'Tambah Aktivitas' }));
    expect(dialog.getByRole('checkbox', { name: /catat saja/ }).getAttribute('aria-checked')).toBe('false');
  });

  it('catat saja memakai tenggat hari ini dan berpindah ke tab Belum tertaut', async () => {
    renderPage();
    await klik('Tambah Aktivitas');
    const dialog = within(await screen.findByRole('dialog', { name: 'Tambah Aktivitas' }));
    const tenggat = dialog.getByLabelText('Tenggat') as HTMLInputElement;
    const catatSaja = dialog.getByRole('checkbox', { name: /catat saja/ });
    fireEvent.click(catatSaja);
    await waitFor(() => expect(tenggat.value).toBe(toLocalIsoDate(new Date())));
    fireEvent.click(catatSaja);
    await waitFor(() => expect(tenggat.value).toBe(''));
    fireEvent.click(catatSaja);
    fireEvent.change(dialog.getByPlaceholderText('Nama aktivitas'), { target: { value: 'Rapat' } });
    await klik('Simpan');
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Belum tertaut' }).getAttribute('aria-pressed')).toBe('true'),
    );
    expect(writes).toHaveLength(1);
  });

  const belumSiap = () => tugas('a1', 'Rapat evaluasi', delivery({ eligible: false, status: null, siapKirim: false }));

  it('mengirim kegiatan bersama RK tim yang dipilih', async () => {
    rkTim = [{ id: rkAnggotaId, code: 'RKA-1', name: 'RK uji', anggota: [] }];
    renderPage();
    await klik('Tambah Aktivitas');
    const dialog = within(await screen.findByRole('dialog', { name: 'Tambah Aktivitas' }));
    fireEvent.keyDown(dialog.getByLabelText(/Kegiatan/), { key: 'Enter' });
    fireEvent.click(await screen.findByRole('option', { name: /Survei/ }));
    await dialog.findByLabelText('RK Anggota');
    fireEvent.change(dialog.getByPlaceholderText('Nama aktivitas'), { target: { value: 'Rapat' } });
    await klik('Simpan');
    await waitFor(() => expect(writes[0]?.body).toMatchObject({ kegiatanId, rkAnggotaId }));
  });

  it('login hanya memulihkan akun, Coba lagi memeriksa akun lalu menandai dan mengirim sekali', async () => {
    tasks = [belumSiap()];
    bridge.setUnauthenticatedKipapp();
    const open = window.open;
    const login = mock(() => ({ close: mock() }));
    window.open = login as unknown as typeof window.open;
    try {
      renderPage();
      await klik('Kirim Rapat evaluasi ke KIPAPP');
      expect(writes).toEqual([]);
      fireEvent.click(await screen.findByRole('link', { name: 'Buka & Login KIPAPP' }));
      expect(login).toHaveBeenCalledWith(CONFIG.kipappUrl, '_blank');
      bridge.setActiveProfile(PROFILE);
      fireEvent.focus(window);
      expect(await screen.findByText('Akun KIPAPP terverifikasi')).toBeTruthy();
      expect(writes).toEqual([]);
      expect(bridge.pelaksanaan.size).toBe(0);
      bridge.setActiveProfile({ ...PROFILE, nipBps: '340000002' });
      await klik('Coba lagi');
      expect(await screen.findByText('Akun KIPAPP tidak cocok')).toBeTruthy();
      expect(writes).toEqual([]);
      bridge.setActiveProfile(PROFILE);
      await klik('Coba lagi');
      expect(await screen.findByText('1 berhasil, 0 gagal.')).toBeTruthy();
      expect(writes.map((item) => item.path)).toEqual([
        '/aktivitas/a1/isian-kirim', '/integrations/kipapp/kirim/prepare', '/integrations/kipapp/kirim/receipt',
      ]);
      expect(writes[0].body).toEqual({ siapKirim: true });
      expect(bridge.pelaksanaan.get(SKP)).toHaveLength(1);
    } finally {
      window.open = open;
    }
  });

  it('menjelaskan batas halaman pada kirim massal', async () => {
    total = 21;
    renderPage();
    expect(await screen.findByRole('button', { name: /Kirim semua yang siap dikirim di halaman ini/ })).toBeTruthy();
  });

  it.each([401, 500])('menjelaskan pengiriman berhenti saat resi gagal dengan %i', async (status) => {
    receiptError = status;
    renderPage();
    await klik('Kirim Rapat evaluasi ke KIPAPP');
    expect(await screen.findByText(status === 401 ? /masuk lagi ke Kinara/i : /agar tidak ada kiriman ganda/i)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Periksa lagi' })).toBeNull();
  });

  it.each(['Pasang Ekstensi', 'Perbarui Ekstensi'])('menampilkan tautan %s sebagai pengganti login', async (label) => {
    if (label === 'Pasang Ekstensi') bridge.setUnavailable();
    else bridge = new FakeKipappBridge({ version: '0.1.0' });
    renderPage();
    await klik('Kirim Rapat evaluasi ke KIPAPP');
    const link = await screen.findByRole('link', { name: new RegExp(label) });
    expect(link.getAttribute('href')).toBe(CONFIG.installUrl);
    expect(screen.queryByRole('link', { name: /Buka.*KIPAPP/ })).toBeNull();
    expect(writes).toEqual([]);
  });

  it('klik ganda menandai dan mengirim satu kali', async () => {
    tasks = [belumSiap()];
    renderPage();
    const button = await screen.findByRole('button', { name: 'Kirim Rapat evaluasi ke KIPAPP' });
    await act(async () => { fireEvent.click(button); fireEvent.click(button); });
    expect(await screen.findByText('1 berhasil, 0 gagal.')).toBeTruthy();
    expect(writes[0]).toEqual({ method: 'PATCH', path: '/aktivitas/a1/isian-kirim', body: { siapKirim: true } });
    expect(writes.filter((item) => item.method === 'PATCH')).toHaveLength(1);
    expect(resi()).toHaveLength(1);
    expect(bridge.pelaksanaan.get(SKP)).toHaveLength(1);
  });

  it('akun berbeda tidak boleh menandai aktivitas', async () => {
    tasks = [belumSiap()];
    bridge.setActiveProfile({ ...PROFILE, nipBps: '340000002' });
    renderPage();
    await klik('Kirim Rapat evaluasi ke KIPAPP');
    expect(await screen.findByRole('dialog', { name: 'Tidak dapat mengirim' })).toBeTruthy();
    expect(writes).toEqual([]);
  });

  it('RK belum dipilih: Isian tetap terbuka sampai bisa dikirim', async () => {
    tasks = [belumSiap()];
    summaries = [
      delivery({ eligible: false, ineligibilityReason: 'Pilih RK dulu.', isian: { capaian: 'Hasil rapat', progres: 75, masukCapaianSkp: true } }),
      delivery({ eligible: false, ineligibilityReason: 'RK belum tersedia.' }),
      delivery(),
    ];
    renderPage();
    await klik('Kirim Rapat evaluasi ke KIPAPP');
    expect(await screen.findByDisplayValue('Hasil rapat')).toBeTruthy();
    const rk = await screen.findByLabelText('RK di SKP triwulan IV 2026');
    fireEvent.change(rk, { target: { value: '' } });
    await klik('Simpan dan kirim');
    expect(await screen.findByText('RK belum tersedia.')).toBeTruthy();
    expect(writes.map((item) => item.path)).toEqual(['/aktivitas/a1/isian-kirim', '/aktivitas/a1/isian-kirim']);
    fireEvent.change(rk, { target: { value: 'rk-skp-1' } });
    await klik('Simpan dan kirim');
    expect(await screen.findByText('1 berhasil, 0 gagal.')).toBeTruthy();
    expect(writes[2].body).toEqual({ tahun: 2026, triwulan: 4, rkSkpId: 'rk-skp-1' });
    expect(resi()).toHaveLength(1);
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

    await klik('Periksa lagi');
    expect(await screen.findByText('1 berhasil, 0 gagal.')).toBeTruthy();
    expect(writes.filter((item) => item.path.endsWith('/prepare')).map((item) => item.body.aktivitasIds)).toEqual([
      ['a1', 'a2'],
      ['a1'],
    ]);
  });

  it('hasil yang belum pasti tidak disebut gagal, dan pilihan di Periksa memperingatkan sebelum menimpa', async () => {
    bridge.failNextWrite('TIMEOUT', 'Waktu habis.');
    renderPage();
    await klik('Kirim Rapat evaluasi ke KIPAPP');
    expect(await screen.findByText('0 berhasil, 0 gagal, 1 perlu dicek.')).toBeTruthy();
    expect(screen.getByLabelText('Perlu dicek')).toBeTruthy();
    expect(screen.queryByLabelText('Gagal')).toBeNull();

    plan = [{ ...plan[0], segmen: [{ ...plan[0].segmen[0], action: 'check' }] }];
    bridge.pelaksanaan.set(SKP, [
      { id: 'ketik', rkId: 'rk-1', kegiatan: 'Diketik sendiri', tanggal: '2026-10-01', tanggalSelesai: '2026-10-01', sudahDikirim: false },
    ]);
    await klik('Periksa lagi');
    const pilihan = await screen.findByLabelText('Pelaksanaan untuk Rapat evaluasi');
    expect(screen.queryByText(/akan diganti/)).toBeNull();
    fireEvent.change(pilihan, { target: { value: 'ketik' } });
    expect(screen.getByText(/berbeda dari aktivitas ini.*akan diganti/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Tetap kirim 1 Pelaksanaan' })).toBeTruthy();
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
    expect(screen.getByText(/Tekan Periksa di Aktivitas Saya dulu/)).toBeTruthy();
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
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Isian kirim KIPAPP' })).toBeNull());
    expect(bridge.pelaksanaan.size).toBe(0);
    await waitFor(() => expect(writes).toHaveLength(2));
    expect(writes).toEqual([
      { method: 'PATCH', path: '/aktivitas/a1/rk-skp', body: { tahun: 2026, triwulan: 4, rkSkpId: 'rk-skp-1' } },
      { method: 'PATCH', path: '/aktivitas/a1/isian-kirim', body: { capaian: null, progres: 60, masukCapaianSkp: true } },
    ]);
  });
});
