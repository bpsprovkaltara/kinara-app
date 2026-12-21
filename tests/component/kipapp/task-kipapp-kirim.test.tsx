import { beforeEach, describe, expect, it, mock } from 'bun:test';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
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
  role: 'PEGAWAI',
};

const apiPostMock = mock(async (_url?: string, _body?: unknown): Promise<{ success: boolean; data: unknown }> => {
  void _url;
  void _body;
  return { success: true, data: {} };
});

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

mock.module('@/shared/lib/api-client', () => ({
  apiGet: mock(async () => ({ success: true, data: [] })),
  apiPost: apiPostMock,
  apiPatch: mock(async () => ({ success: true, data: {} })),
  apiDelete: mock(async () => ({ success: true, data: {} })),
}));

const { TaskTableView } = await import('@/presentation/components/task/task-table-view');
const { useKipappIdentityGuard } = await import(
  '@/presentation/hooks/use-kipapp-identity-guard'
);
const { useKipappKirimSingle } = await import('@/presentation/hooks/use-kipapp-kirim');

const TEST_CONFIG: KipappExtensionConfig = {
  extensionId: 'test-ext-id',
  installUrl: 'https://chromewebstore.google.com/detail/kinara-kipapp-bridge/test-ext-id',
  minExtensionVersion: '0.1.0',
  kipappUrl: 'https://kipapp.bps.go.id',
  devFixtureMode: false,
};

const SAMPLE_TASKS = [
  {
    id: 'akt-belum',
    code: 'AKT-001',
    name: 'Susenas Q1-Q2',
    status: 'DONE',
    startDate: '2026-03-25',
    dueDate: '2026-04-05',
    kipappDelivery: {
      eligible: true,
      ineligibilityReason: null,
      status: 'belum_dikirim',
      hasLocalOnlyEvidence: true,
      totalSegments: 2,
      sentSegments: 0,
    },
  },
  {
    id: 'akt-terkirim',
    code: 'AKT-002',
    name: 'Rekonsiliasi Data',
    status: 'DONE',
    startDate: '2026-02-01',
    dueDate: '2026-02-05',
    kipappDelivery: {
      eligible: true,
      ineligibilityReason: null,
      status: 'terkirim',
      hasLocalOnlyEvidence: false,
      totalSegments: 1,
      sentSegments: 1,
    },
  },
  {
    id: 'akt-ulang',
    code: 'AKT-003',
    name: 'Laporan Revisi',
    status: 'DONE',
    startDate: '2026-02-10',
    dueDate: '2026-02-12',
    kipappDelivery: {
      eligible: true,
      ineligibilityReason: null,
      status: 'perlu_kirim_ulang',
      hasLocalOnlyEvidence: false,
      totalSegments: 1,
      sentSegments: 0,
    },
  },
  {
    id: 'akt-ineligible',
    code: 'AKT-004',
    name: 'Masih Dikerjakan',
    status: 'IN_PROGRESS',
    startDate: '2026-03-01',
    dueDate: '2026-03-10',
    kipappDelivery: {
      eligible: false,
      ineligibilityReason: 'Hanya aktivitas berstatus Selesai (DONE) yang dapat dikirim ke KIPAPP.',
      status: null,
      hasLocalOnlyEvidence: false,
      totalSegments: 0,
      sentSegments: 0,
    },
  },
];

function TaskKirimHarness() {
  const guard = useKipappIdentityGuard();
  const kirim = useKipappKirimSingle(guard);

  return (
    <div data-testid="guard-status" data-status={guard.status}>
      {kirim.lastError && <div role="alert">{kirim.lastError}</div>}
      <TaskTableView
        tasks={SAMPLE_TASKS}
        isLoading={false}
        currentPegawaiId="peg-1"
        onKirimKipapp={(taskId) => void kirim.kirimSingle(taskId)}
        sendingKipappTaskId={kirim.sendingAktivitasId}
      />
    </div>
  );
}

function renderTaskKirim(bridge: FakeKipappBridge) {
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
        <TaskKirimHarness />
      </KipappBridgeProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  apiPostMock.mockReset();
});

describe('/task single Kirim KIPAPP component flow', () => {
  it('menampilkan badge status KIPAPP, peringatan bukti lokal, dan hanya menampilkan tombol Kirim pada aktivitas layak', async () => {
    const bridge = new FakeKipappBridge({
      state: 'connected',
      version: '0.1.0',
      activeProfile: {
        kipappPegawaiId: '119403',
        nip: '197712082000121002',
        nipBps: '340016185',
        nama: 'Dr. Mustaqim SST., SE., M.Si.',
        jabatan: 'Kepala BPS Provinsi',
        unitKerja: 'BPS Provinsi Kalimantan Utara',
      },
    });

    renderTaskKirim(bridge);

    expect(screen.getByText('Belum dikirim')).toBeTruthy();
    expect(screen.getByText('Terkirim')).toBeTruthy();
    expect(screen.getByText('Perlu kirim ulang')).toBeTruthy();
    expect(screen.getByText(/Bukti lokal/i)).toBeTruthy();

    // Hanya 3 aktivitas layak (belum_dikirim, terkirim, perlu_kirim_ulang) yang punya tombol Kirim; aktivitas IN_PROGRESS tidak.
    const kirimButtons = screen.getAllByRole('button', { name: /Kirim/i });
    expect(kirimButtons.length).toBe(2); // belum_dikirim & perlu_kirim_ulang (terkirim sudah selesai, tidak perlu tombol aktif atau bisa tidak ada tombol)
  });

  it('menjalankan prepare → pushPelaksanaanSegment → receipt per segmen saat tombol Kirim diklik', async () => {
    const pushSpy = mock(async () => ({
      ok: true as const,
      data: { externalId: 'keg-901', operation: 'create' as const },
    }));
    const bridge = new FakeKipappBridge({
      state: 'connected',
      version: '0.1.0',
      activeProfile: {
        kipappPegawaiId: '119403',
        nip: '197712082000121002',
        nipBps: '340016185',
        nama: 'Dr. Mustaqim SST., SE., M.Si.',
        jabatan: 'Kepala BPS Provinsi',
        unitKerja: 'BPS Provinsi Kalimantan Utara',
      },
      pushPelaksanaanHandler: pushSpy,
    });

    apiPostMock.mockImplementation(async (url: string) => {
      if (url === '/integrations/kipapp/kirim/prepare') {
        return {
          success: true,
          data: {
            aktivitasId: 'akt-belum',
            kipappRkId: 'rk-55',
            status: 'belum_dikirim',
            hasLocalOnlyEvidence: true,
            buktiDukungUrl: 'https://kinara.bps.go.id/api/v1/uploads/peg-1/a.pdf',
            segments: [
              {
                segmentStart: '2026-03-25',
                segmentEnd: '2026-03-31',
                action: 'create',
                externalId: null,
                payloadHash: 'hash-1',
                kipappRkId: 'rk-55',
                title: 'Susenas Q1-Q2',
                description: null,
                buktiDukungUrl: 'https://kinara.bps.go.id/api/v1/uploads/peg-1/a.pdf',
              },
            ],
          },
        };
      }
      return { success: true, data: { summary: { status: 'terkirim' } } };
    });

    renderTaskKirim(bridge);

    // Tunggu koneksi + identity guard terverifikasi
    await waitFor(() => {
      expect(screen.getByTestId('guard-status').getAttribute('data-status')).toBe('verified');
    });

    const kirimBtn = screen.getByRole('button', { name: 'Kirim Susenas Q1-Q2 ke KIPAPP' });
    await act(async () => {
      fireEvent.click(kirimBtn);
    });

    await waitFor(() => {
      expect(pushSpy).toHaveBeenCalledTimes(1);
    });

    const calledUrls = apiPostMock.mock.calls.map((c) => c[0]);
    expect(calledUrls).toEqual([
      '/integrations/kipapp/kirim/prepare',
      '/integrations/kipapp/kirim/receipt',
    ]);
  });

  it('memblokir Kirim saat Identity Guard mendeteksi akun KIPAPP tidak cocok', async () => {
    const pushSpy = mock(async () => ({
      ok: true as const,
      data: { externalId: 'keg-901', operation: 'create' as const },
    }));
    const bridge = new FakeKipappBridge({
      state: 'connected',
      version: '0.1.0',
      activeProfile: {
        kipappPegawaiId: '999999',
        nip: '199901012020011001',
        nipBps: '340099999',
        nama: 'Akun Orang Lain',
        jabatan: 'Statistisi',
        unitKerja: 'BPS',
      },
      pushPelaksanaanHandler: pushSpy,
    });

    renderTaskKirim(bridge);

    await waitFor(() => {
      expect(screen.getByTestId('guard-status').getAttribute('data-status')).toBe('mismatch');
    });

    const kirimBtn = screen.getByRole('button', { name: 'Kirim Susenas Q1-Q2 ke KIPAPP' });
    await act(async () => {
      fireEvent.click(kirimBtn);
    });

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('Akun Orang Lain');
    });
    expect(apiPostMock).not.toHaveBeenCalled();
    expect(pushSpy).not.toHaveBeenCalled();
  });
});
