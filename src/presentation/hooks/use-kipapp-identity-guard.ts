'use client';

/**
 * Modul: Hook Identity Guard KIPAPP.
 * Tanggung jawab: Saat ekstensi berstatus Terhubung, otomatis memanggil
 * `GET_ACTIVE_PROFILE` melalui `KipappBridge`, mencocokkan profil KIPAPP aktif
 * terhadap pegawai login Kinara, memverifikasi ulang otomatis saat tab fokus/visible,
 * dan menyediakan gerbang programatik `assertCanProceed()` bagi alur Impor & Kirim.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSession } from 'next-auth/react';
import { useKipappBridgeContext } from '@/presentation/providers/kipapp-bridge-provider';
import {
  useKipappConnection,
  type KipappConnectionState,
} from '@/presentation/hooks/use-kipapp-connection';
import type { KipappActiveProfile } from '@/shared/kipapp-bridge/protocol';
import {
  formatKipappProfileLabel,
  matchKipappIdentity,
  type IdentityMatchBy,
  type KinaraPegawaiIdentity,
} from '@/shared/kipapp-bridge/identity-guard';

export type KipappIdentityGuardStatus =
  | 'idle'
  | 'checking'
  | 'verified'
  | 'unauthenticated'
  | 'mismatch'
  | 'error';

export type KipappIdentityGuardCheckResult =
  | {
      ok: true;
      status: 'verified';
      profile: KipappActiveProfile;
      matchedBy: IdentityMatchBy;
    }
  | {
      ok: false;
      status: 'not_connected' | 'unauthenticated' | 'mismatch' | 'error';
      message: string;
      activeProfile: KipappActiveProfile | null;
    };

export interface UseKipappIdentityGuardOptions {
  /** Override opsional identitas pegawai Kinara (default membaca `useSession()`). */
  kinaraIdentity?: KinaraPegawaiIdentity | null;
}

export interface KipappIdentityGuardState {
  connection: KipappConnectionState;
  status: KipappIdentityGuardStatus;
  activeProfile: KipappActiveProfile | null;
  matchedBy: IdentityMatchBy | null;
  errorMessage: string | null;
  kipappUrl: string;
  isChecking: boolean;
  canProceed: boolean;
  verifyIdentity: () => Promise<KipappIdentityGuardCheckResult>;
  assertCanProceed: () => Promise<KipappIdentityGuardCheckResult>;
}

/** Hook reaktif + gerbang programatik Identity Guard KIPAPP. */
export function useKipappIdentityGuard(
  options: UseKipappIdentityGuardOptions = {},
): KipappIdentityGuardState {
  const { bridge, config } = useKipappBridgeContext();
  const connection = useKipappConnection();
  const sessionState = useSession();

  const rawIdentity: KinaraPegawaiIdentity | null =
    options.kinaraIdentity !== undefined
      ? options.kinaraIdentity
      : (sessionState?.data?.user?.pegawai ?? null);

  const kinaraId = rawIdentity?.id;
  const kinaraKipappId = rawIdentity?.kipappPegawaiId ?? null;
  const kinaraNip = rawIdentity?.nip ?? null;
  const kinaraNipBps = rawIdentity?.nipBps ?? null;
  const kinaraNama = rawIdentity?.namaLengkap ?? null;
  const hasKinaraIdentity = rawIdentity !== null;

  const kinaraIdentity = useMemo<KinaraPegawaiIdentity | null>(
    () =>
      hasKinaraIdentity
        ? {
            id: kinaraId,
            kipappPegawaiId: kinaraKipappId,
            nip: kinaraNip,
            nipBps: kinaraNipBps,
            namaLengkap: kinaraNama,
          }
        : null,
    [hasKinaraIdentity, kinaraId, kinaraKipappId, kinaraNip, kinaraNipBps, kinaraNama],
  );

  const requestSeqRef = useRef(0);
  const [status, setStatus] = useState<KipappIdentityGuardStatus>('idle');
  const [activeProfile, setActiveProfile] = useState<KipappActiveProfile | null>(null);
  const [matchedBy, setMatchedBy] = useState<IdentityMatchBy | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isChecking, setIsChecking] = useState(false);

  const verifyIdentity = useCallback(async (): Promise<KipappIdentityGuardCheckResult> => {
    if (connection.status !== 'connected') {
      setStatus('idle');
      setActiveProfile(null);
      setMatchedBy(null);
      setErrorMessage(null);
      setIsChecking(false);
      return {
        ok: false,
        status: 'not_connected',
        message: 'Ekstensi jembatan KIPAPP belum terhubung.',
        activeProfile: null,
      };
    }

    const seq = ++requestSeqRef.current;
    setIsChecking(true);
    setStatus((prev) => (prev === 'idle' ? 'checking' : prev));

    try {
      const response = await bridge.getActiveProfile();
      if (seq !== requestSeqRef.current) {
        return {
          ok: false,
          status: 'error',
          message: 'Pemeriksaan identitas KIPAPP digantikan permintaan lebih baru.',
          activeProfile: null,
        };
      }

      if (!response.ok) {
        if (response.error.code === 'UNAUTHENTICATED_KIPAPP') {
          setStatus('unauthenticated');
          setActiveProfile(null);
          setMatchedBy(null);
          setErrorMessage(response.error.message);
          return {
            ok: false,
            status: 'unauthenticated',
            message: response.error.message,
            activeProfile: null,
          };
        }

        setStatus('error');
        setActiveProfile(null);
        setMatchedBy(null);
        setErrorMessage(response.error.message);
        return {
          ok: false,
          status: 'error',
          message: response.error.message,
          activeProfile: null,
        };
      }

      const profile = response.data;
      const match = matchKipappIdentity(kinaraIdentity, profile);

      if (match.matched) {
        setStatus('verified');
        setActiveProfile(profile);
        setMatchedBy(match.matchedBy);
        setErrorMessage(null);
        return {
          ok: true,
          status: 'verified',
          profile,
          matchedBy: match.matchedBy,
        };
      }

      if (match.reason === 'MISSING_KIPAPP_PROFILE') {
        const msg = 'Sesi KIPAPP tidak memuat identitas pegawai aktif.';
        setStatus('unauthenticated');
        setActiveProfile(null);
        setMatchedBy(null);
        setErrorMessage(msg);
        return {
          ok: false,
          status: 'unauthenticated',
          message: msg,
          activeProfile: null,
        };
      }

      const mismatchMessage =
        match.reason === 'MISSING_KINARA_IDENTITY'
          ? 'Identitas NIP pegawai pada sesi Kinara belum lengkap untuk verifikasi KIPAPP.'
          : `Akun KIPAPP aktif (${formatKipappProfileLabel(profile)}) tidak cocok dengan akun Kinara Anda.`;

      setStatus('mismatch');
      setActiveProfile(profile);
      setMatchedBy(null);
      setErrorMessage(mismatchMessage);
      return {
        ok: false,
        status: 'mismatch',
        message: mismatchMessage,
        activeProfile: profile,
      };
    } catch (err) {
      if (seq !== requestSeqRef.current) {
        return {
          ok: false,
          status: 'error',
          message: 'Pemeriksaan identitas KIPAPP dibatalkan.',
          activeProfile: null,
        };
      }
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'Gagal memeriksa profil aktif KIPAPP.';
      setStatus('error');
      setActiveProfile(null);
      setMatchedBy(null);
      setErrorMessage(message);
      return {
        ok: false,
        status: 'error',
        message,
        activeProfile: null,
      };
    } finally {
      if (seq === requestSeqRef.current) {
        setIsChecking(false);
      }
    }
  }, [bridge, connection.status, kinaraIdentity]);

  // Otomatis verifikasi profil KIPAPP ketika ekstensi terhubung atau identitas Kinara berubah.
  useEffect(() => {
    if (connection.status !== 'connected') {
      requestSeqRef.current += 1;
      setStatus('idle');
      setActiveProfile(null);
      setMatchedBy(null);
      setErrorMessage(null);
      setIsChecking(false);
      return;
    }

    void verifyIdentity();
  }, [connection.status, verifyIdentity]);

  // Verifikasi ulang otomatis saat pengguna kembali dari tab login KIPAPP.
  useEffect(() => {
    if (connection.status !== 'connected') return;

    const handleFocus = () => {
      void verifyIdentity();
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void verifyIdentity();
      }
    };

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [connection.status, verifyIdentity]);

  const assertCanProceed = useCallback(async (): Promise<KipappIdentityGuardCheckResult> => {
    if (connection.status !== 'connected') {
      return {
        ok: false,
        status: 'not_connected',
        message: 'Ekstensi jembatan KIPAPP belum terhubung.',
        activeProfile: null,
      };
    }
    return verifyIdentity();
  }, [connection.status, verifyIdentity]);

  return {
    connection,
    status,
    activeProfile,
    matchedBy,
    errorMessage,
    kipappUrl: config.kipappUrl,
    isChecking,
    canProceed: connection.status === 'connected' && status === 'verified',
    verifyIdentity,
    assertCanProceed,
  };
}
