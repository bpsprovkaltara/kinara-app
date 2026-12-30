'use client';

/**
 * Modul: Kartu status keterhubungan ekstensi KIPAPP.
 * Tanggung jawab: Menampilkan 4 status koneksi dalam bahasa domain Indonesia
 * (Terhubung, Belum terpasang, Perlu pembaruan, Peramban/perangkat tidak didukung)
 * beserta CTA 1 klik dan pemeriksaan ulang otomatis saat tab kembali fokus.
 */

import {
  AlertTriangle,
  CheckCircle2,
  Download,
  ExternalLink,
  Loader2,
  Monitor,
  Plug,
  RefreshCw,
} from 'lucide-react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/presentation/components/registry-ui/card';
import { Badge } from '@/presentation/components/registry-ui/badge';
import { Button } from '@/presentation/components/registry-ui/button';
import type {
  KipappConnectionState,
  KipappConnectionStatus,
} from '@/presentation/hooks/use-kipapp-connection';
import {
  useKipappIdentityGuard,
  type KipappIdentityGuardState,
} from '@/presentation/hooks/use-kipapp-identity-guard';
import { KipappIdentityGuardGate } from '@/presentation/components/kipapp/kipapp-identity-guard-gate';
import type { KinaraPegawaiIdentity } from '@/shared/kipapp-bridge/identity-guard';

const STATUS_META: Record<
  KipappConnectionStatus,
  { label: string; badgeClass: string }
> = {
  checking: {
    label: 'Memeriksa koneksi...',
    badgeClass: 'bg-muted text-content-secondary border-border-default',
  },
  connected: {
    label: 'Terhubung',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800',
  },
  not_installed: {
    label: 'Belum terpasang',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800',
  },
  not_configured: {
    label: 'Belum tersedia',
    badgeClass: 'bg-muted text-content-secondary border-border-default',
  },
  update_required: {
    label: 'Perlu pembaruan',
    badgeClass: 'bg-orange-50 text-orange-800 border-orange-200 dark:bg-orange-950/40 dark:text-orange-300 dark:border-orange-800',
  },
  unsupported_browser: {
    label: 'Peramban/perangkat tidak didukung',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:border-slate-700',
  },
};

export interface KipappConnectionCardProps {
  className?: string;
  /** Override opsional identitas pegawai Kinara untuk Identity Guard. */
  kinaraIdentity?: KinaraPegawaiIdentity | null;
  /** Instance Identity Guard opsional bila halaman ingin berbagi satu state guard. */
  guard?: KipappIdentityGuardState;
}

/**
 * Penjelasan dan tombol tindakan untuk status koneksi selain `connected`.
 * Dipakai bersama oleh kartu penuh dan status ringkas di halaman Aktivitas Saya.
 */
export function KipappConnectionDetail({ connection }: { connection: KipappConnectionState }) {
  const {
    status,
    version,
    minExtensionVersion,
    installUrl,
    browserReason,
    isChecking,
    checkConnection,
  } = connection;

  return (
    <>
      {status === 'not_installed' && (
        <div className="space-y-3 rounded-lg border border-amber-200/80 bg-amber-50/50 p-4 dark:border-amber-900 dark:bg-amber-950/20">
          <div className="space-y-1 text-sm">
            <p className="font-medium text-foreground">
              Ekstensi jembatan KIPAPP belum terdeteksi di peramban Anda.
            </p>
            <p className="text-content-secondary">
              Pasang ekstensi satu kali melalui Chrome Web Store, lalu kembali ke tab ini. Status akan otomatis berubah menjadi Terhubung.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild size="sm">
              <a href={installUrl} target="_blank" rel="noopener noreferrer">
                <Download className="mr-2 h-4 w-4" aria-hidden />
                Pasang Ekstensi (1 Klik)
                <ExternalLink className="ml-1.5 h-3.5 w-3.5" aria-hidden />
              </a>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void checkConnection()}
              disabled={isChecking}
            >
              <RefreshCw className={`mr-2 h-4 w-4 ${isChecking ? 'animate-spin' : ''}`} aria-hidden />
              Periksa Ulang
            </Button>
          </div>
        </div>
      )}

      {status === 'not_configured' && (
        <div className="space-y-1 rounded-lg border border-border-default bg-muted/40 p-4 text-sm">
          <p className="font-medium text-foreground">Sinkronisasi KIPAPP belum diaktifkan di Kinara ini.</p>
          <p className="text-content-secondary">
            Tidak ada yang perlu Anda pasang. Pengelola Kinara akan mengaktifkannya setelah ekstensi terbit.
          </p>
        </div>
      )}

      {status === 'update_required' && (
        <div className="space-y-3 rounded-lg border border-orange-200/80 bg-orange-50/50 p-4 dark:border-orange-900 dark:bg-orange-950/20">
          <div className="space-y-1 text-sm">
            <p className="font-medium text-foreground">
              Versi ekstensi Anda (v{version}) lebih lama dari versi minimum yang disyaratkan (v{minExtensionVersion}).
            </p>
            <p className="text-content-secondary">
              Aksi Impor dan Kirim KIPAPP ditahan sementara hingga ekstensi diperbarui agar protokol pertukaran data tetap sinkron.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild size="sm">
              <a href={installUrl} target="_blank" rel="noopener noreferrer">
                <Download className="mr-2 h-4 w-4" aria-hidden />
                Perbarui Ekstensi
                <ExternalLink className="ml-1.5 h-3.5 w-3.5" aria-hidden />
              </a>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void checkConnection()}
              disabled={isChecking}
            >
              <RefreshCw className={`mr-2 h-4 w-4 ${isChecking ? 'animate-spin' : ''}`} aria-hidden />
              Periksa Ulang
            </Button>
          </div>
        </div>
      )}

      {status === 'unsupported_browser' && (
        <div className="space-y-1 rounded-lg border border-border-default bg-muted/40 p-4 text-sm">
          <p className="font-medium text-foreground">
            {browserReason === 'MOBILE_DEVICE'
              ? 'Integrasi ekstensi KIPAPP tidak tersedia pada perangkat mobile.'
              : 'Peramban ini tidak mendukung ekstensi jembatan KIPAPP.'}
          </p>
          <p className="text-content-secondary">
            Silakan buka Web Kinara menggunakan <strong>Google Chrome</strong> atau{' '}
            <strong>Microsoft Edge</strong> di komputer desktop untuk menjalankan Impor dan Kirim ke KIPAPP.
          </p>
        </div>
      )}

      {status === 'checking' && (
        <div className="flex items-center gap-2 rounded-lg border border-border-default bg-muted/30 p-4 text-sm text-content-secondary">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          <span>Menghubungi ekstensi jembatan KIPAPP di peramban...</span>
        </div>
      )}
    </>
  );
}

/** Komponen kartu status koneksi jembatan ekstensi KIPAPP beserta Identity Guard. */
export function KipappConnectionCard({
  className,
  kinaraIdentity,
  guard: externalGuard,
}: KipappConnectionCardProps) {
  const internalGuard = useKipappIdentityGuard({ kinaraIdentity });
  const guard = externalGuard ?? internalGuard;
  const {
    status,
    version,
    isChecking,
    checkConnection,
  } = guard.connection;

  const meta = STATUS_META[status];

  return (
    <Card className={className}>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Plug className="h-5 w-5 text-content-secondary" aria-hidden />
            <CardTitle className="text-base">Status Ekstensi Jembatan KIPAPP</CardTitle>
          </div>
          <CardDescription>
            Seluruh aksi Impor dan Kirim ke KIPAPP dikendalikan langsung dari Web Kinara tanpa membuka popup ekstensi.
          </CardDescription>
        </div>

        <Badge variant="outline" className={meta.badgeClass}>
          {status === 'checking' && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />}
          {status === 'connected' && <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />}
          {(status === 'not_installed' || status === 'update_required') && (
            <AlertTriangle className="h-3.5 w-3.5" aria-hidden />
          )}
          {status === 'unsupported_browser' && <Monitor className="h-3.5 w-3.5" aria-hidden />}
          <span>{meta.label}</span>
        </Badge>
      </CardHeader>

      <CardContent className="space-y-4">
        {status === 'connected' && (
          <div className="space-y-3">
            <div className="flex flex-col gap-3 rounded-lg border border-emerald-200/80 bg-emerald-50/50 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-emerald-900 dark:bg-emerald-950/20">
              <div className="space-y-1 text-sm">
                <p className="font-medium text-foreground">
                  Ekstensi Kinara KIPAPP Bridge aktif (v{version}).
                </p>
                <p className="text-content-secondary">
                  Jembatan siap menerima perintah langsung dari halaman Web Kinara.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void checkConnection()}
                disabled={isChecking}
              >
                <RefreshCw className={`mr-2 h-4 w-4 ${isChecking ? 'animate-spin' : ''}`} aria-hidden />
                Periksa Ulang
              </Button>
            </div>

            <KipappIdentityGuardGate guard={guard} />
          </div>
        )}

        <KipappConnectionDetail connection={guard.connection} />
      </CardContent>
    </Card>
  );
}
