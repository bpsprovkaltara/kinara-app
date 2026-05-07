"use client";

import { AppShell } from "@/presentation/components/layout/app-shell";
import { PageHeader } from "@/presentation/components/shared/page-header";

/**
 * Halaman task lama dirombak setelah refactor Kegiatan + Aktivitas.
 * Sementara menampilkan placeholder; UI baru akan ada di /aktivitas.
 */
export default function TaskPage() {
  return (
    <AppShell title="Aktivitas" description="Halaman ini sedang dirombak.">
      <div className="space-y-4">
        <PageHeader
          title="Aktivitas"
          description="Halaman ini sedang dirombak. Segera tersedia di /aktivitas."
        />
        <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
          UI Aktivitas baru sedang disiapkan. Pakai API /api/v1/aktivitas dan
          /api/v1/kegiatan untuk integrasi sementara.
        </div>
      </div>
    </AppShell>
  );
}
