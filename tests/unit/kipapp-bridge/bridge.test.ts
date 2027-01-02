import { describe, expect, it, mock } from 'bun:test';
import {
  ChromeExtensionKipappBridge,
  resolveDefaultKipappBridge,
  type ChromeRuntimeTransport,
} from '@/shared/kipapp-bridge/bridge';
import { FakeKipappBridge } from '@/shared/kipapp-bridge/fake-bridge';

describe('ChromeExtensionKipappBridge', () => {
  it('mengembalikan EXTENSION_UNAVAILABLE bila extensionId kosong', async () => {
    const bridge = new ChromeExtensionKipappBridge({ extensionId: '' });
    const res = await bridge.ping();

    expect(res).toEqual({
      ok: false,
      error: expect.objectContaining({ code: 'EXTENSION_UNAVAILABLE' }),
    });
  });

  it('mengembalikan EXTENSION_UNAVAILABLE bila runtime Chrome tidak tersedia', async () => {
    const bridge = new ChromeExtensionKipappBridge({
      extensionId: 'ext-id-123',
      getRuntime: () => undefined,
    });
    const res = await bridge.ping();

    expect(res).toEqual({
      ok: false,
      error: expect.objectContaining({ code: 'EXTENSION_UNAVAILABLE' }),
    });
  });

  it('mengirim PING ke ekstensi dan mengembalikan respons berhasil', async () => {
    const sendMessage = mock(
      (
        _extId: string,
        _message: unknown,
        callback: (response: unknown) => void,
      ) => {
        callback({
          ok: true,
          data: { version: '0.1.0', protocolVersion: 1, capabilities: ['PING'] },
        });
      },
    );
    const runtime: ChromeRuntimeTransport = { sendMessage };

    const bridge = new ChromeExtensionKipappBridge({
      extensionId: 'ext-id-123',
      getRuntime: () => runtime,
    });

    const res = await bridge.ping();

    expect(sendMessage).toHaveBeenCalledWith(
      'ext-id-123',
      { type: 'PING' },
      expect.any(Function),
    );
    expect(res).toEqual({
      ok: true,
      data: { version: '0.1.0', protocolVersion: 1, capabilities: ['PING'] },
    });
  });

  it('mengembalikan EXTENSION_UNAVAILABLE bila chrome.runtime.lastError terisi', async () => {
    const runtime: ChromeRuntimeTransport = {
      lastError: { message: 'Could not establish connection. Receiving end does not exist.' },
      sendMessage: (_extId, _message, callback) => {
        callback(undefined);
      },
    };

    const bridge = new ChromeExtensionKipappBridge({
      extensionId: 'ext-id-123',
      getRuntime: () => runtime,
    });

    const res = await bridge.ping();

    expect(res).toEqual({
      ok: false,
      error: expect.objectContaining({ code: 'EXTENSION_UNAVAILABLE' }),
    });
  });

  it('mengembalikan TIMEOUT bila ekstensi tidak merespons melewati batas waktu', async () => {
    const runtime: ChromeRuntimeTransport = {
      sendMessage: () => {
        // sengaja tidak memanggil callback
      },
    };

    const bridge = new ChromeExtensionKipappBridge({
      extensionId: 'ext-id-123',
      timeoutMs: 25,
      getRuntime: () => runtime,
    });

    const res = await bridge.ping();

    expect(res).toEqual({
      ok: false,
      error: expect.objectContaining({ code: 'TIMEOUT' }),
    });
  });

  it('mengirim GET_ACTIVE_PROFILE ke ekstensi dan mengembalikan profil aktif KIPAPP', async () => {
    const profile = {
      kipappPegawaiId: '119403',
      nip: '197712082000121002',
      nipBps: '340016185',
      nama: 'Dr. Mustaqim',
      jabatan: 'Kepala BPS Provinsi',
      unitKerja: 'BPS Provinsi Kalimantan Utara',
    };
    const sendMessage = mock(
      (_extId: string, _message: unknown, callback: (response: unknown) => void) => {
        callback({ ok: true, data: profile });
      },
    );
    const bridge = new ChromeExtensionKipappBridge({
      extensionId: 'ext-id-123',
      getRuntime: () => ({ sendMessage }),
    });

    const res = await bridge.getActiveProfile();

    expect(sendMessage).toHaveBeenCalledWith(
      'ext-id-123',
      { type: 'GET_ACTIVE_PROFILE' },
      expect.any(Function),
    );
    expect(res).toEqual({ ok: true, data: profile });
  });

  it('mengirim FETCH_IMPORT_SCOPE ke ekstensi dan mengembalikan payload mentah scope', async () => {
    const scopeResponse = {
      scope: 'proyek' as const,
      tahun: 2026,
      payload: [{ proyekid: '398951' }],
      externalKey: 'kipapp:proyek:2026:61270',
    };
    const sendMessage = mock(
      (_extId: string, _message: unknown, callback: (response: unknown) => void) => {
        callback({ ok: true, data: scopeResponse });
      },
    );
    const bridge = new ChromeExtensionKipappBridge({
      extensionId: 'ext-id-123',
      getRuntime: () => ({ sendMessage }),
    });

    const res = await bridge.fetchImportScope({
      scope: 'proyek',
      tahun: 2026,
      timkerjaid: '61270',
    });

    expect(sendMessage).toHaveBeenCalledWith(
      'ext-id-123',
      {
        type: 'FETCH_IMPORT_SCOPE',
        payload: { scope: 'proyek', tahun: 2026, timkerjaid: '61270' },
      },
      expect.any(Function),
    );
    expect(res).toEqual({ ok: true, data: scopeResponse });
  });

  it('mengirim SAVE_PELAKSANAAN dengan batas waktu sendiri yang lebih lama dari timeoutMs default', async () => {
    const sendMessage = mock(
      (_extId: string, _message: unknown, callback: (response: unknown) => void) => {
        setTimeout(() => {
          callback({ ok: true, data: { externalId: 'keg-77', operation: 'create' } });
        }, 45);
      },
    );
    const bridge = new ChromeExtensionKipappBridge({
      extensionId: 'ext-id-123',
      timeoutMs: 15,
      getRuntime: () => ({ sendMessage }),
    });

    const res = await bridge.savePelaksanaan({
      tahun: 2026, skpId: '1001', rkId: '2001', kegiatan: 'Pengolahan Susenas', tanggal: '2026-03-25', tanggalSelesai: '2026-03-31',
      progres: 100, capaian: 'Data bersih', dataDukung: null, masukCapaianSkp: false, externalId: null,
    });

    expect(res).toEqual({
      ok: true,
      data: { externalId: 'keg-77', operation: 'create' },
    });
    expect(sendMessage).toHaveBeenCalledWith(
      'ext-id-123',
      expect.objectContaining({ type: 'SAVE_PELAKSANAAN' }),
      expect.any(Function),
    );
  });
});

describe('FakeKipappBridge', () => {
  it('mendukung perubahan status secara dinamis untuk pengujian otomatis', async () => {
    const fake = new FakeKipappBridge({ state: 'unavailable' });

    expect(await fake.ping()).toEqual({
      ok: false,
      error: expect.objectContaining({ code: 'EXTENSION_UNAVAILABLE' }),
    });

    fake.setConnected('0.2.0', ['PING', 'GET_ACTIVE_PROFILE']);
    expect(await fake.ping()).toEqual({
      ok: true,
      data: {
        version: '0.2.0',
        protocolVersion: 2,
        capabilities: ['PING', 'GET_ACTIVE_PROFILE'],
      },
    });
  });

  it('mendukung simulasi profil aktif, sesi belum login, dan galat pada getActiveProfile', async () => {
    const fake = new FakeKipappBridge({ state: 'connected' });

    fake.setUnauthenticatedKipapp();
    expect(await fake.getActiveProfile()).toEqual({
      ok: false,
      error: expect.objectContaining({ code: 'UNAUTHENTICATED_KIPAPP' }),
    });

    fake.setActiveProfile({
      kipappPegawaiId: '119403',
      nip: '197712082000121002',
      nipBps: '340016185',
      nama: 'Dr. Mustaqim',
      jabatan: 'Kepala BPS Provinsi',
      unitKerja: null,
    });
    expect(await fake.getActiveProfile()).toEqual({
      ok: true,
      data: expect.objectContaining({ kipappPegawaiId: '119403', nip: '197712082000121002' }),
    });

    fake.setActiveProfileError('NETWORK_ERROR', 'Server KIPAPP sedang sibuk.');
    expect(await fake.getActiveProfile()).toEqual({
      ok: false,
      error: { code: 'NETWORK_ERROR', message: 'Server KIPAPP sedang sibuk.' },
    });
  });

  it('mendukung simulasi payload dan galat pada fetchImportScope', async () => {
    const fake = new FakeKipappBridge({ state: 'connected' });

    fake.setImportScopePayload('tim_matriks', [{ timkerjaid: '61088' }]);
    expect(await fake.fetchImportScope({ scope: 'tim_matriks', tahun: 2026 })).toEqual({
      ok: true,
      data: {
        scope: 'tim_matriks',
        tahun: 2026,
        payload: [{ timkerjaid: '61088' }],
        externalKey: 'kipapp:tim_matriks:2026',
      },
    });

    fake.setImportScopeError('proyek', 'UNAUTHENTICATED_KIPAPP', 'Sesi KIPAPP habis.');
    expect(await fake.fetchImportScope({ scope: 'proyek', tahun: 2026 })).toEqual({
      ok: false,
      error: { code: 'UNAUTHENTICATED_KIPAPP', message: 'Sesi KIPAPP habis.' },
    });
  });
});

describe('resolveDefaultKipappBridge', () => {
  it('menggunakan FakeKipappBridge saat devFixtureMode aktif', async () => {
    const bridge = resolveDefaultKipappBridge({
      extensionId: '',
      installUrl: 'https://chromewebstore.google.com/',
      minExtensionVersion: '0.1.0',
      kipappUrl: 'https://kipapp.bps.go.id',
      devFixtureMode: true,
    });

    const res = await bridge.ping();
    expect(res).toEqual({
      ok: true,
      data: expect.objectContaining({ version: '0.3.0', protocolVersion: 2 }),
    });
  });

  it('menggunakan ChromeExtensionKipappBridge saat devFixtureMode tidak aktif', async () => {
    const bridge = resolveDefaultKipappBridge({
      extensionId: '',
      installUrl: 'https://chromewebstore.google.com/',
      minExtensionVersion: '0.1.0',
      kipappUrl: 'https://kipapp.bps.go.id',
      devFixtureMode: false,
    });

    expect(bridge).toBeInstanceOf(ChromeExtensionKipappBridge);
  });

  it('mengabaikan window.__KINARA_KIPAPP_BRIDGE__ pada NODE_ENV=production dan tetap memakainya di non-production', () => {
    const injectedBridge = new FakeKipappBridge({ state: 'connected' });
    const env = process.env as Record<string, string | undefined>;
    const prevNodeEnv = env.NODE_ENV;
    const prevWindow = (globalThis as { window?: unknown }).window;

    try {
      (globalThis as { window?: unknown }).window = {
        __KINARA_KIPAPP_BRIDGE__: injectedBridge,
      };

      const cfg = {
        extensionId: 'ext-prod',
        installUrl: 'https://chromewebstore.google.com/',
        minExtensionVersion: '0.1.0',
        kipappUrl: 'https://kipapp.bps.go.id',
        devFixtureMode: false,
      };

      env.NODE_ENV = 'test';
      expect(resolveDefaultKipappBridge(cfg)).toBe(injectedBridge);

      env.NODE_ENV = 'production';
      expect(resolveDefaultKipappBridge(cfg)).toBeInstanceOf(ChromeExtensionKipappBridge);
    } finally {
      env.NODE_ENV = prevNodeEnv;
      if (prevWindow === undefined) {
        delete (globalThis as { window?: unknown }).window;
      } else {
        (globalThis as { window?: unknown }).window = prevWindow;
      }
    }
  });
});
