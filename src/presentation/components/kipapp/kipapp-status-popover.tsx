'use client';

/**
 * Modul: Status ringkas ekstensi KIPAPP di halaman Aktivitas Saya.
 * Tanggung jawab: Menampilkan status koneksi dan akun KIPAPP sebagai satu tombol
 * kecil; penjelasan dan tindakannya (pasang, perbarui, login, periksa ulang)
 * dibuka lewat popover. Tidak tampil saat ekstensi siap dipakai.
 */

import {
  AlertTriangle,
  ChevronDown,
  Info,
  Loader2,
  Monitor,
  ShieldAlert,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react';
import { Button } from '@/presentation/components/registry-ui/button';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/presentation/components/registry-ui/popover';
import { KipappConnectionDetail } from '@/presentation/components/kipapp/kipapp-connection-card';
import { KipappIdentityGuardGate } from '@/presentation/components/kipapp/kipapp-identity-guard-gate';
import type { KipappIdentityGuardState } from '@/presentation/hooks/use-kipapp-identity-guard';

interface StatusSummary {
  label: string;
  icon: LucideIcon;
  iconClass: string;
}

export interface KipappStatusPopoverProps {
  guard: KipappIdentityGuardState;
  /** Kirim terakhir ditahan Identity Guard; status akun tetap tampil walau sudah pulih. */
  guardBlocked?: boolean;
}

const CHECKING: StatusSummary = {
  label: 'memeriksa…',
  icon: Loader2,
  iconClass: 'animate-spin text-content-secondary',
};

/** Ringkas status koneksi + akun menjadi satu label; `null` bila tidak ada yang perlu ditampilkan. */
function summarize(guard: KipappIdentityGuardState, guardBlocked: boolean): StatusSummary | null {
  switch (guard.connection.status) {
    case 'checking':
      return CHECKING;
    case 'not_installed':
      return { label: 'ekstensi belum terpasang', icon: AlertTriangle, iconClass: 'text-warning' };
    case 'not_configured':
      return { label: 'belum tersedia', icon: Info, iconClass: 'text-content-secondary' };
    case 'update_required':
      return { label: 'ekstensi perlu diperbarui', icon: AlertTriangle, iconClass: 'text-warning' };
    case 'unsupported_browser':
      return {
        label:
          guard.connection.browserReason === 'MOBILE_DEVICE'
            ? 'hanya di komputer'
            : 'peramban tidak didukung',
        icon: Monitor,
        iconClass: 'text-content-secondary',
      };
  }

  // Didahulukan dari status login: login tidak menolong bila ekstensi belum bisa mengirim.
  if (!guard.connection.canKirim) {
    return { label: 'Kirim belum tersedia', icon: Info, iconClass: 'text-content-secondary' };
  }

  switch (guard.status) {
    case 'unauthenticated':
      return { label: 'belum login', icon: AlertTriangle, iconClass: 'text-warning' };
    case 'mismatch':
      return { label: 'akun tidak cocok', icon: ShieldAlert, iconClass: 'text-destructive' };
  }

  if (!guardBlocked) return null;
  switch (guard.status) {
    case 'error':
      return { label: 'gagal memeriksa akun', icon: AlertTriangle, iconClass: 'text-warning' };
    case 'verified':
      return { label: 'akun terverifikasi', icon: ShieldCheck, iconClass: 'text-success' };
    default:
      return CHECKING;
  }
}

/** Tombol status KIPAPP satu baris dengan rincian di popover. */
export function KipappStatusPopover({ guard, guardBlocked = false }: KipappStatusPopoverProps) {
  const summary = summarize(guard, guardBlocked);
  if (!summary) return null;

  const Icon = summary.icon;

  return (
    <Popover>
      {/* Pembungkus tetap terpasang sejak "memeriksa…" agar perubahan status dibacakan. */}
      <div role="status" className="max-w-full">
        <PopoverTrigger asChild>
          <Button type="button" variant="outline" size="sm" className="group max-w-full">
            <Icon className={summary.iconClass} aria-hidden />
            <span className="truncate">KIPAPP: {summary.label}</span>
            <ChevronDown
              className="text-content-secondary transition-transform duration-fast group-data-[state=open]:rotate-180 motion-reduce:transition-none"
              aria-hidden
            />
          </Button>
        </PopoverTrigger>
      </div>
      {/* Isi memakai kotak rincian yang sama dengan halaman Integrasi KIPAPP, yang sudah berbingkai. */}
      <PopoverContent
        align="end"
        collisionPadding={16}
        aria-label="Status ekstensi KIPAPP"
        className="w-96 max-w-[calc(100vw-2rem)] rounded-lg border-0 p-0"
      >
        {guard.connection.status === 'connected' && !guard.connection.canKirim ? (
          <div className="space-y-1 rounded-lg border border-border-default bg-muted/40 p-4 text-sm">
            <p className="font-medium text-foreground">Kirim ke KIPAPP belum tersedia.</p>
            <p className="text-content-secondary">
              Ekstensi yang terpasang baru bisa mengimpor. Catat aktivitas seperti biasa di Kinara; pelaksanaan masih diisi langsung di KIPAPP.
            </p>
          </div>
        ) : guard.connection.status === 'connected' ? (
          <KipappIdentityGuardGate guard={guard} />
        ) : (
          <KipappConnectionDetail connection={guard.connection} />
        )}
      </PopoverContent>
    </Popover>
  );
}
