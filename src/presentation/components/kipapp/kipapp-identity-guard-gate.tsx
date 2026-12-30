'use client';

/**
 * Modul: Komponen gerbang Identity Guard KIPAPP yang dapat dipakai ulang.
 * Tanggung jawab: Menampilkan status verifikasi sesi akun KIPAPP aktif
 * (Belum login KIPAPP, Akun KIPAPP tidak cocok, Akun KIPAPP terverifikasi, atau galat)
 * dan menahan aksi Impor/Kirim ketika identitas sesi KIPAPP tidak cocok.
 */

import type * as React from 'react';
import {
  AlertTriangle,
  ExternalLink,
  Loader2,
  LogIn,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { Badge } from '@/presentation/components/registry-ui/badge';
import { Button } from '@/presentation/components/registry-ui/button';
import type { KipappIdentityGuardState } from '@/presentation/hooks/use-kipapp-identity-guard';
import { formatKipappProfileLabel } from '@/shared/kipapp-bridge/identity-guard';

export interface KipappIdentityGuardGateProps {
  guard: KipappIdentityGuardState;
  /** Konten aksi opsional; bila fungsi, selalu dipanggil dengan state guard; bila node, hanya tampil saat `canProceed`. */
  children?: React.ReactNode | ((guard: KipappIdentityGuardState) => React.ReactNode);
  className?: string;
}

/** Gerbang visual + programatik Identity Guard untuk dipakai di kartu koneksi dan alur Impor/Kirim. */
export function KipappIdentityGuardGate({
  guard,
  children,
  className,
}: KipappIdentityGuardGateProps) {
  if (guard.connection.status !== 'connected') {
    return null;
  }

  const activeLabel = guard.activeProfile
    ? formatKipappProfileLabel(guard.activeProfile)
    : null;

  return (
    <div className={className ? `space-y-3 ${className}` : 'space-y-3'}>
      {guard.status === 'checking' && (
        <div
          className="flex items-center gap-2 rounded-lg border border-border-default bg-muted/30 p-3.5 text-sm text-content-secondary"
          role="status"
        >
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          <span>Memverifikasi kecocokan akun sesi KIPAPP aktif...</span>
        </div>
      )}

      {guard.status === 'unauthenticated' && (
        <div
          className="space-y-3 rounded-lg border border-amber-200/80 bg-amber-50/60 p-4 dark:border-amber-900 dark:bg-amber-950/20"
          role="status"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Badge
              variant="outline"
              className="border-amber-200 bg-amber-100/70 text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200"
            >
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden />
              <span>Belum login KIPAPP</span>
            </Badge>
          </div>
          <div className="space-y-1 text-sm">
            <p className="font-medium text-foreground">
              Sesi KIPAPP di peramban belum aktif atau sudah kedaluwarsa.
            </p>
            <p className="text-content-secondary">
              Tekan tombol di bawah. KIPAPP terbuka di tab baru; login bila diminta. Setelah akun Anda terbaca, tab itu tertutup sendiri dan Anda kembali ke Kinara. Bila tidak tertutup, kembali saja ke tab ini.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild size="sm">
              <a
                href={guard.kipappUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(event) => {
                  // Klik dengan tombol pengubah (tab latar, jendela baru) tetap memakai perilaku peramban.
                  if (event.metaKey || event.ctrlKey || event.shiftKey) return;
                  if (guard.openKipappLogin()) event.preventDefault();
                }}
              >
                <LogIn className="mr-2 h-4 w-4" aria-hidden />
                Buka &amp; Login KIPAPP
                <ExternalLink className="ml-1.5 h-3.5 w-3.5" aria-hidden />
              </a>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void guard.verifyIdentity()}
              disabled={guard.isChecking}
            >
              <RefreshCw
                className={`mr-2 h-4 w-4 ${guard.isChecking ? 'animate-spin' : ''}`}
                aria-hidden
              />
              Periksa Ulang Sesi
            </Button>
          </div>
        </div>
      )}

      {guard.status === 'mismatch' && (
        <div
          className="space-y-3 rounded-lg border border-red-200 bg-red-50/70 p-4 dark:border-red-900 dark:bg-red-950/25"
          role="alert"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Badge
              variant="outline"
              className="border-red-200 bg-red-100/80 text-red-800 dark:border-red-800 dark:bg-red-950/60 dark:text-red-200"
            >
              <ShieldAlert className="h-3.5 w-3.5" aria-hidden />
              <span>Akun KIPAPP tidak cocok</span>
            </Badge>
          </div>
          <div className="space-y-1 text-sm">
            <p className="font-medium text-red-900 dark:text-red-200">
              {activeLabel
                ? `Sesi KIPAPP saat ini login sebagai ${activeLabel}, berbeda dari akun Kinara Anda.`
                : (guard.errorMessage ?? 'Akun KIPAPP aktif tidak cocok dengan akun Kinara Anda.')}
            </p>
            <p className="text-red-800/90 dark:text-red-300/90">
              Aksi Impor dan Kirim diblokir untuk mencegah pertukaran data ke akun pegawai lain. Silakan keluar dari sesi KIPAPP tersebut dan login memakai akun Anda sendiri.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild size="sm" variant="outline">
              <a href={guard.kipappUrl} target="_blank" rel="noopener noreferrer">
                <LogIn className="mr-2 h-4 w-4" aria-hidden />
                Buka KIPAPP
                <ExternalLink className="ml-1.5 h-3.5 w-3.5" aria-hidden />
              </a>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void guard.verifyIdentity()}
              disabled={guard.isChecking}
            >
              <RefreshCw
                className={`mr-2 h-4 w-4 ${guard.isChecking ? 'animate-spin' : ''}`}
                aria-hidden
              />
              Periksa Ulang Sesi
            </Button>
          </div>
        </div>
      )}

      {guard.status === 'verified' && (
        <div className="flex flex-col gap-3 rounded-lg border border-emerald-200/80 bg-emerald-50/40 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-emerald-900 dark:bg-emerald-950/20">
          <div className="space-y-1 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant="outline"
                className="border-emerald-200 bg-emerald-100/70 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200"
              >
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
                <span>Akun KIPAPP terverifikasi</span>
              </Badge>
            </div>
            {activeLabel && (
              <p className="font-medium text-foreground">{activeLabel}</p>
            )}
            <p className="text-content-secondary">
              Identitas sesi KIPAPP cocok dengan akun Kinara Anda. Aksi Impor dan Kirim siap dijalankan.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void guard.verifyIdentity()}
            disabled={guard.isChecking}
          >
            <RefreshCw
              className={`mr-2 h-4 w-4 ${guard.isChecking ? 'animate-spin' : ''}`}
              aria-hidden
            />
            Verifikasi Ulang
          </Button>
        </div>
      )}

      {guard.status === 'error' && (
        <div
          className="space-y-3 rounded-lg border border-red-200/80 bg-red-50/50 p-4 dark:border-red-900 dark:bg-red-950/20"
          role="alert"
        >
          <div className="space-y-1 text-sm">
            <p className="font-medium text-foreground">
              Gagal memverifikasi sesi KIPAPP.
            </p>
            <p className="text-content-secondary">
              {guard.errorMessage ?? 'Terjadi gangguan jaringan saat menghubungi KIPAPP.'}
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void guard.verifyIdentity()}
            disabled={guard.isChecking}
          >
            <RefreshCw
              className={`mr-2 h-4 w-4 ${guard.isChecking ? 'animate-spin' : ''}`}
              aria-hidden
            />
            Coba Lagi
          </Button>
        </div>
      )}

      {typeof children === 'function'
        ? children(guard)
        : guard.canProceed
          ? children
          : null}
    </div>
  );
}
