import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { FakeKipappBridge } from '@/shared/kipapp-bridge/fake-bridge';
import type { BrowserSupportResult } from '@/shared/kipapp-bridge/browser';
import { KipappBridgeProvider } from '@/presentation/providers/kipapp-bridge-provider';

let activeRole: string | undefined = 'KEPALA';

const MATCHING_PROFILE = {
  kipappPegawaiId: '119403',
  nip: '197712082000121002',
  nipBps: '340016185',
  nama: 'Pejabat Uji',
  jabatan: 'Kepala BPS Provinsi',
  unitKerja: 'BPS Provinsi Kalimantan Utara',
};

mock.module('next-auth/react', () => ({
  useSession: () => ({
    status: 'authenticated',
    data: {
      user: {
        id: 'user-1',
        pegawai: {
          id: 'peg-1',
          nip: '197712082000121002',
          nipBps: '340016185',
          kipappPegawaiId: '119403',
          role: activeRole,
          namaLengkap: 'Pejabat Uji',
        },
      },
    },
  }),
}));

const { default: IntegrasiKipappPage } = await import('@/app/(dashboard)/integrasi/kipapp/page');

const TEST_CONFIG = {
  extensionId: 'test-ext-id',
  installUrl: 'https://chromewebstore.google.com/detail/kinara-kipapp-bridge/test-ext-id',
  minExtensionVersion: '0.1.0',
  kipappUrl: 'https://kipapp.bps.go.id',
  devFixtureMode: false,
};

function renderIntegrasiPage(
  bridge: FakeKipappBridge,
  browserSupport: BrowserSupportResult = { supported: true },
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <KipappBridgeProvider
        bridge={bridge}
        config={TEST_CONFIG}
        browserSupport={browserSupport}
      >
        <IntegrasiKipappPage />
      </KipappBridgeProvider>
    </QueryClientProvider>,
  );
}

const originalFetch = globalThis.fetch;

function jsonRes(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function createDefaultFetchMock(batches: unknown[] = []) {
  return mock(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes('/api/v1/periode')) {
      return jsonRes({
        success: true,
        data: [
          {
            id: 'per-2026',
            name: 'Tahun 2026',
            year: 2026,
            jenis: 'TAHUNAN',
            status: 'AKTIF',
            isActive: true,
            startDate: '2026-01-01',
            endDate: '2026-12-31',
          },
        ],
      });
    }
    if (url.includes('/api/v1/integrations/kipapp/batches')) {
      return jsonRes({ success: true, data: batches, total: batches.length });
    }
    return jsonRes({ success: true, data: [] });
  });
}

beforeEach(() => {
  activeRole = 'KEPALA';
  globalThis.fetch = createDefaultFetchMock() as unknown as typeof fetch;
});

afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe('halaman Integrasi KIPAPP (/integrasi/kipapp)', () => {
  it('menampilkan kartu status koneksi KIPAPP untuk peran KEPALA', async () => {
    activeRole = 'KEPALA';
    const bridge = new FakeKipappBridge({
      state: 'connected',
      version: '0.1.0',
      activeProfile: MATCHING_PROFILE,
    });
    renderIntegrasiPage(bridge);

    expect(await screen.findByText('Status Ekstensi Jembatan KIPAPP')).toBeTruthy();
    expect(await screen.findByText('Terhubung')).toBeTruthy();
  });

  it('menampilkan kartu status koneksi KIPAPP untuk peran UMUM', async () => {
    activeRole = 'UMUM';
    const bridge = new FakeKipappBridge({ state: 'unavailable' });
    renderIntegrasiPage(bridge);

    expect(await screen.findByText('Status Ekstensi Jembatan KIPAPP')).toBeTruthy();
    expect(await screen.findByText('Belum terpasang')).toBeTruthy();
  });

  it('menolak akses untuk peran PEGAWAI dan role lama ATASAN serta tidak menampilkan kartu jembatan', () => {
    activeRole = 'PEGAWAI';
    const bridge = new FakeKipappBridge({ state: 'connected', version: '0.1.0' });
    const { unmount } = renderIntegrasiPage(bridge);

    expect(screen.getByText('Akses Terbatas')).toBeTruthy();
    expect(screen.queryByText('Status Ekstensi Jembatan KIPAPP')).toBeNull();
    unmount();

    activeRole = 'ATASAN';
    renderIntegrasiPage(bridge);
    expect(screen.getByText('Akses Terbatas')).toBeTruthy();
    expect(screen.queryByText('Status Ekstensi Jembatan KIPAPP')).toBeNull();
  });

  it('tombol Impor dari KIPAPP menjalankan 3 scope berurutan, menampilkan progres, dan menyegarkan riwayat batch', async () => {
    const bridge = new FakeKipappBridge({
      state: 'connected',
      version: '0.1.0',
      activeProfile: MATCHING_PROFILE,
      importScopePayloads: {
        tim_matriks: [{ timkerjaid: '61088' }],
        proyek: [{ proyekid: '398951' }],
        rk_proyek: [{ rkproyekid: '901001' }],
      },
    });

    const importedScopes: string[] = [];
    let batchFetchCount = 0;

    globalThis.fetch = mock(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes('/api/v1/periode')) {
        return jsonRes({
          success: true,
          data: [{ id: 'per-2026', name: 'Tahun 2026', year: 2026, isActive: true }],
        });
      }
      if (url.includes('/api/v1/integrations/kipapp/batches')) {
        batchFetchCount += 1;
        return jsonRes({ success: true, data: [], total: 0 });
      }
      if (url.includes('/api/v1/integrations/kipapp/import')) {
        const body = JSON.parse(String(init?.body ?? '{}')) as { scope: string };
        importedScopes.push(body.scope);
        return jsonRes(
          {
            success: true,
            data: {
              batchId: `batch-${body.scope}`,
              rawPayloadId: `raw-${body.scope}`,
              status: 'OK',
              counters: { inserted: 2, updated: 1, skipped: 0, failed: 0 },
              errorDetails: [],
              reused: false,
              warnings: [],
            },
          },
          201,
        );
      }
      return jsonRes({ success: true, data: [] });
    }) as unknown as typeof fetch;

    renderIntegrasiPage(bridge);

    expect(await screen.findByText('Akun KIPAPP terverifikasi')).toBeTruthy();
    const importButton = screen.getByRole('button', { name: /Impor dari KIPAPP/i }) as HTMLButtonElement;
    expect(importButton.disabled).toBe(false);

    await act(async () => {
      fireEvent.click(importButton);
    });

    await waitFor(() => {
      expect(importedScopes).toEqual(['tim_matriks', 'proyek', 'rk_proyek']);
    });

    await waitFor(() => {
      expect(batchFetchCount).toBeGreaterThanOrEqual(2);
    });
  });

  it('sesi KIPAPP habis di tengah impor: tombol login langsung muncul di halaman tanpa berpindah tab', async () => {
    const bridge = new FakeKipappBridge({ state: 'connected', version: '0.2.0', activeProfile: MATCHING_PROFILE });
    bridge.setFetchImportScopeHandler(async () => {
      bridge.setUnauthenticatedKipapp();
      return { ok: false, error: { code: 'UNAUTHENTICATED_KIPAPP', message: 'Sesi KIPAPP habis.' } };
    });
    renderIntegrasiPage(bridge);
    expect(await screen.findByText('Akun KIPAPP terverifikasi')).toBeTruthy();
    expect(screen.queryByRole('link', { name: /Buka & Login KIPAPP/i })).toBeNull();

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Impor dari KIPAPP/i }));
    });

    expect(await screen.findByRole('link', { name: /Buka & Login KIPAPP/i })).toBeTruthy();
  });

  it('opsi lanjutan Impor 1 Scope Spesifik via Ekstensi hanya menjalankan 1 scope terpilih', async () => {
    const bridge = new FakeKipappBridge({
      state: 'connected',
      version: '0.1.0',
      activeProfile: MATCHING_PROFILE,
      importScopePayloads: {
        tim_matriks: [{ timkerjaid: '61088' }],
        proyek: [{ proyekid: '398951' }],
        rk_proyek: [{ rkproyekid: '901001' }],
      },
    });

    const importedScopes: string[] = [];

    globalThis.fetch = mock(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes('/api/v1/periode')) {
        return jsonRes({
          success: true,
          data: [{ id: 'per-2026', name: 'Tahun 2026', year: 2026, isActive: true }],
        });
      }
      if (url.includes('/api/v1/integrations/kipapp/batches')) {
        return jsonRes({ success: true, data: [], total: 0 });
      }
      if (url.includes('/api/v1/integrations/kipapp/import')) {
        const body = JSON.parse(String(init?.body ?? '{}')) as { scope: string };
        importedScopes.push(body.scope);
        return jsonRes(
          {
            success: true,
            data: {
              batchId: `batch-${body.scope}`,
              rawPayloadId: `raw-${body.scope}`,
              status: 'OK',
              counters: { inserted: 1, updated: 0, skipped: 0, failed: 0 },
              errorDetails: [],
              reused: false,
              warnings: [],
            },
          },
          201,
        );
      }
      return jsonRes({ success: true, data: [] });
    }) as unknown as typeof fetch;

    renderIntegrasiPage(bridge);

    expect(await screen.findByText('Akun KIPAPP terverifikasi')).toBeTruthy();

    const singleScopeSelect = screen.getByLabelText(/Scope Impor Ekstensi/i) as HTMLSelectElement;
    fireEvent.change(singleScopeSelect, { target: { value: 'proyek' } });

    const singleImportButton = screen.getByRole('button', { name: /Impor Scope Terpilih/i });
    await act(async () => {
      fireEvent.click(singleImportButton);
    });

    await waitFor(() => {
      expect(importedScopes).toEqual(['proyek']);
    });
  });

  it('menampilkan riwayat batch beserta rincian galat dan menjalankan Proses Ulang (reprocess)', async () => {
    const bridge = new FakeKipappBridge({
      state: 'connected',
      version: '0.1.0',
      activeProfile: MATCHING_PROFILE,
    });

    const reprocessCalls: string[] = [];
    const sampleBatches = [
      {
        id: 'batch-1',
        source: 'extension',
        scope: 'proyek',
        startedAt: '2026-04-01T08:00:00.000Z',
        finishedAt: '2026-04-01T08:00:05.000Z',
        status: 'PARTIAL',
        rawCount: 2,
        inserted: 1,
        updated: 0,
        skipped: 0,
        failed: 1,
        errorMessage: null,
        errorDetails: [
          {
            entryIndex: 1,
            externalId: '398952',
            code: 'PARENT_MISSING',
            message: 'RK Ketua induk tidak ditemukan',
          },
          // Orang yang sama dilaporkan dua proyek; riwayat menampilkannya sekali.
          ...[2, 3].map((entryIndex) => ({
            entryIndex,
            code: 'PEGAWAI_UNRESOLVED',
            message: 'Orang Baru (NIP 199001012015011001) belum terdaftar di Kinara',
          })),
        ],
        createdById: 'user-1',
        createdAt: '2026-04-01T08:00:00.000Z',
        payloads: [
          {
            id: 'raw-payload-42',
            processStatus: 'PARTIAL',
            processedAt: '2026-04-01T08:00:05.000Z',
            errorMessage: null,
            externalKey: 'kipapp:proyek:2026',
          },
        ],
      },
    ];

    globalThis.fetch = mock(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/api/v1/periode')) {
        return jsonRes({ success: true, data: [] });
      }
      if (url.includes('/api/v1/integrations/kipapp/batches')) {
        return jsonRes({ success: true, data: sampleBatches, total: 1 });
      }
      if (url.includes('/api/v1/integrations/kipapp/raw-payloads/raw-payload-42/reprocess')) {
        reprocessCalls.push(url);
        return jsonRes({
          success: true,
          data: {
            batchId: 'batch-1',
            rawPayloadId: 'raw-payload-42',
            status: 'OK',
            counters: { inserted: 1, updated: 0, skipped: 1, failed: 0 },
            errorDetails: [],
            reused: true,
            warnings: [],
          },
        });
      }
      return jsonRes({ success: true, data: [] });
    }) as unknown as typeof fetch;

    renderIntegrasiPage(bridge);

    expect(await screen.findByText(/RK Ketua induk tidak ditemukan/)).toBeTruthy();
    expect(screen.getByText('Pegawai belum terdaftar (1):')).toBeTruthy();
    expect(screen.getAllByText(/Orang Baru/)).toHaveLength(1);

    const reprocessButton = screen.getByRole('button', { name: /Proses Ulang/i });
    await act(async () => {
      fireEvent.click(reprocessButton);
    });

    await waitFor(() => {
      expect(reprocessCalls.length).toBe(1);
    });
  });

  it('panel Unggah JSON Manual tetap berfungsi tanpa ekstensi aktif (termasuk pada peramban non-Chromium)', async () => {
    const bridge = new FakeKipappBridge({ state: 'unavailable' });
    const manualPosts: Array<{ scope: string; source: string; payload: unknown[] }> = [];

    globalThis.fetch = mock(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes('/api/v1/periode')) {
        return jsonRes({ success: true, data: [] });
      }
      if (url.includes('/api/v1/integrations/kipapp/batches')) {
        return jsonRes({ success: true, data: [], total: 0 });
      }
      if (url.includes('/api/v1/integrations/kipapp/import')) {
        const body = JSON.parse(String(init?.body ?? '{}')) as {
          scope: string;
          source: string;
          payload: unknown[];
        };
        manualPosts.push(body);
        return jsonRes(
          {
            success: true,
            data: {
              batchId: 'batch-manual-1',
              rawPayloadId: 'raw-manual-1',
              status: 'OK',
              counters: { inserted: 1, updated: 0, skipped: 0, failed: 0 },
              errorDetails: [],
              reused: false,
              warnings: [],
            },
          },
          201,
        );
      }
      return jsonRes({ success: true, data: [] });
    }) as unknown as typeof fetch;

    renderIntegrasiPage(bridge, { supported: false, reason: 'NON_CHROMIUM_BROWSER' });

    expect(await screen.findByText('Peramban/perangkat tidak didukung')).toBeTruthy();
    expect(screen.getByText('Unggah JSON Manual')).toBeTruthy();

    const scopeSelect = screen.getByLabelText(/Scope Impor Manual/i) as HTMLSelectElement;
    fireEvent.change(scopeSelect, { target: { value: 'proyek' } });

    const fileInput = screen.getByLabelText(/Berkas JSON KIPAPP/i) as HTMLInputElement;
    const jsonFile = new File(
      [JSON.stringify([{ proyekid: '398951', namaproyek: 'Proyek Uji' }])],
      'proyek.json',
      { type: 'application/json' },
    );
    await act(async () => {
      fireEvent.change(fileInput, { target: { files: [jsonFile] } });
    });

    const uploadButton = screen.getByRole('button', { name: /Unggah & Impor JSON/i });
    await act(async () => {
      fireEvent.click(uploadButton);
    });

    await waitFor(() => {
      expect(manualPosts.length).toBe(1);
    });

    expect(manualPosts[0]).toEqual({
      scope: 'proyek',
      source: 'manual',
      payload: [{ proyekid: '398951', namaproyek: 'Proyek Uji' }],
    });
  });
});
