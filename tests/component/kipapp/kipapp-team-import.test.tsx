import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';
import { useState } from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { FakeKipappBridge } from '@/shared/kipapp-bridge/fake-bridge';
import type { KipappExtensionConfig } from '@/shared/config/kipapp-extension';
import { KipappBridgeProvider } from '@/presentation/providers/kipapp-bridge-provider';
import type { Tim } from '@/presentation/hooks/use-tim';

const KETUA_PEGAWAI = {
  id: 'peg-ketua-a',
  nip: '198801012010011001',
  nipBps: '340012345',
  kipappPegawaiId: '50101',
  namaLengkap: 'Budi Ketua',
  jabatan: 'Statistisi Muda',
  role: 'PEGAWAI',
};

const MATCHING_PROFILE = {
  kipappPegawaiId: '50101',
  nip: '198801012010011001',
  nipBps: '340012345',
  nama: 'Budi Ketua',
  jabatan: 'Statistisi Muda',
  unitKerja: 'BPS Provinsi Kalimantan Utara',
};

const TEST_CONFIG: KipappExtensionConfig = {
  extensionId: 'test-ext-id',
  installUrl: 'https://chromewebstore.google.com/detail/kinara-kipapp-bridge/test-ext-id',
  minExtensionVersion: '0.1.0',
  kipappUrl: 'https://kipapp.bps.go.id',
  devFixtureMode: false,
};

let currentSessionPegawai: typeof KETUA_PEGAWAI = KETUA_PEGAWAI;

mock.module('next-auth/react', () => ({
  useSession: () => ({
    status: 'authenticated',
    data: {
      user: {
        id: 'user-ketua-a',
        pegawai: currentSessionPegawai,
      },
    },
  }),
}));

const { TimListCard } = await import('@/presentation/components/tim/tim-list-card');
const { ProyekToolbar } = await import('@/presentation/components/proyek/proyek-toolbar');
const { KipappTeamImportDialog } = await import(
  '@/presentation/components/kipapp/kipapp-team-import-dialog'
);

const TIM_KIPAPP: Tim = {
  id: 'tim-a',
  name: 'Tim Neraca Wilayah',
  isActive: true,
  kipappTimId: '61088',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  anggota: [
    { id: 'ang-1', isKetua: true, pegawai: { id: 'peg-ketua-a', namaLengkap: 'Budi Ketua' } },
    { id: 'ang-2', isKetua: false, pegawai: { id: 'peg-member', namaLengkap: 'Ani Anggota' } },
  ],
  rkKetua: [],
};

const TIM_LOKAL: Tim = {
  id: 'tim-lokal',
  name: 'Tim Internal Lokal',
  isActive: true,
  kipappTimId: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  anggota: [
    { id: 'ang-3', isKetua: true, pegawai: { id: 'peg-ketua-a', namaLengkap: 'Budi Ketua' } },
  ],
  rkKetua: [],
};

function TimImportHarness({
  currentPegawaiId,
  isAdminUser,
}: {
  currentPegawaiId: string;
  isAdminUser: boolean;
}) {
  const [importTim, setImportTim] = useState<Tim | null>(null);

  return (
    <>
      <TimListCard
        timList={[TIM_KIPAPP, TIM_LOKAL]}
        isLoading={false}
        hasSearch={false}
        isAdminUser={isAdminUser}
        currentPegawaiId={currentPegawaiId}
        page={1}
        totalTim={2}
        totalPages={1}
        onPageChange={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        onAddMember={() => {}}
        onManageMembers={() => {}}
        onOpenCreate={() => {}}
        onImportKipapp={(tim) => setImportTim(tim)}
      />
      {importTim && importTim.kipappTimId && (
        <KipappTeamImportDialog
          open={true}
          onOpenChange={(open) => {
            if (!open) setImportTim(null);
          }}
          teams={[{ id: importTim.id, name: importTim.name, kipappTimId: importTim.kipappTimId }]}
          defaultYear={2026}
        />
      )}
    </>
  );
}

function renderWithProviders(ui: React.ReactNode, bridge: FakeKipappBridge) {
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
        {ui}
      </KipappBridgeProvider>
    </QueryClientProvider>,
  );
}

const originalFetch = globalThis.fetch;

beforeEach(() => {
  currentSessionPegawai = KETUA_PEGAWAI;
  globalThis.fetch = originalFetch;
});

afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe('Impor KIPAPP kontekstual Ketua Tim', () => {
  it('Ketua Tim aktif melihat tombol Impor dari KIPAPP hanya pada tim bertaut kipappTimId dan dapat memicu impor 1-klik 3 scope', async () => {
    const bridge = new FakeKipappBridge({
      state: 'connected',
      activeProfile: MATCHING_PROFILE,
      importScopePayloads: {
        tim_matriks: [{ timkerjaid: '61088', namatim: 'Tim Neraca Wilayah' }],
        proyek: [{ timkerjaid: '61088', proyekid: '398951' }],
        rk_proyek: [{ timkerjaid: '61088', rkproyekid: '901001' }],
      },
    });

    const receivedCalls: Array<{ scope: string; timId?: string }> = [];
    globalThis.fetch = mock(async (url: string, init?: RequestInit) => {
      if (String(url).includes('/api/v1/periode')) {
        return new Response(
          JSON.stringify({ success: true, data: [{ id: 'p-2026', year: 2026, isActive: true }] }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }
      const body = JSON.parse(String(init?.body ?? '{}')) as { scope: string; timId?: string };
      receivedCalls.push({ scope: body.scope, timId: body.timId });
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            batchId: `batch-${body.scope}`,
            rawPayloadId: `raw-${body.scope}`,
            status: body.scope === 'tim_matriks' ? 'PARTIAL' : 'OK',
            counters: { inserted: 1, updated: 0, skipped: 0, failed: 0 },
            errorDetails: body.scope === 'tim_matriks'
              ? [{ entryIndex: 0, code: 'PEGAWAI_UNRESOLVED', message: 'Orang Baru (NIP 199001012015011001) belum terdaftar di Kinara' }]
              : [],
            reused: false,
            warnings: [],
          },
        }),
        { status: 201, headers: { 'content-type': 'application/json' } },
      );
    }) as unknown as typeof fetch;

    renderWithProviders(
      <TimImportHarness currentPegawaiId="peg-ketua-a" isAdminUser={false} />,
      bridge,
    );

    // Hanya Tim Neraca Wilayah (kipappTimId != null) yang menampilkan tombol impor; Tim Internal Lokal tidak.
    const timKipappBtn = screen.getByRole('button', {
      name: /Impor dari KIPAPP untuk tim Tim Neraca Wilayah/i,
    });
    expect(timKipappBtn).toBeTruthy();
    expect(
      screen.queryByRole('button', {
        name: /Impor dari KIPAPP untuk tim Tim Internal Lokal/i,
      }),
    ).toBeNull();

    // Buka dialog impor kontekstual tim
    await act(async () => {
      fireEvent.click(timKipappBtn);
    });

    // Tunggu Identity Guard terverifikasi lalu klik tombol Impor 1-klik di dialog
    const runBtn = await waitFor(() => {
      const btn = screen.getByRole('button', { name: /^Impor dari KIPAPP$/i });
      expect((btn as HTMLButtonElement).disabled).toBe(false);
      return btn;
    });

    await act(async () => {
      fireEvent.click(runBtn);
    });

    await waitFor(() => {
      expect(receivedCalls).toEqual([
        { scope: 'tim_matriks', timId: 'tim-a' },
        { scope: 'proyek', timId: 'tim-a' },
        { scope: 'rk_proyek', timId: 'tim-a' },
      ]);
    });

    await waitFor(() => {
      expect(screen.getByText(/3 baru/i)).toBeTruthy();
    });
    // Ketua Tim ikut melihat siapa yang dilewati.
    expect(screen.getByText('Pegawai belum terdaftar (1):')).toBeTruthy();
    expect(screen.getByText(/Orang Baru/)).toBeTruthy();
  });

  it('anggota biasa (isKetua = false) TIDAK melihat tombol Impor dari KIPAPP', () => {
    const bridge = new FakeKipappBridge({ state: 'connected', activeProfile: MATCHING_PROFILE });

    renderWithProviders(
      <TimImportHarness currentPegawaiId="peg-member" isAdminUser={false} />,
      bridge,
    );

    expect(screen.queryByRole('button', { name: /Impor dari KIPAPP/i })).toBeNull();
  });

  it('Kepala/Bagian Umum melihat tombol Impor dari KIPAPP pada tim bertaut kipappTimId, bukan tim lokal', () => {
    const bridge = new FakeKipappBridge({ state: 'connected', activeProfile: MATCHING_PROFILE });

    renderWithProviders(
      <TimImportHarness currentPegawaiId="peg-admin" isAdminUser={true} />,
      bridge,
    );

    expect(
      screen.getByRole('button', { name: /Impor dari KIPAPP untuk tim Tim Neraca Wilayah/i }),
    ).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: /Impor dari KIPAPP untuk tim Tim Internal Lokal/i }),
    ).toBeNull();
  });

  it('ProyekToolbar menampilkan tombol Impor dari KIPAPP hanya ketika onImportKipapp diberikan', () => {
    const onImportKipapp = mock(() => {});
    const { rerender } = render(
      <ProyekToolbar
        searchQuery=""
        onSearchChange={() => {}}
        filterStatus="all"
        onFilterChange={() => {}}
        activeView="table"
        onViewChange={() => {}}
        onViewTabKeyDown={() => {}}
        onImportKipapp={onImportKipapp}
      />,
    );

    const btn = screen.getByRole('button', { name: /Impor dari KIPAPP/i });
    fireEvent.click(btn);
    expect(onImportKipapp).toHaveBeenCalledTimes(1);

    rerender(
      <ProyekToolbar
        searchQuery=""
        onSearchChange={() => {}}
        filterStatus="all"
        onFilterChange={() => {}}
        activeView="table"
        onViewChange={() => {}}
        onViewTabKeyDown={() => {}}
      />,
    );
    expect(screen.queryByRole('button', { name: /Impor dari KIPAPP/i })).toBeNull();
  });
});
