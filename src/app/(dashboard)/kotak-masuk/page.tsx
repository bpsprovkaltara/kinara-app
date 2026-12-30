"use client";

/**
 * Modul: Halaman: /kotak-masuk
 * Tanggung jawab: Kotak Masuk surel kantor (IMAP, hanya baca): form koneksi bila belum
 *   terhubung atau kata sandi ditolak, selain itu daftar dan pembaca surel.
 */

import { MailX } from "lucide-react";
import { Skeleton } from "@/presentation/components/registry-ui/skeleton";
import { EmptyState } from "@/presentation/components/shared/empty-state";
import { KotakMasukConnectCard } from "@/presentation/components/kotak-masuk/kotak-masuk-connect-card";
import { KotakMasukView } from "@/presentation/components/kotak-masuk/kotak-masuk-view";
import { useKotakMasukStatus } from "@/presentation/hooks/use-kotak-masuk";

export default function KotakMasukPage() {
  const status = useKotakMasukStatus();

  if (status.isLoading) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Memuat Kotak Masuk">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  if (status.isError || !status.data) {
    return <EmptyState icon={MailX} title="Kotak Masuk gagal dimuat" description="Coba muat ulang halaman." />;
  }

  const { enabled, allowedDomain, webmailUrl, connection } = status.data;
  if (!enabled) {
    return (
      <EmptyState
        icon={MailX}
        title="Kotak Masuk belum diaktifkan"
        description="Admin perlu mengisi konfigurasi server surel kantor di Kinara."
      />
    );
  }

  if (!connection?.connected || !connection.username) {
    return (
      <KotakMasukConnectCard
        allowedDomain={allowedDomain}
        reconnectUsername={connection?.status === "ERROR" ? connection.username : null}
      />
    );
  }

  return <KotakMasukView username={connection.username} webmailUrl={webmailUrl} />;
}
