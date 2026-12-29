'use client';

/**
 * Modul: Halaman: /integrasi/kipapp
 * Tanggung jawab: Halaman khusus KEPALA dan Bagian Umum untuk memantau koneksi ekstensi
 * jembatan KIPAPP, menjalankan impor satker 1-klik 3 scope berurutan, memantau
 * riwayat batch + reprocess, dan mengunggah JSON manual sebagai jalur cadangan.
 */

import { useSession } from 'next-auth/react';
import { ShieldAlert } from 'lucide-react';
import { isKepalaOrUmum } from '@/application/policies/role-policy';
import { PageHeader } from '@/presentation/components/shared/page-header';
import { EmptyState } from '@/presentation/components/shared/empty-state';
import { Skeleton } from '@/presentation/components/registry-ui/skeleton';
import { useKipappIdentityGuard } from '@/presentation/hooks/use-kipapp-identity-guard';
import { KipappConnectionCard } from '@/presentation/components/kipapp/kipapp-connection-card';
import { KipappImportPanel } from '@/presentation/components/kipapp/kipapp-import-panel';
import { KipappBatchHistoryCard } from '@/presentation/components/kipapp/kipapp-batch-history-card';
import { KipappManualUploadCard } from '@/presentation/components/kipapp/kipapp-manual-upload-card';

function IntegrasiKipappContent() {
  const guard = useKipappIdentityGuard();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Integrasi KIPAPP"
        description="Impor susunan tim, proyek, dan RK dari KIPAPP dalam 1 klik, pantau riwayat batch, atau unggah JSON manual."
      />

      <KipappConnectionCard guard={guard} />
      <KipappImportPanel guard={guard} />
      <KipappBatchHistoryCard />
      <KipappManualUploadCard />
    </div>
  );
}

export default function IntegrasiKipappPage() {
  const { data: session, status } = useSession();

  if (status === 'loading') {
    return (
      <div className="space-y-6" role="status" aria-label="Memuat halaman Integrasi KIPAPP">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-44 w-full rounded-xl" />
      </div>
    );
  }

  if (!isKepalaOrUmum(session)) {
    return (
      <EmptyState
        icon={ShieldAlert}
        title="Akses Terbatas"
        description="Halaman Integrasi KIPAPP hanya tersedia untuk peran Kepala dan Bagian Umum."
      />
    );
  }

  return <IntegrasiKipappContent />;
}
