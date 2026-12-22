import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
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

describe('halaman /task — KipappConnectionCard untuk pegawai biasa', () => {
  it('menampilkan kartu koneksi dengan CTA Pasang Ekstensi saat ekstensi belum terpasang', async () => {
    const bridge = new FakeKipappBridge({ state: 'unavailable' });
    renderTaskPage(bridge);

    expect(await screen.findByText('Status Ekstensi Jembatan KIPAPP')).toBeTruthy();
    expect(await screen.findByText('Belum terpasang')).toBeTruthy();
    expect(await screen.findByRole('link', { name: /Pasang Ekstensi/i })).toBeTruthy();
  });

  it('menampilkan kartu koneksi dengan CTA Perbarui Ekstensi saat versi ekstensi usang', async () => {
    const bridge = new FakeKipappBridge({ state: 'connected', version: '0.1.0' });
    renderTaskPage(bridge);

    expect(await screen.findByText('Perlu pembaruan')).toBeTruthy();
    expect(await screen.findByRole('link', { name: /Perbarui Ekstensi/i })).toBeTruthy();
  });

  it('menampilkan panduan peramban non-Chromium saat peramban tidak didukung', async () => {
    const bridge = new FakeKipappBridge({ state: 'unavailable' });
    renderTaskPage(bridge, { supported: false, reason: 'NON_CHROMIUM_BROWSER' });

    expect(await screen.findByText('Peramban/perangkat tidak didukung')).toBeTruthy();
    expect(await screen.findByText(/Google Chrome/i)).toBeTruthy();
  });

  it('menyembunyikan kartu koneksi saat ekstensi sudah terhubung dan akun cocok', async () => {
    const bridge = new FakeKipappBridge({
      state: 'connected',
      version: '0.2.0',
      activeProfile: {
        kipappPegawaiId: '119403',
        nip: '197712082000121002',
        nipBps: '340016185',
        nama: 'Pegawai Uji',
        jabatan: 'Statistisi',
        unitKerja: 'BPS',
      },
    });
    renderTaskPage(bridge);

    // Tunggu hingga status bukan checking dan kartu koneksi tidak tampil
    await new Promise((r) => setTimeout(r, 30));
    expect(screen.queryByText('Status Ekstensi Jembatan KIPAPP')).toBeNull();
  });
});
