import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { FakeKipappBridge } from '@/shared/kipapp-bridge/fake-bridge';
import type { KipappExtensionConfig } from '@/shared/config/kipapp-extension';
import { KipappBridgeProvider } from '@/presentation/providers/kipapp-bridge-provider';

const KINARA_PEGAWAI = {
  id: 'peg-1',
  nip: '197712082000121002',
  nipBps: '340016185',
  kipappPegawaiId: '119403',
  namaLengkap: 'Dr. Mustaqim SST., SE., M.Si.',
  jabatan: 'Kepala BPS Provinsi',
  role: 'KEPALA',
};

const MATCHING_PROFILE = {
  kipappPegawaiId: '119403',
  nip: '197712082000121002',
  nipBps: '340016185',
  nama: 'Dr. Mustaqim SST., SE., M.Si.',
  jabatan: 'Kepala BPS Provinsi',
  unitKerja: 'BPS Provinsi Kalimantan Utara',
};

mock.module('next-auth/react', () => ({
  useSession: () => ({
    status: 'authenticated',
    data: {
      user: {
        id: 'user-1',
        pegawai: KINARA_PEGAWAI,
      },
    },
  }),
}));

const { useKipappImportOrchestrator } = await import(
  '@/presentation/hooks/use-kipapp-import-orchestrator'
);

const TEST_CONFIG: KipappExtensionConfig = {
  extensionId: 'test-ext-id',
  installUrl: 'https://chromewebstore.google.com/detail/kinara-kipapp-bridge/test-ext-id',
  minExtensionVersion: '0.1.0',
  kipappUrl: 'https://kipapp.bps.go.id',
  devFixtureMode: false,
};

function OrchestratorHarness({
  onCompleted,
  timId,
  timkerjaid,
}: {
  onCompleted?: () => void;
  timId?: string;
  timkerjaid?: string;
}) {
  const orchestrator = useKipappImportOrchestrator({ onCompleted });

  return (
    <div>
      <span data-testid="conn-status">{orchestrator.guard.connection.status}</span>
      <span data-testid="guard-status">{orchestrator.guard.status}</span>
      <span data-testid="overall">{orchestrator.overallStatus}</span>
      <span data-testid="block-reason">{orchestrator.blockReason ?? ''}</span>
      <span data-testid="totals">
        {`${orchestrator.totals.inserted}/${orchestrator.totals.updated}/${orchestrator.totals.skipped}/${orchestrator.totals.failed}`}
      </span>
      <button
        type="button"
        onClick={() => void orchestrator.runImport({ tahun: 2026, timId, timkerjaid })}
      >
        Jalankan Impor
      </button>
      {orchestrator.steps.map((step) => (
        <div key={step.scope} data-testid={`step-${step.scope}`}>
          <span>{step.status}</span>
          {step.errorMessage && <span>{step.errorMessage}</span>}
          {step.errorDetails.map((detail, idx) => (
            <span key={idx}>{detail.message}</span>
          ))}
        </div>
      ))}
    </div>
  );
}

function renderOrchestrator(bridge: FakeKipappBridge, onCompleted?: () => void) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <KipappBridgeProvider
        bridge={bridge}
        config={TEST_CONFIG}
        browserSupport={{ supported: true }}
      >
        <OrchestratorHarness onCompleted={onCompleted} />
      </KipappBridgeProvider>
    </QueryClientProvider>,
  );
}

const originalFetch = globalThis.fetch;

beforeEach(() => {
  globalThis.fetch = originalFetch;
});

afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe('useKipappImportOrchestrator', () => {
  it('menjalankan tim_matriks -> proyek -> rk_proyek secara berurutan pada sukses penuh dan menjumlahkan ringkasan', async () => {
    const bridge = new FakeKipappBridge({
      state: 'connected',
      activeProfile: MATCHING_PROFILE,
      importScopePayloads: {
        tim_matriks: [{ timkerjaid: '61088' }],
        proyek: [{ proyekid: '398951' }],
        rk_proyek: [{ rkproyekid: '901001' }],
      },
    });

    const importedScopes: string[] = [];
    globalThis.fetch = mock(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body ?? '{}')) as { scope: string };
      importedScopes.push(body.scope);
      return new Response(
        JSON.stringify({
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
        }),
        { status: 201, headers: { 'content-type': 'application/json' } },
      );
    }) as unknown as typeof fetch;

    const onCompleted = mock(() => {});
    renderOrchestrator(bridge, onCompleted);

    // Tunggu verifikasi awal selesai
    await act(async () => {
      await Promise.resolve();
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Jalankan Impor' }));
    });

    await waitFor(() => {
      expect(screen.getByTestId('overall').textContent).toBe('ok');
    });

    expect(importedScopes).toEqual(['tim_matriks', 'proyek', 'rk_proyek']);
    expect(screen.getByTestId('step-tim_matriks').textContent).toContain('ok');
    expect(screen.getByTestId('step-proyek').textContent).toContain('ok');
    expect(screen.getByTestId('step-rk_proyek').textContent).toContain('ok');
    expect(screen.getByTestId('totals').textContent).toBe('6/3/0/0');
    expect(onCompleted).toHaveBeenCalledTimes(1);
  });

  it('pada hasil PARTIAL menampilkan rincian galat per entri dan tetap melanjutkan ke scope berikutnya', async () => {
    const bridge = new FakeKipappBridge({
      state: 'connected',
      activeProfile: MATCHING_PROFILE,
      importScopePayloads: {
        tim_matriks: [{ timkerjaid: '61088' }],
        proyek: [{ proyekid: '398951' }, { proyekid: 'bad' }],
        rk_proyek: [{ rkproyekid: '901001' }],
      },
    });

    const importedScopes: string[] = [];
    globalThis.fetch = mock(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body ?? '{}')) as { scope: string };
      importedScopes.push(body.scope);
      const isProyek = body.scope === 'proyek';
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            batchId: `batch-${body.scope}`,
            rawPayloadId: `raw-${body.scope}`,
            status: isProyek ? 'PARTIAL' : 'OK',
            counters: isProyek
              ? { inserted: 1, updated: 0, skipped: 0, failed: 1 }
              : { inserted: 1, updated: 0, skipped: 0, failed: 0 },
            errorDetails: isProyek
              ? [
                  {
                    entryIndex: 1,
                    externalId: 'bad',
                    code: 'PARENT_MISSING',
                    message: 'RK Ketua induk belum tersedia di Kinara',
                  },
                ]
              : [],
            reused: false,
            warnings: [],
          },
        }),
        { status: 201, headers: { 'content-type': 'application/json' } },
      );
    }) as unknown as typeof fetch;

    renderOrchestrator(bridge);

    await waitFor(() => {
      expect(screen.getByTestId('conn-status').textContent).toBe('connected');
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Jalankan Impor' }));
    });

    await waitFor(() => {
      expect(screen.getByTestId('overall').textContent).toBe('partial');
    });

    expect(importedScopes).toEqual(['tim_matriks', 'proyek', 'rk_proyek']);
    expect(screen.getByTestId('step-proyek').textContent).toContain('partial');
    expect(screen.getByTestId('step-proyek').textContent).toContain(
      'RK Ketua induk belum tersedia di Kinara',
    );
    expect(screen.getByTestId('step-rk_proyek').textContent).toContain('ok');
    expect(screen.getByTestId('totals').textContent).toBe('3/0/0/1');
  });

  it('pada hasil ERROR berhenti seketika tanpa menjalankan scope hilir', async () => {
    const bridge = new FakeKipappBridge({
      state: 'connected',
      activeProfile: MATCHING_PROFILE,
      importScopePayloads: {
        tim_matriks: [{ timkerjaid: '61088' }],
        proyek: [{ proyekid: '398951' }],
        rk_proyek: [{ rkproyekid: '901001' }],
      },
    });

    const importedScopes: string[] = [];
    globalThis.fetch = mock(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body ?? '{}')) as { scope: string };
      importedScopes.push(body.scope);
      const isProyek = body.scope === 'proyek';
      return new Response(
        JSON.stringify({
          success: !isProyek,
          data: {
            batchId: `batch-${body.scope}`,
            rawPayloadId: `raw-${body.scope}`,
            status: isProyek ? 'ERROR' : 'OK',
            counters: isProyek
              ? { inserted: 0, updated: 0, skipped: 0, failed: 1 }
              : { inserted: 1, updated: 0, skipped: 0, failed: 0 },
            errorMessage: isProyek ? 'Transaksi basis data gagal' : undefined,
            errorDetails: [],
            reused: false,
            warnings: [],
          },
        }),
        { status: 201, headers: { 'content-type': 'application/json' } },
      );
    }) as unknown as typeof fetch;

    renderOrchestrator(bridge);

    await waitFor(() => {
      expect(screen.getByTestId('conn-status').textContent).toBe('connected');
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Jalankan Impor' }));
    });

    await waitFor(() => {
      expect(screen.getByTestId('overall').textContent).toBe('error');
    });

    expect(importedScopes).toEqual(['tim_matriks', 'proyek']);
    expect(screen.getByTestId('step-proyek').textContent).toContain('error');
    expect(screen.getByTestId('step-proyek').textContent).toContain('Transaksi basis data gagal');
    expect(screen.getByTestId('step-rk_proyek').textContent).toContain('skipped');
  });

  it('menolak berjalan apabila Identity Guard tidak lolos (akun KIPAPP tidak cocok)', async () => {
    const bridge = new FakeKipappBridge({
      state: 'connected',
      activeProfile: {
        kipappPegawaiId: '999999',
        nip: '199001012015031001',
        nipBps: '340099999',
        nama: 'Pegawai Lain',
        jabatan: 'Statistisi',
        unitKerja: 'BPS',
      },
      importScopePayloads: {
        tim_matriks: [{ timkerjaid: '61088' }],
      },
    });

    const fetchScopeSpy = mock(async () => ({
      ok: true as const,
      data: { scope: 'tim_matriks' as const, tahun: 2026, payload: [{ timkerjaid: '61088' }] },
    }));
    bridge.setFetchImportScopeHandler(fetchScopeSpy);

    const fetchApiSpy = mock(async () => new Response('{}', { status: 201 }));
    globalThis.fetch = fetchApiSpy as unknown as typeof fetch;

    renderOrchestrator(bridge);

    await waitFor(() => {
      expect(screen.getByTestId('conn-status').textContent).toBe('connected');
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Jalankan Impor' }));
    });

    await waitFor(() => {
      expect(screen.getByTestId('overall').textContent).toBe('blocked');
    });

    expect(screen.getByTestId('block-reason').textContent).toContain('Pegawai Lain');
    expect(fetchScopeSpy).not.toHaveBeenCalled();
    expect(fetchApiSpy).not.toHaveBeenCalled();
  });

  it('meneruskan timId + timkerjaid pada impor per tim dan menginvalidasi cache tim/proyek/RK', async () => {
    const bridge = new FakeKipappBridge({
      state: 'connected',
      activeProfile: MATCHING_PROFILE,
      importScopePayloads: {
        tim_matriks: [{ timkerjaid: '61088' }],
        proyek: [{ timkerjaid: '61088', proyekid: '398951' }],
        rk_proyek: [{ timkerjaid: '61088', rkproyekid: '901001' }],
      },
    });

    const receivedBodies: Array<Record<string, unknown>> = [];
    globalThis.fetch = mock(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
      receivedBodies.push(body);
      return new Response(
        JSON.stringify({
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
        }),
        { status: 201, headers: { 'content-type': 'application/json' } },
      );
    }) as unknown as typeof fetch;

    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const invalidatedKeys: unknown[] = [];
    const origInvalidate = queryClient.invalidateQueries.bind(queryClient);
    queryClient.invalidateQueries = ((filters?: { queryKey?: unknown }) => {
      invalidatedKeys.push(filters?.queryKey);
      return origInvalidate(filters as never);
    }) as typeof queryClient.invalidateQueries;

    render(
      <QueryClientProvider client={queryClient}>
        <KipappBridgeProvider
          bridge={bridge}
          config={TEST_CONFIG}
          browserSupport={{ supported: true }}
        >
          <OrchestratorHarness timId="tim-a" timkerjaid="61088" />
        </KipappBridgeProvider>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('conn-status').textContent).toBe('connected');
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Jalankan Impor' }));
    });

    await waitFor(() => {
      expect(screen.getByTestId('overall').textContent).toBe('ok');
    });

    expect(receivedBodies).toHaveLength(3);
    expect(receivedBodies.every((b) => b.timId === 'tim-a')).toBe(true);
    expect(invalidatedKeys).toContainEqual(['tim']);
    expect(invalidatedKeys).toContainEqual(['proyek']);
    expect(invalidatedKeys).toContainEqual(['rk-ketua']);
    expect(invalidatedKeys).toContainEqual(['rk-anggota']);
  });

  it('sesi KIPAPP habis di tengah impor: status akun langsung menjadi belum login tanpa menunggu tab difokuskan', async () => {
    const bridge = new FakeKipappBridge({ state: 'connected', activeProfile: MATCHING_PROFILE });
    bridge.setFetchImportScopeHandler(async () => {
      bridge.setUnauthenticatedKipapp();
      return { ok: false, error: { code: 'UNAUTHENTICATED_KIPAPP', message: 'Sesi KIPAPP habis.' } };
    });
    renderOrchestrator(bridge);
    await waitFor(() => expect(screen.getByTestId('guard-status').textContent).toBe('verified'));

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Jalankan Impor' }));
    });

    await waitFor(() => expect(screen.getByTestId('overall').textContent).toBe('error'));
    await waitFor(() => expect(screen.getByTestId('guard-status').textContent).toBe('unauthenticated'));
  });
});
