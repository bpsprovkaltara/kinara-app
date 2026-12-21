'use client';

/**
 * Modul: Provider jembatan klien KIPAPP.
 * Tanggung jawab: Menyediakan satu seam injeksi `KipappBridge`, konfigurasi ekstensi,
 * dan hasil deteksi peramban untuk seluruh komponen KIPAPP serta pengujian otomatis.
 */

import * as React from 'react';
import {
  getKipappExtensionConfig,
  type KipappExtensionConfig,
} from '@/shared/config/kipapp-extension';
import {
  detectBrowserSupport,
  type BrowserSupportResult,
} from '@/shared/kipapp-bridge/browser';
import {
  resolveDefaultKipappBridge,
  type KipappBridge,
} from '@/shared/kipapp-bridge/bridge';

export interface KipappBridgeContextValue {
  bridge: KipappBridge;
  config: KipappExtensionConfig;
  browserSupport: BrowserSupportResult;
}

const KipappBridgeContext = React.createContext<KipappBridgeContextValue | null>(null);

export interface KipappBridgeProviderProps {
  children: React.ReactNode;
  bridge?: KipappBridge;
  config?: KipappExtensionConfig;
  browserSupport?: BrowserSupportResult;
}

/** Provider opsional untuk menyuntikkan `FakeKipappBridge` pada pengujian atau kustomisasi dev. */
export function KipappBridgeProvider({
  children,
  bridge,
  config,
  browserSupport,
}: KipappBridgeProviderProps) {
  const value = React.useMemo<KipappBridgeContextValue>(() => {
    const resolvedConfig = config ?? getKipappExtensionConfig();
    const resolvedBridge = bridge ?? resolveDefaultKipappBridge(resolvedConfig);
    const resolvedBrowser = browserSupport ?? detectBrowserSupport();
    return {
      bridge: resolvedBridge,
      config: resolvedConfig,
      browserSupport: resolvedBrowser,
    };
  }, [bridge, config, browserSupport]);

  return (
    <KipappBridgeContext.Provider value={value}>
      {children}
    </KipappBridgeContext.Provider>
  );
}

/** Ambil konteks jembatan KIPAPP; bila tidak dibungkus provider, gunakan resolusi bawaan. */
export function useKipappBridgeContext(): KipappBridgeContextValue {
  const ctx = React.useContext(KipappBridgeContext);
  const fallback = React.useMemo<KipappBridgeContextValue | null>(() => {
    if (ctx) return null;
    const config = getKipappExtensionConfig();
    return {
      bridge: resolveDefaultKipappBridge(config),
      config,
      browserSupport: detectBrowserSupport(),
    };
  }, [ctx]);

  return ctx ?? (fallback as KipappBridgeContextValue);
}
