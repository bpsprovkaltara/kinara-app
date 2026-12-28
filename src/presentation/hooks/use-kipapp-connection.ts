'use client';

/**
 * Modul: Hook status keterhubungan ekstensi KIPAPP.
 * Tanggung jawab: Menjalankan PING handshake, memvalidasi `minExtensionVersion`,
 * dan memeriksa ulang otomatis saat tab Web Kinara kembali fokus atau terlihat.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { useKipappBridgeContext } from '@/presentation/providers/kipapp-bridge-provider';
import { isVersionAtLeast } from '@/shared/kipapp-bridge/version';
import type { KipappCapability } from '@/shared/kipapp-bridge/protocol';
import type { UnsupportedBrowserReason } from '@/shared/kipapp-bridge/browser';

export type KipappConnectionStatus =
  | 'checking'
  | 'connected'
  | 'not_installed'
  /** Kinara ini belum diberi ID ekstensi: memasang apa pun tidak akan menolong pengguna. */
  | 'not_configured'
  | 'update_required'
  | 'unsupported_browser';

export interface KipappConnectionState {
  status: KipappConnectionStatus;
  version: string | null;
  protocolVersion: number | null;
  capabilities: KipappCapability[];
  /** false bila Kirim pasti gagal: ekstensi yang terpasang belum bisa mengirim, atau Kinara belum diberi ID ekstensi. */
  canKirim: boolean;
  minExtensionVersion: string;
  installUrl: string;
  browserReason?: UnsupportedBrowserReason;
  isChecking: boolean;
  checkConnection: () => Promise<void>;
}

/** Hook reaktif untuk memantau koneksi Web Kinara ke ekstensi KIPAPP. */
export function useKipappConnection(): KipappConnectionState {
  const { bridge, config, browserSupport } = useKipappBridgeContext();
  const requestSeqRef = useRef(0);

  // Selalu mulai dari 'checking': server tidak mengenal peramban, jadi memakai `browserSupport`
  // di sini membuat HTML server berbeda dari render pertama klien. Efek di bawah yang memutuskan.
  const [status, setStatus] = useState<KipappConnectionStatus>('checking');
  const [version, setVersion] = useState<string | null>(null);
  const [protocolVersion, setProtocolVersion] = useState<number | null>(null);
  const [capabilities, setCapabilities] = useState<KipappCapability[]>([]);
  const [isChecking, setIsChecking] = useState(true);

  const checkConnection = useCallback(async () => {
    if (!browserSupport.supported) {
      setStatus('unsupported_browser');
      setVersion(null);
      setProtocolVersion(null);
      setCapabilities([]);
      setIsChecking(false);
      return;
    }

    const seq = ++requestSeqRef.current;
    setIsChecking(true);

    try {
      const response = await bridge.ping();
      if (seq !== requestSeqRef.current) return;

      if (!response.ok) {
        setStatus(config.extensionId ? 'not_installed' : 'not_configured');
        setVersion(null);
        setProtocolVersion(null);
        setCapabilities([]);
        return;
      }

      const { version: extVersion, protocolVersion: protoVer, capabilities: caps } =
        response.data;
      setVersion(extVersion);
      setProtocolVersion(protoVer);
      setCapabilities(caps);

      if (!isVersionAtLeast(extVersion, config.minExtensionVersion)) {
        setStatus('update_required');
        return;
      }

      setStatus('connected');
    } catch {
      if (seq !== requestSeqRef.current) return;
      setStatus('not_installed');
      setVersion(null);
      setProtocolVersion(null);
      setCapabilities([]);
    } finally {
      if (seq === requestSeqRef.current) {
        setIsChecking(false);
      }
    }
  }, [bridge, browserSupport.supported, config.extensionId, config.minExtensionVersion]);

  useEffect(() => {
    void checkConnection();
  }, [checkConnection]);

  useEffect(() => {
    if (!browserSupport.supported) return;

    const handleFocus = () => {
      void checkConnection();
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void checkConnection();
      }
    };

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [browserSupport.supported, checkConnection]);

  return {
    status,
    version,
    protocolVersion,
    capabilities,
    canKirim:
      status === 'connected'
        ? capabilities.includes('PUSH_PELAKSANAAN_SEGMENT')
        : status !== 'not_configured',
    minExtensionVersion: config.minExtensionVersion,
    installUrl: config.installUrl,
    browserReason: browserSupport.supported ? undefined : browserSupport.reason,
    isChecking,
    checkConnection,
  };
}
