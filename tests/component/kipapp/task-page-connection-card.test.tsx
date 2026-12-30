import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { FakeKipappBridge } from '@/shared/kipapp-bridge/fake-bridge';
import type { BrowserSupportResult } from '@/shared/kipapp-bridge/browser';
import type { KipappExtensionConfig } from '@/shared/config/kipapp-extension';
import { KipappBridgeProvider } from '@/presentation/providers/kipapp-bridge-provider';

const KINARA_PEGAWAI = {
  id: 'peg-1',
  nip: '197712082000121002',
  nipBps: '340016185',
  kipappPegawaiId: '119403',
  namaLengkap: 'Pegawai Uji',
  jabatan: 'Statistisi',
  role: 'PEGAWAI',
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

const { default: TaskPage } = await import('@/app/(dashboard)/task/page');

const TEST_CONFIG: KipappExtensionConfig = {
  extensionId: 'test-ext-id',
  installUrl: 'https://chromewebstore.google.com/detail/kinara-kipapp-bridge/test-ext-id',
  minExtensionVersion: '0.2.0',
  kipappUrl: 'https://kipapp.bps.go.id',
  devFixtureMode: false,
};

const ACTIVE_PROFILE = {
  kipappPegawaiId: '119403',
  nip: '197712082000121002',
  nipBps: '340016185',
  nama: 'Pegawai Uji',
  jabatan: 'Statistisi',
  unitKerja: 'BPS',
};

const originalFetch = globalThis.fetch;

function jsonRes(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function renderTaskPage(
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
        <TaskPage />
      </KipappBridgeProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  globalThis.fetch = mock(async () =>
    jsonRes({ success: true, data: [], total: 0 }),
  ) as unknown as typeof fetch;
});

afterEach(() => {
  globalThis.fetch = originalFetch;
});

/** Buka rincian status KIPAPP lewat tombol ringkasnya. */
async function openStatus(name: string | RegExp) {
  const trigger = await screen.findByRole('button', { name });
  await act(async () => {
    fireEvent.click(trigger);
  });
}

describe('halaman /task — status ringkas KIPAPP untuk pegawai biasa', () => {
  it('menampilkan satu tombol status, dan CTA Pasang Ekstensi hanya setelah dibuka', async () => {
    const bridge = new FakeKipappBridge({ state: 'unavailable' });
    renderTaskPage(bridge);

    expect(await screen.findByRole('button', { name: 'KIPAPP: ekstensi belum terpasang' })).toBeTruthy();
    // Kartu besar tidak lagi berada di atas daftar aktivitas.
    expect(screen.queryByText('Status Ekstensi Jembatan KIPAPP')).toBeNull();
    expect(screen.queryByRole('link', { name: /Pasang Ekstensi/i })).toBeNull();

    await openStatus('KIPAPP: ekstensi belum terpasang');
    const install = await screen.findByRole('link', { name: /Pasang Ekstensi/i });
    expect(install.getAttribute('href')).toBe(TEST_CONFIG.installUrl);
    expect(screen.getByRole('button', { name: 'Periksa Ulang' })).toBeTruthy();
  });

  it('Periksa Ulang di rincian menghilangkan status setelah ekstensi terpasang dan akun cocok', async () => {
    const bridge = new FakeKipappBridge({ state: 'unavailable', activeProfile: ACTIVE_PROFILE });
    renderTaskPage(bridge);

    await openStatus('KIPAPP: ekstensi belum terpasang');
    bridge.setConnected('0.2.0');
    const recheck = await screen.findByRole('button', { name: 'Periksa Ulang' });
    await act(async () => {
      fireEvent.click(recheck);
    });

    await waitFor(() => expect(screen.queryByText(/^KIPAPP:/)).toBeNull());
  });

  it('menampilkan status perlu diperbarui dengan CTA Perbarui Ekstensi saat versi ekstensi usang', async () => {
    const bridge = new FakeKipappBridge({ state: 'connected', version: '0.1.0' });
    renderTaskPage(bridge);

    await openStatus('KIPAPP: ekstensi perlu diperbarui');
    expect(await screen.findByRole('link', { name: /Perbarui Ekstensi/i })).toBeTruthy();
  });

  it('menampilkan panduan peramban non-Chromium saat peramban tidak didukung', async () => {
    const bridge = new FakeKipappBridge({ state: 'unavailable' });
    renderTaskPage(bridge, { supported: false, reason: 'NON_CHROMIUM_BROWSER' });

    await openStatus('KIPAPP: peramban tidak didukung');
    expect(await screen.findByText(/Google Chrome/i)).toBeTruthy();
  });

  it('menampilkan status khusus komputer pada perangkat mobile', async () => {
    const bridge = new FakeKipappBridge({ state: 'unavailable' });
    renderTaskPage(bridge, { supported: false, reason: 'MOBILE_DEVICE' });

    await openStatus('KIPAPP: hanya di komputer');
    expect(await screen.findByText(/tidak tersedia pada perangkat mobile/i)).toBeTruthy();
  });

  it('menampilkan status belum login beserta tautan login KIPAPP', async () => {
    const bridge = new FakeKipappBridge({
      state: 'connected',
      version: '0.2.0',
      activeProfileResponse: {
        ok: false,
        error: { code: 'UNAUTHENTICATED_KIPAPP', message: 'Belum login KIPAPP.' },
      },
    });
    renderTaskPage(bridge);

    await openStatus('KIPAPP: belum login');
    const login = await screen.findByRole('link', { name: /Login KIPAPP/i });
    expect(login.getAttribute('href')).toBe(TEST_CONFIG.kipappUrl);
    expect(screen.getByRole('button', { name: 'Periksa Ulang Sesi' })).toBeTruthy();
  });

  it('menampilkan peringatan akun tidak cocok saat sesi KIPAPP milik pegawai lain', async () => {
    const bridge = new FakeKipappBridge({
      state: 'connected',
      version: '0.2.0',
      activeProfile: {
        ...ACTIVE_PROFILE,
        kipappPegawaiId: '999999',
        nip: '190001012000011999',
        nipBps: '999999999',
        nama: 'Pegawai Lain',
      },
    });
    renderTaskPage(bridge);

    await openStatus('KIPAPP: akun tidak cocok');
    expect(await screen.findByText(/Aksi Impor dan Kirim diblokir/i)).toBeTruthy();
  });

  const KIRIM_SEMUA = { name: 'Kirim semua yang siap dikirim' };

  it('menyembunyikan Kirim dan menjelaskannya bila ekstensi terpasang belum bisa mengirim, walau belum login KIPAPP', async () => {
    const bridge = new FakeKipappBridge({
      state: 'connected',
      version: '0.2.0',
      capabilities: ['PING', 'GET_ACTIVE_PROFILE', 'FETCH_IMPORT_SCOPE'],
    });
    renderTaskPage(bridge);

    await openStatus('KIPAPP: Kirim belum tersedia');
    expect(await screen.findByText(/pelaksanaan masih diisi langsung di KIPAPP/)).toBeTruthy();
    expect(screen.queryByRole('link', { name: /Login KIPAPP/i })).toBeNull();
    expect(screen.queryByRole('button', KIRIM_SEMUA)).toBeNull();
  });

  it('tetap menawarkan Kirim bila ekstensi mendukungnya', async () => {
    renderTaskPage(new FakeKipappBridge({ state: 'connected', version: '0.2.0', activeProfile: ACTIVE_PROFILE }));
    await waitFor(() => expect(screen.queryByText(/^KIPAPP:/)).toBeNull());
    expect(screen.getByRole('button', KIRIM_SEMUA)).toBeTruthy();
  });

  it('tidak menampilkan status apa pun saat ekstensi sudah terhubung dan akun cocok', async () => {
    const bridge = new FakeKipappBridge({
      state: 'connected',
      version: '0.2.0',
      activeProfile: ACTIVE_PROFILE,
    });
    renderTaskPage(bridge);

    await waitFor(() => expect(screen.queryByText(/^KIPAPP:/)).toBeNull());
    // Verifikasi akun berjalan setelah ping; pastikan status tidak muncul lagi sesudahnya.
    await act(async () => {
      await new Promise((r) => setTimeout(r, 30));
    });
    expect(screen.queryByText(/^KIPAPP:/)).toBeNull();
    expect(screen.queryByText('Status Ekstensi Jembatan KIPAPP')).toBeNull();
  });
});
