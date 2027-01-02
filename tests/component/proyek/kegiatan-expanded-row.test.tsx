import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { KipappExtensionConfig } from '@/shared/config/kipapp-extension';
import { FakeKipappBridge } from '@/shared/kipapp-bridge/fake-bridge';
import { KipappBridgeProvider } from '@/presentation/providers/kipapp-bridge-provider';

const PEGAWAI = { id: 'peg-1', nip: '199001012015011001', nipBps: '340000001', namaLengkap: 'Pegawai Uji', role: 'PEGAWAI' };
mock.module('next-auth/react', () => ({
  useSession: () => ({ status: 'authenticated', data: { user: { id: 'user-1', pegawai: PEGAWAI } } }),
}));
const { KegiatanExpandedRow } = await import('@/presentation/components/proyek/kegiatan-expanded-row');

const CONFIG: KipappExtensionConfig = {
  extensionId: 'test-ext-id',
  installUrl: 'https://chromewebstore.google.com/detail/test-ext-id',
  minExtensionVersion: '0.2.0',
  kipappUrl: 'https://kipapp.bps.go.id',
  devFixtureMode: false,
};
const PROFILE = { kipappPegawaiId: null, nip: null, nipBps: '340000001', nama: 'Pegawai Uji', jabatan: null, unitKerja: null };
const SKP = 'skp-4';

const originalFetch = globalThis.fetch;
let deletes: string[];
let statusHapus: number;
let bridge: FakeKipappBridge;

beforeEach(() => {
  deletes = [];
  statusHapus = 200;
  bridge = new FakeKipappBridge({ activeProfile: PROFILE });
  bridge.pelaksanaan.set(SKP, [
    { id: 'keg-1', rkId: 'rk-1', kegiatan: 'Rapat evaluasi', tanggal: '2026-11-02', tanggalSelesai: '2026-11-02', sudahDikirim: false },
  ]);
  globalThis.fetch = mock(async (input: string, init?: RequestInit) => {
    const path = new URL(input, 'http://localhost').pathname.replace('/api/v1', '');
    const json = (body: unknown, status = 200) =>
      new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
    if (init?.method === 'DELETE') {
      deletes.push(path);
      return path.startsWith('/aktivitas/') && statusHapus !== 200
        ? json({ error: 'Anda tidak boleh menghapus aktivitas ini.' }, statusHapus)
        : json({ success: true, data: null });
    }
    if (path.endsWith('/kirim/prepare')) {
      const resi = [{ id: 'resi-1', tahun: 2026, triwulan: 4, kipappSkpId: SKP, externalId: 'keg-1', tidakTerpakai: false, dikirimDinilai: false }];
      return json({ success: true, data: { aktivitas: [{ adaBelumPasti: false, resi }], externalIdKinara: [] } });
    }
    const data = path === '/aktivitas'
      ? [
          { id: 'a1', name: 'Rapat evaluasi', status: 'DONE', rkAnggotaId: 'rk', kipappDelivery: { status: 'terkirim' } },
          { id: 'a2', name: 'Entri data', status: 'TODO', rkAnggotaId: 'rk', kipappDelivery: { status: 'belum_dikirim' } },
        ]
      : [];
    return json({ success: true, data });
  }) as unknown as typeof fetch;
});
afterEach(() => {
  globalThis.fetch = originalFetch;
});

function renderRow() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <KipappBridgeProvider bridge={bridge} config={CONFIG} browserSupport={{ supported: true }}>
        <KegiatanExpandedRow kegiatan={{ id: 'keg' }} rkAnggotaList={[]} />
      </KipappBridgeProvider>
    </QueryClientProvider>,
  );
}
async function klik(name: string) {
  const tombol = (await screen.findByRole('button', { name })) as HTMLButtonElement;
  await waitFor(() => expect(tombol.disabled).toBe(false));
  await act(async () => { fireEvent.click(tombol); });
}

describe('hapus aktivitas dari halaman Proyek', () => {
  it('aktivitas yang pernah dikirim: menanyakan Pelaksanaannya, lalu menghapusnya di KIPAPP lebih dulu', async () => {
    renderRow();
    await klik('Hapus aktivitas Rapat evaluasi');
    expect(await screen.findByRole('button', { name: 'Hapus di Kinara saja' })).toBeTruthy();
    await klik('Hapus di Kinara dan KIPAPP');
    await waitFor(() => expect(deletes).toEqual(['/integrations/kipapp/kirim/receipt/resi-1', '/aktivitas/a1']));
    expect(bridge.pelaksanaan.get(SKP)).toEqual([]);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('hapus di Kinara saja tidak menyentuh KIPAPP', async () => {
    renderRow();
    await klik('Hapus aktivitas Rapat evaluasi');
    await klik('Hapus di Kinara saja');
    await waitFor(() => expect(deletes).toEqual(['/aktivitas/a1']));
    expect(bridge.pelaksanaan.get(SKP)).toHaveLength(1);
  });

  it('aktivitas yang belum pernah dikirim: konfirmasi biasa, dan penolakan server terlihat', async () => {
    statusHapus = 403;
    renderRow();
    await klik('Hapus aktivitas Entri data');
    expect(screen.queryByRole('button', { name: /KIPAPP/ })).toBeNull();
    await klik('Hapus');
    expect((await screen.findByRole('alert')).textContent).toContain('tidak boleh menghapus');
    expect(deletes).toEqual(['/aktivitas/a2']);
  });
});
