import { beforeEach, describe, expect, it, mock } from 'bun:test';
import { useState } from 'react';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { FakeKipappBridge } from '@/shared/kipapp-bridge/fake-bridge';
import type { KipappExtensionConfig } from '@/shared/config/kipapp-extension';
import { KipappBridgeProvider } from '@/presentation/providers/kipapp-bridge-provider';
import type { KipappDeliverySummary } from '@/core/services/kipapp-kirim';

const KINARA_PEGAWAI = {
  id: 'peg-1',
  nip: '197712082000121002',
  nipBps: '340016185',
  kipappPegawaiId: '119403',
  namaLengkap: 'Dr. Mustaqim SST., SE., M.Si.',
  jabatan: 'Kepala BPS Provinsi',
  role: 'PEGAWAI',
};

const apiPostMock = mock(
  async (_url?: string, _body?: unknown): Promise<{ success: boolean; data: unknown }> => {
    void _url;
    void _body;
    return { success: true, data: {} };
  },
);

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

const { TaskToolbar } = await import('@/presentation/components/task/task-toolbar');
const { TaskTableView } = await import('@/presentation/components/task/task-table-view');
const { TaskKipappBulkDialog } = await import(
  '@/presentation/components/task/task-kipapp-bulk-dialog'
);
const { useKipappIdentityGuard } = await import(
  '@/presentation/hooks/use-kipapp-identity-guard'
);
const { selectKipappReadyToSendItems, useKipappKirimBulk } = await import(
  '@/presentation/hooks/use-kipapp-kirim-bulk'
);

const TEST_CONFIG: KipappExtensionConfig = {
  extensionId: 'test-ext-id',
  installUrl: 'https://chromewebstore.google.com/detail/kinara-kipapp-bridge/test-ext-id',
  minExtensionVersion: '0.1.0',
  kipappUrl: 'https://kipapp.bps.go.id',
  devFixtureMode: false,
};

const MATCHED_PROFILE = {
  kipappPegawaiId: '119403',
  nip: '197712082000121002',
  nipBps: '340016185',
  nama: 'Dr. Mustaqim SST., SE., M.Si.',
  jabatan: 'Kepala BPS Provinsi',
  unitKerja: 'BPS Provinsi Kalimantan Utara',
};

interface MockTaskRow {
  id: string;
  code: string;
  name: string;
  status: string;
  startDate: string;
  dueDate: string;
  kipappDelivery: KipappDeliverySummary;
}

function createInitialTasks(): MockTaskRow[] {
  return [
    {
      id: 'akt-1',
      code: 'AKT-001',
      name: 'Susenas Lapangan',
      status: 'DONE',
      startDate: '2026-03-01',
      dueDate: '2026-03-05',
      kipappDelivery: {
        eligible: true,
        ineligibilityReason: null,
        status: 'belum_dikirim',
        hasLocalOnlyEvidence: false,
        totalSegments: 1,
        sentSegments: 0,
      },
    },
    {
      id: 'akt-2',
      code: 'AKT-002',
      name: 'Rekonsiliasi Lintas Triwulan',
      status: 'DONE',
      startDate: '2026-03-25',
      dueDate: '2026-04-05',
      kipappDelivery: {
        eligible: true,
        ineligibilityReason: null,
        status: 'perlu_kirim_ulang',
        hasLocalOnlyEvidence: false,
        totalSegments: 2,
        sentSegments: 0,
      },
    },
    {
      id: 'akt-3',
      code: 'AKT-003',
      name: 'Publikasi Bulanan',
      status: 'DONE',
      startDate: '2026-04-10',
      dueDate: '2026-04-12',
      kipappDelivery: {
        eligible: true,
        ineligibilityReason: null,
        status: 'belum_dikirim',
        hasLocalOnlyEvidence: false,
        totalSegments: 1,
        sentSegments: 0,
      },
    },
    {
      id: 'akt-terkirim',
      code: 'AKT-004',
      name: 'Sudah Terkirim Sebelumnya',
      status: 'DONE',
      startDate: '2026-02-01',
      dueDate: '2026-02-03',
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
      id: 'akt-ineligible',
      code: 'AKT-005',
      name: 'Masih Proses',
      status: 'IN_PROGRESS',
      startDate: '2026-04-01',
      dueDate: '2026-04-20',
      kipappDelivery: {
        eligible: false,
        ineligibilityReason: 'Belum DONE',
        status: null,
        hasLocalOnlyEvidence: false,
        totalSegments: 0,
        sentSegments: 0,
      },
    },
  ];
}

function BulkKirimHarness({ fetchTasks }: { fetchTasks: () => Promise<MockTaskRow[]> }) {
  const guard = useKipappIdentityGuard();
  const bulk = useKipappKirimBulk(guard);
  const [searchQuery, setSearchQuery] = useState('');

  const { data: tasks = [] } = useQuery({
    queryKey: ['aktivitas', 'list'],
    queryFn: fetchTasks,
  });

  const readyItems = selectKipappReadyToSendItems(tasks);

  return (
    <div data-testid="guard-status" data-status={guard.status}>
      <TaskToolbar
        activeView="table"
        onViewChange={() => {}}
        onViewTabKeyDown={() => {}}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        statusFilter="all"
        onStatusFilterChange={() => {}}
        kegiatanFilter="all"
        onKegiatanFilterChange={() => {}}
        timFilter="all"
        onTimFilterChange={() => {}}
        siklusFilter="all"
        onSiklusFilterChange={() => {}}
        assigneeScope="all"
        onAssigneeScopeChange={() => {}}
        groupByTim={false}
        onGroupByTimChange={() => {}}
        isKetuaTim={false}
        hasFilter={false}
        onResetFilter={() => {}}
        filteredCount={tasks.length}
        totalAktivitas={tasks.length}
        kegiatanOptions={[]}
        timOptions={[]}
        siklusOptions={[]}
        kipappReadyCount={readyItems.length}
        onBulkKirimKipapp={() => void bulk.startBulk(readyItems)}
        isBulkKirimRunning={bulk.isRunning}
      />

      <TaskTableView
        tasks={tasks}
        isLoading={false}
        currentPegawaiId="peg-1"
        sendingKipappTaskId={bulk.currentAktivitasId}
      />

      <TaskKipappBulkDialog
        open={bulk.isOpen}
        phase={bulk.phase}
        isCancelling={bulk.isCancelling}
        progress={bulk.progress}
        result={bulk.result}
        onCancel={bulk.cancelBulk}
        onRetryFailed={() => void bulk.retryFailed()}
        onClose={bulk.closeDialog}
      />
    </div>
  );
}

function renderBulkHarness(bridge: FakeKipappBridge, fetchTasks: () => Promise<MockTaskRow[]>) {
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
        <BulkKirimHarness fetchTasks={fetchTasks} />
      </KipappBridgeProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  apiPostMock.mockReset();
});

describe('/task bulk Kirim KIPAPP component flow', () => {
  it('menampilkan counter akurat dan menonaktifkan tombol saat tidak ada aktivitas siap dikirim', async () => {
    const bridge = new FakeKipappBridge({
      state: 'connected',
      version: '0.1.0',
      activeProfile: MATCHED_PROFILE,
    });

    const allDoneTasks = createInitialTasks().filter(
      (t) => t.id === 'akt-terkirim' || t.id === 'akt-ineligible',
    );

    renderBulkHarness(bridge, async () => allDoneTasks);

    await waitFor(() => {
      expect(screen.getByText(/0 siap dikirim/i)).toBeTruthy();
    });

    const bulkBtn = screen.getByRole('button', {
      name: /Kirim semua yang siap dikirim/i,
    }) as HTMLButtonElement;
    expect(bulkBtn.disabled).toBe(true);
  });

  it('menjalankan kirim massal penuh: Identity Guard 1 kali, progres live, dan seluruh item menjadi Terkirim', async () => {
    const profileSpy = mock(async () => ({ ok: true as const, data: MATCHED_PROFILE }));
    const receipts = new Map<string, string>();
    const tasksState = createInitialTasks();

    const segmentSpecs: Record<string, Array<{ start: string; end: string; title: string }>> = {
      'akt-1': [{ start: '2026-03-01', end: '2026-03-05', title: 'Susenas Lapangan' }],
      'akt-2': [
        { start: '2026-03-25', end: '2026-03-31', title: 'Rekonsiliasi Lintas Triwulan' },
        { start: '2026-04-01', end: '2026-04-05', title: 'Rekonsiliasi Lintas Triwulan' },
      ],
      'akt-3': [{ start: '2026-04-10', end: '2026-04-12', title: 'Publikasi Bulanan' }],
    };

    const bridge = new FakeKipappBridge({
      state: 'connected',
      version: '0.1.0',
    });
    bridge.setActiveProfileHandler(profileSpy);

    apiPostMock.mockImplementation(async (url?: string, body?: unknown) => {
      if (url === '/integrations/kipapp/kirim/prepare') {
        const { aktivitasId } = body as { aktivitasId: string };
        const segs = segmentSpecs[aktivitasId] ?? [];
        return {
          success: true,
          data: {
            aktivitasId,
            kipappRkId: 'rk-55',
            status: 'belum_dikirim',
            hasLocalOnlyEvidence: false,
            buktiDukungUrl: null,
            segments: segs.map((s) => {
              const ext = receipts.get(`${aktivitasId}:${s.start}`) ?? null;
              return {
                segmentStart: s.start,
                segmentEnd: s.end,
                action: ext ? 'skip' : 'create',
                externalId: ext,
                payloadHash: `hash-${aktivitasId}-${s.start}`,
                kipappRkId: 'rk-55',
                title: s.title,
                description: null,
                buktiDukungUrl: null,
              };
            }),
          },
        };
      }
      if (url === '/integrations/kipapp/kirim/receipt') {
        const rec = body as {
          aktivitasId: string;
          segmentStart: string;
          success: boolean;
          externalId?: string | null;
        };
        if (rec.success && rec.externalId) {
          receipts.set(`${rec.aktivitasId}:${rec.segmentStart}`, rec.externalId);
          const segs = segmentSpecs[rec.aktivitasId] ?? [];
          const sentCount = segs.filter((s) => receipts.has(`${rec.aktivitasId}:${s.start}`)).length;
          const target = tasksState.find((t) => t.id === rec.aktivitasId);
          if (target) {
            target.kipappDelivery = {
              ...target.kipappDelivery,
              sentSegments: sentCount,
              status: sentCount === segs.length ? 'terkirim' : 'perlu_kirim_ulang',
            };
          }
        }
        return { success: true, data: {} };
      }
      return { success: true, data: {} };
    });

    renderBulkHarness(bridge, async () => tasksState.map((t) => ({ ...t })));

    await waitFor(() => {
      expect(screen.getByTestId('guard-status').getAttribute('data-status')).toBe('verified');
      expect(screen.getByText(/3 siap dikirim/i)).toBeTruthy();
    });

    // Reset spy sesudah verifikasi awal saat mount agar kita hitung panggilan selama bulk send saja
    profileSpy.mockClear();

    const bulkBtn = screen.getByRole('button', { name: /Kirim semua yang siap dikirim/i });
    await act(async () => {
      fireEvent.click(bulkBtn);
    });

    await waitFor(() => {
      expect(screen.getByText(/3 pelaksanaan berhasil dikirim/i)).toBeTruthy();
    });

    // Identity Guard hanya dipanggil 1 kali untuk keseluruhan batch
    expect(profileSpy).toHaveBeenCalledTimes(1);

    // Query tugas ter-refresh: semua 3 item kini Terkirim, counter menjadi 0 siap dikirim
    await waitFor(() => {
      expect(screen.getByText(/0 siap dikirim/i)).toBeTruthy();
    });
    expect(screen.getAllByText('Terkirim').length).toBe(4);
  });

  it('menangani kegagalan di tengah antrean dan tombol Ulangi yang gagal hanya mengulang segmen gagal tanpa duplikasi', async () => {
    const receipts = new Map<string, string>();
    const tasksState = createInitialTasks();
    const pushedKeys: string[] = [];
    let shouldFailAkt2Q2 = true;

    const segmentSpecs: Record<string, Array<{ start: string; end: string; title: string }>> = {
      'akt-1': [{ start: '2026-03-01', end: '2026-03-05', title: 'Susenas Lapangan' }],
      'akt-2': [
        { start: '2026-03-25', end: '2026-03-31', title: 'Rekonsiliasi Lintas Triwulan' },
        { start: '2026-04-01', end: '2026-04-05', title: 'Rekonsiliasi Lintas Triwulan' },
      ],
      'akt-3': [{ start: '2026-04-10', end: '2026-04-12', title: 'Publikasi Bulanan' }],
    };

    const bridge = new FakeKipappBridge({
      state: 'connected',
      version: '0.1.0',
      activeProfile: MATCHED_PROFILE,
      pushPelaksanaanHandler: async (payload) => {
        const key = `${payload.title}:${payload.segmentStart}`;
        pushedKeys.push(key);
        if (
          payload.title === 'Rekonsiliasi Lintas Triwulan' &&
          payload.segmentStart === '2026-04-01' &&
          shouldFailAkt2Q2
        ) {
          return {
            ok: false,
            error: { code: 'KIPAPP_HTTP_ERROR', message: 'KIPAPP menolak segmen Q2 (502)' },
          };
        }
        return {
          ok: true,
          data: { externalId: `ext-${key}`, operation: 'create' },
        };
      },
    });

    apiPostMock.mockImplementation(async (url?: string, body?: unknown) => {
      if (url === '/integrations/kipapp/kirim/prepare') {
        const { aktivitasId } = body as { aktivitasId: string };
        const segs = segmentSpecs[aktivitasId] ?? [];
        return {
          success: true,
          data: {
            aktivitasId,
            kipappRkId: 'rk-55',
            status: 'belum_dikirim',
            hasLocalOnlyEvidence: false,
            buktiDukungUrl: null,
            segments: segs.map((s) => {
              const ext = receipts.get(`${aktivitasId}:${s.start}`) ?? null;
              return {
                segmentStart: s.start,
                segmentEnd: s.end,
                action: ext ? 'skip' : 'create',
                externalId: ext,
                payloadHash: `hash-${aktivitasId}-${s.start}`,
                kipappRkId: 'rk-55',
                title: s.title,
                description: null,
                buktiDukungUrl: null,
              };
            }),
          },
        };
      }
      if (url === '/integrations/kipapp/kirim/receipt') {
        const rec = body as {
          aktivitasId: string;
          segmentStart: string;
          success: boolean;
          externalId?: string | null;
        };
        if (rec.success && rec.externalId) {
          receipts.set(`${rec.aktivitasId}:${rec.segmentStart}`, rec.externalId);
          const segs = segmentSpecs[rec.aktivitasId] ?? [];
          const sentCount = segs.filter((s) => receipts.has(`${rec.aktivitasId}:${s.start}`)).length;
          const target = tasksState.find((t) => t.id === rec.aktivitasId);
          if (target) {
            target.kipappDelivery = {
              ...target.kipappDelivery,
              sentSegments: sentCount,
              status: sentCount === segs.length ? 'terkirim' : 'perlu_kirim_ulang',
            };
          }
        }
        return { success: true, data: {} };
      }
      return { success: true, data: {} };
    });

    renderBulkHarness(bridge, async () => tasksState.map((t) => ({ ...t })));

    await waitFor(() => {
      expect(screen.getByTestId('guard-status').getAttribute('data-status')).toBe('verified');
      expect(screen.getByText(/3 siap dikirim/i)).toBeTruthy();
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Kirim semua yang siap dikirim/i }));
    });

    // Ringkasan parsial: 2 berhasil, 1 gagal + alasan ringkas + tombol Ulangi yang gagal
    await waitFor(() => {
      expect(screen.getByText(/KIPAPP menolak segmen Q2 \(502\)/i)).toBeTruthy();
      expect(screen.getByRole('button', { name: /Ulangi yang gagal/i })).toBeTruthy();
    });

    // Hanya 1 yang tersisa siap dikirim (akt-2)
    await waitFor(() => {
      expect(screen.getByText(/1 siap dikirim/i)).toBeTruthy();
    });

    // Klik "Ulangi yang gagal" -> hanya segmen Q2 milik akt-2 yang dikirim, tanpa duplikasi
    pushedKeys.length = 0;
    shouldFailAkt2Q2 = false;

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Ulangi yang gagal/i }));
    });

    await waitFor(() => {
      expect(screen.getByText(/1 pelaksanaan berhasil dikirim/i)).toBeTruthy();
    });

    expect(pushedKeys).toEqual(['Rekonsiliasi Lintas Triwulan:2026-04-01']);

    await waitFor(() => {
      expect(screen.getByText(/0 siap dikirim/i)).toBeTruthy();
    });
  });

  it('membatalkan antrean di tengah jalan lewat tombol Batalkan sambil mempertahankan item yang sudah terkirim', async () => {
    const receipts = new Map<string, string>();
    const tasksState = createInitialTasks();
    const pushedTitles: string[] = [];

    let resolveFirstPush!: () => void;
    const firstPushGate = new Promise<void>((resolve) => {
      resolveFirstPush = resolve;
    });

    const bridge = new FakeKipappBridge({
      state: 'connected',
      version: '0.1.0',
      activeProfile: MATCHED_PROFILE,
      pushPelaksanaanHandler: async (payload) => {
        pushedTitles.push(payload.title);
        if (payload.title === 'Susenas Lapangan') {
          await firstPushGate;
        }
        return {
          ok: true,
          data: { externalId: `ext-${payload.title}`, operation: 'create' },
        };
      },
    });

    apiPostMock.mockImplementation(async (url?: string, body?: unknown) => {
      if (url === '/integrations/kipapp/kirim/prepare') {
        const { aktivitasId } = body as { aktivitasId: string };
        const task = tasksState.find((t) => t.id === aktivitasId)!;
        return {
          success: true,
          data: {
            aktivitasId,
            kipappRkId: 'rk-55',
            status: 'belum_dikirim',
            hasLocalOnlyEvidence: false,
            buktiDukungUrl: null,
            segments: [
              {
                segmentStart: task.startDate,
                segmentEnd: task.dueDate,
                action: 'create',
                externalId: null,
                payloadHash: `hash-${aktivitasId}`,
                kipappRkId: 'rk-55',
                title: task.name,
                description: null,
                buktiDukungUrl: null,
              },
            ],
          },
        };
      }
      if (url === '/integrations/kipapp/kirim/receipt') {
        const rec = body as {
          aktivitasId: string;
          segmentStart: string;
          success: boolean;
          externalId?: string | null;
        };
        if (rec.success && rec.externalId) {
          receipts.set(`${rec.aktivitasId}:${rec.segmentStart}`, rec.externalId);
          const target = tasksState.find((t) => t.id === rec.aktivitasId);
          if (target) {
            target.kipappDelivery = {
              ...target.kipappDelivery,
              sentSegments: 1,
              status: 'terkirim',
            };
          }
        }
        return { success: true, data: {} };
      }
      return { success: true, data: {} };
    });

    renderBulkHarness(bridge, async () => tasksState.map((t) => ({ ...t })));

    await waitFor(() => {
      expect(screen.getByTestId('guard-status').getAttribute('data-status')).toBe('verified');
      expect(screen.getByText(/3 siap dikirim/i)).toBeTruthy();
    });

    // Mulai kirim massal
    fireEvent.click(screen.getByRole('button', { name: /Kirim semua yang siap dikirim/i }));

    // Tunggu progres live tampil ("Mengirim 1 dari 3 pelaksanaan...")
    await waitFor(() => {
      expect(screen.getByText(/Mengirim 1 dari 3 pelaksanaan/i)).toBeTruthy();
    });

    // Klik Batalkan saat item 1 sedang berlangsung
    fireEvent.click(screen.getByRole('button', { name: /Batalkan/i }));

    // Selesaikan item 1 yang sedang in-flight
    await act(async () => {
      resolveFirstPush();
    });

    // Antrean berhenti bersih: item 1 tetap Terkirim, item 2 & 3 tidak dikirim
    await waitFor(() => {
      expect(screen.getByText(/Pengiriman massal dibatalkan/i)).toBeTruthy();
    });

    expect(pushedTitles).toEqual(['Susenas Lapangan']);

    // Daftar tugas ter-refresh: sisa 2 siap dikirim (item 1 sudah Terkirim)
    await waitFor(() => {
      expect(screen.getByText(/2 siap dikirim/i)).toBeTruthy();
    });
  });
});
