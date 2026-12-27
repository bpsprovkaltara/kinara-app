/**
 * Modul: Konfigurasi klien ekstensi KIPAPP.
 * Tanggung jawab: Menyediakan konfigurasi bertipe untuk `extensionId`, `installUrl`,
 * `minExtensionVersion`, serta saklar dev fixture pada lingkungan pengembangan.
 */

import { DEFAULT_KIPAPP_BASE_URL } from '@/shared/kipapp-bridge/protocol';

export interface KipappExtensionConfig {
  extensionId: string;
  installUrl: string;
  minExtensionVersion: string;
  kipappUrl: string;
  devFixtureMode: boolean;
}

export const DEFAULT_KIPAPP_MIN_EXTENSION_VERSION = '0.2.0';
export const DEFAULT_KIPAPP_INSTALL_URL = 'https://chromewebstore.google.com/';
export const DEFAULT_KIPAPP_URL = DEFAULT_KIPAPP_BASE_URL;

interface KipappExtensionConfigOverrides {
  extensionId?: string;
  installUrl?: string;
  minExtensionVersion?: string;
  kipappUrl?: string;
  devFixture?: string;
  nodeEnv?: string;
}

/**
 * Baca konfigurasi ekstensi KIPAPP.
 * Catatan Next.js: akses `process.env.NEXT_PUBLIC_*` ditulis statis agar webpack
 * meng-inline nilainya pada bundle klien.
 */
export function getKipappExtensionConfig(
  overrides?: KipappExtensionConfigOverrides,
): KipappExtensionConfig {
  const extensionId = (
    overrides ? overrides.extensionId : process.env.NEXT_PUBLIC_KIPAPP_EXTENSION_ID
  )?.trim() ?? '';

  const installUrl =
    (
      overrides ? overrides.installUrl : process.env.NEXT_PUBLIC_KIPAPP_EXTENSION_INSTALL_URL
    )?.trim() || DEFAULT_KIPAPP_INSTALL_URL;

  const minExtensionVersion =
    (
      overrides
        ? overrides.minExtensionVersion
        : process.env.NEXT_PUBLIC_KIPAPP_MIN_EXTENSION_VERSION
    )?.trim() || DEFAULT_KIPAPP_MIN_EXTENSION_VERSION;

  const kipappUrlRaw =
    (overrides ? overrides.kipappUrl : process.env.NEXT_PUBLIC_KIPAPP_URL)?.trim() ||
    DEFAULT_KIPAPP_URL;
  const kipappUrl = kipappUrlRaw.replace(/\/+$/, '');

  const devFixtureRaw = overrides
    ? overrides.devFixture
    : process.env.NEXT_PUBLIC_KIPAPP_DEV_FIXTURE;
  const nodeEnv = overrides ? overrides.nodeEnv : process.env.NODE_ENV;

  return {
    extensionId,
    installUrl,
    minExtensionVersion,
    kipappUrl,
    devFixtureMode: nodeEnv === 'development' && devFixtureRaw === 'true',
  };
}
