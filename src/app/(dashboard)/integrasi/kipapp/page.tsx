'use client';

/**
 * Modul: Halaman: /integrasi/kipapp
 * Tanggung jawab: Halaman khusus PPK dan Admin HR untuk memantau koneksi ekstensi
 * jembatan KIPAPP dan mengendalikan integrasi KIPAPP dari Web Kinara.
 */

import { useSession } from 'next-auth/react';
import { ShieldAlert } from 'lucide-react';
import { isAdminOrHR } from '@/application/policies/role-policy';
import { PageHeader } from '@/presentation/components/shared/page-header';
import { EmptyState } from '@/presentation/components/shared/empty-state';
import { KipappConnectionCard } from '@/presentation/components/kipapp/kipapp-connection-card';

export default function IntegrasiKipappPage() {
  const { data: session, status } = useSession();

  if (status === 'loading') {
    return (
      <div className="space-y-6" role="status" aria-label="Memuat halaman Integrasi KIPAPP">
        <div className="h-8 w-56 animate-pulse rounded-md bg-muted" />
        <div className="h-44 w-full animate-pulse rounded-xl bg-muted" />
      </div>
    );
  }

  if (!isAdminOrHR(session)) {
    return (
      <EmptyState
        icon={ShieldAlert}
        title="Akses Terbatas"
        description="Halaman Integrasi KIPAPP hanya tersedia untuk peran PPK dan Admin HR."
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Integrasi KIPAPP"
        description="Kelola koneksi ekstensi jembatan KIPAPP untuk impor susunan tim, proyek, dan RK dari KIPAPP."
      />

      <KipappConnectionCard />
    </div>
  );
}
