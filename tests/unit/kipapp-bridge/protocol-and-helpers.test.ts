import { describe, expect, it } from 'bun:test';
import {
  KIPAPP_BRIDGE_COMMANDS,
  KIPAPP_BRIDGE_PROTOCOL_VERSION,
  isAllowedOrigin,
} from '@/shared/kipapp-bridge/protocol';
import { compareSemver, isVersionAtLeast } from '@/shared/kipapp-bridge/version';
import { detectBrowserSupport } from '@/shared/kipapp-bridge/browser';
import { getKipappExtensionConfig } from '@/shared/config/kipapp-extension';

describe('kipapp-bridge protocol constants & origin allowlist', () => {
  it('mendefinisikan versi protokol dan daftar perintah allowlist sesuai spesifikasi', () => {
    expect(KIPAPP_BRIDGE_PROTOCOL_VERSION).toBe(2);
    expect(KIPAPP_BRIDGE_COMMANDS).toEqual([
      'PING',
      'GET_ACTIVE_PROFILE',
      'FETCH_IMPORT_SCOPE',
      'FETCH_OWN_SKP',
      'LIST_PELAKSANAAN',
      'SAVE_PELAKSANAAN',
      'DELETE_PELAKSANAAN',
      'CREATE_RK_TAMBAHAN',
      'CREATE_IKI',
    ]);
  });

  it('menerima origin yang cocok dengan pola allowlist dan menolak origin lain', () => {
    const allowed = ['http://localhost:3000', 'https://*.kinara.bps.go.id', 'https://kinara.bps.go.id'];

    expect(isAllowedOrigin('http://localhost:3000', allowed)).toBe(true);
    expect(isAllowedOrigin('https://kinara.bps.go.id', allowed)).toBe(true);
    expect(isAllowedOrigin('https://kaltara.kinara.bps.go.id', allowed)).toBe(true);

    expect(isAllowedOrigin(undefined, allowed)).toBe(false);
    expect(isAllowedOrigin('', allowed)).toBe(false);
    expect(isAllowedOrigin('https://evil.example.com', allowed)).toBe(false);
    expect(isAllowedOrigin('https://kinara.bps.go.id.evil.com', allowed)).toBe(false);
    expect(isAllowedOrigin('http://kaltara.kinara.bps.go.id', allowed)).toBe(false);
  });
});

describe('compareSemver & isVersionAtLeast', () => {
  it.each([
    ['0.1.0', '0.1.0', 0],
    ['0.2.0', '0.1.9', 1],
    ['1.0.0', '0.99.99', 1],
    ['0.1.0', '0.1.1', -1],
    ['0.1.0', '0.2.0', -1],
    ['1.2.10', '1.2.2', 1],
  ] as const)('compareSemver(%s, %s) -> %d', (a, b, expected) => {
    expect(compareSemver(a, b)).toBe(expected);
  });

  it('mengevaluasi batas versi minimum dan menganggap format tidak valid sebagai tidak memenuhi', () => {
    expect(isVersionAtLeast('0.1.0', '0.1.0')).toBe(true);
    expect(isVersionAtLeast('0.2.0', '0.1.0')).toBe(true);
    expect(isVersionAtLeast('0.0.9', '0.1.0')).toBe(false);
    expect(isVersionAtLeast('invalid', '0.1.0')).toBe(false);
    expect(isVersionAtLeast('0.1.0', 'invalid')).toBe(false);
  });
});

describe('detectBrowserSupport', () => {
  it('mendukung Google Chrome dan Microsoft Edge di desktop', () => {
    const chromeDesktop =
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
    const edgeDesktop =
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0';

    expect(detectBrowserSupport({ userAgent: chromeDesktop })).toEqual({ supported: true });
    expect(detectBrowserSupport({ userAgent: edgeDesktop })).toEqual({ supported: true });
  });

  it('menolak Firefox dan Safari di desktop sebagai peramban non-Chromium', () => {
    const firefoxDesktop =
      'Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0';
    const safariDesktop =
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';

    expect(detectBrowserSupport({ userAgent: firefoxDesktop })).toEqual({
      supported: false,
      reason: 'NON_CHROMIUM_BROWSER',
    });
    expect(detectBrowserSupport({ userAgent: safariDesktop })).toEqual({
      supported: false,
      reason: 'NON_CHROMIUM_BROWSER',
    });
  });

  it('menolak perangkat mobile termasuk Chrome di Android dan iOS', () => {
    const androidChrome =
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
    const iosSafari =
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
    const ipadDesktopUa =
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';

    expect(detectBrowserSupport({ userAgent: androidChrome })).toEqual({
      supported: false,
      reason: 'MOBILE_DEVICE',
    });
    expect(detectBrowserSupport({ userAgent: iosSafari })).toEqual({
      supported: false,
      reason: 'MOBILE_DEVICE',
    });
    expect(detectBrowserSupport({ userAgent: ipadDesktopUa, maxTouchPoints: 5 })).toEqual({
      supported: false,
      reason: 'MOBILE_DEVICE',
    });
  });
});

describe('getKipappExtensionConfig', () => {
  it('mengembalikan nilai bawaan yang aman saat variabel lingkungan tidak diisi', () => {
    const config = getKipappExtensionConfig({
      extensionId: undefined,
      installUrl: undefined,
      minExtensionVersion: undefined,
      devFixture: undefined,
      nodeEnv: 'production',
    });

    expect(config.extensionId).toBe('');
    expect(config.minExtensionVersion).toBe('0.2.0');
    expect(config.installUrl).toContain('chromewebstore.google.com');
    expect(config.kipappUrl).toBe('https://kipapp.bps.go.id');
    expect(config.devFixtureMode).toBe(false);
  });

  it('mengizinkan override kipappUrl melalui konfigurasi', () => {
    const config = getKipappExtensionConfig({
      kipappUrl: 'https://kipapp-staging.bps.go.id/',
      nodeEnv: 'production',
    });
    expect(config.kipappUrl).toBe('https://kipapp-staging.bps.go.id');
  });

  it('hanya mengaktifkan devFixtureMode pada NODE_ENV=development', () => {
    const prodConfig = getKipappExtensionConfig({
      extensionId: 'abc',
      installUrl: 'https://chromewebstore.google.com/detail/abc',
      minExtensionVersion: '0.2.0',
      devFixture: 'true',
      nodeEnv: 'production',
    });
    expect(prodConfig.devFixtureMode).toBe(false);
    expect(prodConfig.extensionId).toBe('abc');
    expect(prodConfig.minExtensionVersion).toBe('0.2.0');

    const devConfig = getKipappExtensionConfig({
      extensionId: 'abc',
      installUrl: 'https://chromewebstore.google.com/detail/abc',
      minExtensionVersion: '0.2.0',
      devFixture: 'true',
      nodeEnv: 'development',
    });
    expect(devConfig.devFixtureMode).toBe(true);
  });
});
