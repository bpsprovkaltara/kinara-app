import { beforeEach, describe, expect, it, mock } from 'bun:test';
import { render, screen } from '@testing-library/react';
import { FakeKipappBridge } from '@/shared/kipapp-bridge/fake-bridge';
import { KipappBridgeProvider } from '@/presentation/providers/kipapp-bridge-provider';

let activeRole: string | undefined = 'PPK';

mock.module('next-auth/react', () => ({
  useSession: () => ({
    status: 'authenticated',
    data: {
      user: {
        pegawai: {
          id: 'peg-1',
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

function renderIntegrasiPage(bridge: FakeKipappBridge) {
  return render(
    <KipappBridgeProvider
      bridge={bridge}
      config={TEST_CONFIG}
      browserSupport={{ supported: true }}
    >
      <IntegrasiKipappPage />
    </KipappBridgeProvider>,
  );
}

beforeEach(() => {
  activeRole = 'PPK';
});

describe('halaman Integrasi KIPAPP (/integrasi/kipapp)', () => {
  it('menampilkan kartu status koneksi KIPAPP untuk peran PPK', async () => {
    activeRole = 'PPK';
    const bridge = new FakeKipappBridge({ state: 'connected', version: '0.1.0' });
    renderIntegrasiPage(bridge);

    expect(await screen.findByText('Status Ekstensi Jembatan KIPAPP')).toBeTruthy();
    expect(await screen.findByText('Terhubung')).toBeTruthy();
  });

  it('menampilkan kartu status koneksi KIPAPP untuk peran ADMIN_HR', async () => {
    activeRole = 'ADMIN_HR';
    const bridge = new FakeKipappBridge({ state: 'unavailable' });
    renderIntegrasiPage(bridge);

    expect(await screen.findByText('Status Ekstensi Jembatan KIPAPP')).toBeTruthy();
    expect(await screen.findByText('Belum terpasang')).toBeTruthy();
  });

  it('menolak akses untuk peran PEGAWAI biasa dan tidak menampilkan kartu jembatan', () => {
    activeRole = 'PEGAWAI';
    const bridge = new FakeKipappBridge({ state: 'connected', version: '0.1.0' });
    renderIntegrasiPage(bridge);

    expect(screen.getByText('Akses Terbatas')).toBeTruthy();
    expect(screen.queryByText('Status Ekstensi Jembatan KIPAPP')).toBeNull();
  });
});
