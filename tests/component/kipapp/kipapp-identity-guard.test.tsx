import { beforeEach, describe, expect, it, mock } from 'bun:test';
import { act, createEvent, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { FakeKipappBridge } from '@/shared/kipapp-bridge/fake-bridge';
import type { KipappActiveProfile, KipappBridgeResponse } from '@/shared/kipapp-bridge/protocol';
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

const KIPAPP_COCOK: KipappActiveProfile = {
  kipappPegawaiId: '119403',
  nip: '197712082000121002',
  nipBps: '340016185',
  nama: 'Dr. Mustaqim SST., SE., M.Si.',
  jabatan: 'Kepala BPS Provinsi',
  unitKerja: 'BPS Provinsi Kalimantan Utara',
};

let currentSessionPegawai: typeof KINARA_PEGAWAI | undefined = KINARA_PEGAWAI;

mock.module('next-auth/react', () => ({
  useSession: () => ({
    status: 'authenticated',
    data: {
      user: {
        id: 'user-1',
        pegawai: currentSessionPegawai,
      },
    },
  }),
}));

const { KipappConnectionCard } = await import(
  '@/presentation/components/kipapp/kipapp-connection-card'
);
const { useKipappIdentityGuard } = await import(
  '@/presentation/hooks/use-kipapp-identity-guard'
);

const TEST_CONFIG: KipappExtensionConfig = {
  extensionId: 'test-ext-id',
  installUrl: 'https://chromewebstore.google.com/detail/kinara-kipapp-bridge/test-ext-id',
  minExtensionVersion: '0.1.0',
  kipappUrl: 'https://kipapp.bps.go.id',
  devFixtureMode: false,
};

function GuardedActionHarness({ onActionExecuted }: { onActionExecuted: () => void }) {
  const guard = useKipappIdentityGuard();

  const handleRun = async () => {
    const check = await guard.assertCanProceed();
    if (!check.ok) return;
    onActionExecuted();
  };

  return (
    <div>
      <KipappConnectionCard />
      <button type="button" onClick={() => void handleRun()} disabled={!guard.canProceed}>
        Jalankan Aksi KIPAPP
      </button>
      <button type="button" onClick={() => void handleRun()}>
        Paksa Panggil Guard
      </button>
    </div>
  );
}

function renderHarness(bridge: FakeKipappBridge, onActionExecuted = () => {}) {
  return render(
    <KipappBridgeProvider
      bridge={bridge}
      config={TEST_CONFIG}
      browserSupport={{ supported: true }}
    >
      <GuardedActionHarness onActionExecuted={onActionExecuted} />
    </KipappBridgeProvider>,
  );
}

beforeEach(() => {
  currentSessionPegawai = KINARA_PEGAWAI;
});

describe('Identity Guard — KipappConnectionCard & useKipappIdentityGuard', () => {
  it('skenario 1: sesi KIPAPP belum login menampilkan tombol Buka & Login KIPAPP dan verifikasi ulang otomatis saat tab kembali fokus', async () => {
    const bridge = new FakeKipappBridge({ state: 'connected', version: '0.1.0' });
    bridge.setUnauthenticatedKipapp();

    const onAction = mock(() => {});
    renderHarness(bridge, onAction);

    expect(await screen.findByText('Belum login KIPAPP')).toBeTruthy();
    const loginLink = screen.getByRole('link', { name: /Buka & Login KIPAPP/i });
    expect(loginLink.getAttribute('href')).toBe('https://kipapp.bps.go.id');
    expect(loginLink.getAttribute('target')).toBe('_blank');

    const actionButton = screen.getByRole('button', { name: 'Jalankan Aksi KIPAPP' }) as HTMLButtonElement;
    expect(actionButton.disabled).toBe(true);

    // Programmatic guard juga menolak eksekusi.
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Paksa Panggil Guard' }));
    });
    expect(onAction).not.toHaveBeenCalled();

    // Pengguna login di tab KIPAPP lalu kembali ke tab Web Kinara (focus).
    bridge.setActiveProfile({
      kipappPegawaiId: '119403',
      nip: '197712082000121002',
      nipBps: '340016185',
      nama: 'Dr. Mustaqim SST., SE., M.Si.',
      jabatan: 'Kepala BPS Provinsi',
      unitKerja: 'BPS Provinsi Kalimantan Utara',
    });

    await act(async () => {
      window.dispatchEvent(new Event('focus'));
    });

    expect(await screen.findByText('Akun KIPAPP terverifikasi')).toBeTruthy();
    expect(actionButton.disabled).toBe(false);
  });

  it('skenario 2: akun KIPAPP berbeda memblokir aksi secara visual & programatik serta menampilkan nama dan NIP akun aktif', async () => {
    const bridge = new FakeKipappBridge({
      state: 'connected',
      version: '0.1.0',
      activeProfile: {
        kipappPegawaiId: '999888',
        nip: '199205102015031001',
        nipBps: '340099888',
        nama: 'Budi Santoso',
        jabatan: 'Statistisi Ahli Pertama',
        unitKerja: 'BPS Provinsi Kalimantan Utara',
      },
    });

    const onAction = mock(() => {});
    renderHarness(bridge, onAction);

    expect(await screen.findByText('Akun KIPAPP tidak cocok')).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toContain('Budi Santoso');
    expect(screen.getByRole('alert').textContent).toContain('199205102015031001');

    const actionButton = screen.getByRole('button', { name: 'Jalankan Aksi KIPAPP' }) as HTMLButtonElement;
    expect(actionButton.disabled).toBe(true);

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Paksa Panggil Guard' }));
    });
    expect(onAction).not.toHaveBeenCalled();
  });

  it('skenario 3: akun KIPAPP cocok menampilkan badge terverifikasi dan membuka kunci aksi serta meloloskan assertCanProceed', async () => {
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

    const onAction = mock(() => {});
    renderHarness(bridge, onAction);

    expect(await screen.findByText('Akun KIPAPP terverifikasi')).toBeTruthy();
    expect(screen.getByText(/Dr\. Mustaqim/)).toBeTruthy();
    expect(screen.getByText(/197712082000121002/)).toBeTruthy();

    const actionButton = screen.getByRole('button', { name: 'Jalankan Aksi KIPAPP' }) as HTMLButtonElement;
    expect(actionButton.disabled).toBe(false);

    await act(async () => {
      fireEvent.click(actionButton);
    });
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  /** Verifikasi sekali, lalu tahan jawaban profil: klik aksi, dan mulai pemeriksaan otomatis sebelum klik itu terjawab. */
  async function klikLaluDisusul(onAction: () => void) {
    const cocok = { ok: true as const, data: KIPAPP_COCOK };
    const jawab: Array<(response: KipappBridgeResponse<KipappActiveProfile>) => void> = [];
    let tahan = false;
    const bridge = new FakeKipappBridge({ state: 'connected', version: '0.1.0' });
    bridge.setActiveProfileHandler(async () => (tahan ? new Promise((resolve) => jawab.push(resolve)) : cocok));
    renderHarness(bridge, onAction);
    expect(await screen.findByText('Akun KIPAPP terverifikasi')).toBeTruthy();

    tahan = true;
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Jalankan Aksi KIPAPP' }));
    });
    await act(async () => {
      window.dispatchEvent(new Event('focus'));
    });
    const [jawabKlik, ...jawabSusulan] = jawab;
    expect(jawabSusulan.length).toBeGreaterThan(0);
    await act(async () => jawabKlik(cocok));
    return { cocok, jawabSusulan };
  }

  it('aksi tetap berjalan bila pemeriksaan otomatis menyusul di tengah klik dan akunnya cocok', async () => {
    const onAction = mock(() => {});
    const { cocok, jawabSusulan } = await klikLaluDisusul(onAction);

    // Keputusan menunggu pemeriksaan terbaru, bukan jawaban yang sudah usang.
    expect(onAction).not.toHaveBeenCalled();
    await act(async () => jawabSusulan.forEach((jawab) => jawab(cocok)));
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it('aksi ditolak bila pemeriksaan yang menyusul menemukan akun lain', async () => {
    const onAction = mock(() => {});
    const { jawabSusulan } = await klikLaluDisusul(onAction);

    const akunLain = { ...KIPAPP_COCOK, kipappPegawaiId: '999888', nip: '199205102015031001', nipBps: '340099888' };
    await act(async () => jawabSusulan.forEach((jawab) => jawab({ ok: true, data: akunLain })));
    expect(await screen.findByText('Akun KIPAPP tidak cocok')).toBeTruthy();
    expect(onAction).not.toHaveBeenCalled();
  });

  /** Klik login dengan tab KIPAPP tiruan; pemantau memeriksa tiap 2 detik. */
  async function klikLogin(bukaTab: () => { close: () => void } | null) {
    const bridge = new FakeKipappBridge({ state: 'connected', version: '0.1.0' });
    bridge.setUnauthenticatedKipapp();
    renderHarness(bridge);
    const link = await screen.findByRole('link', { name: /Buka & Login KIPAPP/i });
    const asli = window.open;
    const open = mock(bukaTab);
    window.open = open as unknown as typeof window.open;
    try {
      const click = createEvent.click(link);
      // Cegah happy-dom menavigasi sungguhan; yang diuji ialah apakah komponen mengambil alih klik.
      const diambilAlih = !fireEvent(link, click);
      return { bridge, open, diambilAlih };
    } finally {
      window.open = asli;
    }
  }

  it('login: tab KIPAPP dibuka, tetap terbuka selama belum login, lalu tertutup sendiri setelah akun cocok', async () => {
    const close = mock(() => {});
    const { bridge, open, diambilAlih } = await klikLogin(() => ({ close }));
    expect(diambilAlih).toBe(true);
    expect(open).toHaveBeenCalledWith('https://kipapp.bps.go.id', '_blank');

    await act(async () => { await new Promise((r) => setTimeout(r, 2_200)); });
    expect(close).not.toHaveBeenCalled();

    // Tanpa event focus: pengguna masih berada di tab KIPAPP.
    bridge.setActiveProfile(KIPAPP_COCOK);
    expect(await screen.findByText('Akun KIPAPP terverifikasi', {}, { timeout: 4_000 })).toBeTruthy();
    await waitFor(() => expect(close).toHaveBeenCalledTimes(1));
  }, 12_000);

  it('login: tab KIPAPP dibiarkan terbuka bila yang masuk akun lain, supaya bisa keluar dari akun itu', async () => {
    const close = mock(() => {});
    const { bridge } = await klikLogin(() => ({ close }));
    bridge.setActiveProfile({ ...KIPAPP_COCOK, kipappPegawaiId: '999888', nip: '199205102015031001', nipBps: '340099888' });
    expect(await screen.findByText('Akun KIPAPP tidak cocok', {}, { timeout: 4_000 })).toBeTruthy();
    expect(close).not.toHaveBeenCalled();
  }, 12_000);

  it('login: tautan biasa tetap bekerja bila peramban menolak membuka tab', async () => {
    const { diambilAlih } = await klikLogin(() => null);
    expect(diambilAlih).toBe(false);
  });
});
