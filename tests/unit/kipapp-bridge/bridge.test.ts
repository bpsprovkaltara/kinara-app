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
        protocolVersion: 1,
        capabilities: ['PING', 'GET_ACTIVE_PROFILE'],
      },
    });
  });
});

describe('resolveDefaultKipappBridge', () => {
  it('menggunakan FakeKipappBridge saat devFixtureMode aktif', async () => {
    const bridge = resolveDefaultKipappBridge({
      extensionId: '',
      installUrl: 'https://chromewebstore.google.com/',
      minExtensionVersion: '0.1.0',
      devFixtureMode: true,
    });

    const res = await bridge.ping();
    expect(res).toEqual({
      ok: true,
      data: expect.objectContaining({ version: '0.1.0', protocolVersion: 1 }),
    });
  });

  it('menggunakan ChromeExtensionKipappBridge saat devFixtureMode tidak aktif', async () => {
    const bridge = resolveDefaultKipappBridge({
      extensionId: '',
      installUrl: 'https://chromewebstore.google.com/',
      minExtensionVersion: '0.1.0',
      devFixtureMode: false,
    });

    expect(bridge).toBeInstanceOf(ChromeExtensionKipappBridge);
  });
});
