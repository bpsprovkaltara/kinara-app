import { describe, expect, it, mock } from 'bun:test';
import { renderToString } from 'react-dom/server';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { FakeKipappBridge } from '@/shared/kipapp-bridge/fake-bridge';
import type { KipappExtensionConfig } from '@/shared/config/kipapp-extension';
import type { BrowserSupportResult } from '@/shared/kipapp-bridge/browser';
import { KipappBridgeProvider } from '@/presentation/providers/kipapp-bridge-provider';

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
          namaLengkap: 'Dr. Mustaqim',
          jabatan: 'Kepala BPS Provinsi',
          role: 'KEPALA',
        },
      },
    },
  }),
}));

const { KipappConnectionCard } = await import(
  '@/presentation/components/kipapp/kipapp-connection-card'
);

const TEST_CONFIG: KipappExtensionConfig = {
  extensionId: 'test-ext-id',
  installUrl: 'https://chromewebstore.google.com/detail/kinara-kipapp-bridge/test-ext-id',
  minExtensionVersion: '0.1.0',
  kipappUrl: 'https://kipapp.bps.go.id',
  devFixtureMode: false,
};

function renderConnectionCard(options: {
  bridge: FakeKipappBridge;
  config?: KipappExtensionConfig;
  browserSupport?: BrowserSupportResult;
}) {
  return render(
    <KipappBridgeProvider
      bridge={options.bridge}
      config={options.config ?? TEST_CONFIG}
      browserSupport={options.browserSupport ?? { supported: true }}
    >
      <KipappConnectionCard />
    </KipappBridgeProvider>,
  );
}

describe('KipappConnectionCard', () => {
  it('render awal server (peramban tak dikenal) sama dengan render awal peramban, agar hidrasi cocok', () => {
    const html = (browserSupport: BrowserSupportResult) => renderToString(
      <KipappBridgeProvider bridge={new FakeKipappBridge({ state: 'connected' })} config={TEST_CONFIG} browserSupport={browserSupport}>
        <KipappConnectionCard />
      </KipappBridgeProvider>,
    );
    expect(html({ supported: false, reason: 'NON_CHROMIUM_BROWSER' })).toBe(html({ supported: true }));
  });

  it('menampilkan status Terhubung beserta versi ekstensi ketika versi memenuhi minimum', async () => {
    const bridge = new FakeKipappBridge({ state: 'connected', version: '0.1.0' });
    renderConnectionCard({ bridge });

    expect(await screen.findByText('Terhubung')).toBeTruthy();
    expect(screen.getByText(/v0\.1\.0/)).toBeTruthy();
    expect(screen.queryByRole('link', { name: /Pasang Ekstensi/i })).toBeNull();
  });

  it('menampilkan status Belum terpasang dan tautan Pasang Ekstensi (1 Klik) ke Chrome Web Store', async () => {
    const bridge = new FakeKipappBridge({ state: 'unavailable' });
    renderConnectionCard({ bridge });

    expect(await screen.findByText('Belum terpasang')).toBeTruthy();
    const installLink = screen.getByRole('link', { name: 'Pasang Ekstensi (1 Klik)' });
    expect(installLink.getAttribute('href')).toBe(TEST_CONFIG.installUrl);
    expect(installLink.getAttribute('target')).toBe('_blank');
  });

  it('tidak menyuruh memasang ekstensi bila Kinara belum diberi ID ekstensi', async () => {
    renderConnectionCard({
      bridge: new FakeKipappBridge({ state: 'unavailable' }),
      config: { ...TEST_CONFIG, extensionId: '' },
    });

    expect(await screen.findByText('Belum tersedia')).toBeTruthy();
    expect(screen.getByText(/Tidak ada yang perlu Anda pasang/)).toBeTruthy();
    expect(screen.queryByRole('link', { name: /Pasang Ekstensi/i })).toBeNull();
  });

  it('menampilkan status Perlu pembaruan, menahan aksi, dan menampilkan tautan Perbarui Ekstensi', async () => {
    const bridge = new FakeKipappBridge({ state: 'connected', version: '0.1.0' });
    renderConnectionCard({
      bridge,
      config: { ...TEST_CONFIG, minExtensionVersion: '0.2.0' },
    });

    expect(await screen.findByText('Perlu pembaruan')).toBeTruthy();
    expect(screen.getByText(/v0\.1\.0/)).toBeTruthy();
    expect(screen.getByText(/v0\.2\.0/)).toBeTruthy();
    const updateLink = screen.getByRole('link', { name: 'Perbarui Ekstensi' });
    expect(updateLink.getAttribute('href')).toBe(TEST_CONFIG.installUrl);
  });

  it('menampilkan status Peramban/perangkat tidak didukung tanpa CTA pasang dan menyarankan Chrome/Edge desktop', async () => {
    const bridge = new FakeKipappBridge({ state: 'unavailable' });
    renderConnectionCard({
      bridge,
      browserSupport: { supported: false, reason: 'NON_CHROMIUM_BROWSER' },
    });

    expect(await screen.findByText('Peramban/perangkat tidak didukung')).toBeTruthy();
    expect(screen.getByText(/Google Chrome/i)).toBeTruthy();
    expect(screen.getByText(/Microsoft Edge/i)).toBeTruthy();
    expect(screen.queryByRole('link', { name: /Pasang Ekstensi/i })).toBeNull();
  });

  it('otomatis memeriksa ulang saat tab kembali fokus dan beralih ke Terhubung tanpa popup', async () => {
    const bridge = new FakeKipappBridge({ state: 'unavailable' });
    renderConnectionCard({ bridge });

    expect(await screen.findByText('Belum terpasang')).toBeTruthy();

    // Pengguna selesai memasang ekstensi di tab Chrome Web Store lalu kembali ke tab Web Kinara.
    bridge.setConnected('0.1.0');
    await act(async () => {
      window.dispatchEvent(new Event('focus'));
    });

    expect(await screen.findByText('Terhubung')).toBeTruthy();
    expect(screen.getByText(/v0\.1\.0/)).toBeTruthy();
  });

  it('otomatis memeriksa ulang saat visibilitychange kembali visible', async () => {
    const bridge = new FakeKipappBridge({ state: 'unavailable' });
    renderConnectionCard({ bridge });

    expect(await screen.findByText('Belum terpasang')).toBeTruthy();

    bridge.setConnected('0.1.0');
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      value: 'visible',
    });
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
    });

    expect(await screen.findByText('Terhubung')).toBeTruthy();
  });

  it('memeriksa ulang saat tombol Periksa Ulang ditekan secara manual', async () => {
    const bridge = new FakeKipappBridge({ state: 'unavailable' });
    renderConnectionCard({ bridge });

    expect(await screen.findByText('Belum terpasang')).toBeTruthy();

    bridge.setConnected('0.1.0');
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Periksa Ulang' }));
    });

    expect(await screen.findByText('Terhubung')).toBeTruthy();
  });
});
