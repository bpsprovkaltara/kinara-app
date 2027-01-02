"use client";

/**
 * Konten tab "SKP" pada detail pegawai — Kepala dan Bagian Umum membaca SKP, RK Utama,
 * RK Tambahan, dan IKI yang sudah disinkronkan pegawai itu (spec #223). Hanya membaca.
 */

import { FileQuestion } from "lucide-react";
import { Button } from "@/presentation/components/registry-ui/button";
import { Skeleton } from "@/presentation/components/registry-ui/skeleton";
import { TabsContent } from "@/presentation/components/registry-ui/tabs";
import { EmptyState } from "@/presentation/components/shared/empty-state";
import {
  SkpTriwulanTabs,
  TahunSkpSelect,
  TerakhirSinkron,
} from "@/presentation/components/skp/skp-triwulan-tabs";
import type { useSkpPegawai, useTahunSkp } from "@/presentation/hooks/use-skp-saya";

interface PegawaiSkpTabProps {
  tahunSkp: ReturnType<typeof useTahunSkp>;
  query: ReturnType<typeof useSkpPegawai>;
}

export function PegawaiSkpTab({ tahunSkp, query }: PegawaiSkpTabProps) {
  const { tahun, daftarTahun, setTahun } = tahunSkp;
  const skp = query.data ?? [];

  return (
    <TabsContent value="skp" className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <TahunSkpSelect tahun={tahun} daftarTahun={daftarTahun} onChange={setTahun} />
        <TerakhirSinkron skp={skp} />
      </div>
      {query.isLoading ? (
        <Skeleton className="h-64 w-full" aria-label="Memuat SKP" />
      ) : query.isError ? (
        <EmptyState
          icon={FileQuestion}
          title="SKP gagal dimuat"
          description={query.error.message}
          action={
            <Button type="button" variant="outline" onClick={() => void query.refetch()}>
              Coba lagi
            </Button>
          }
        />
      ) : skp.length === 0 ? (
        <EmptyState
          icon={FileQuestion}
          title={`Belum ada SKP ${tahun} di Kinara`}
          description="SKP muncul di sini setelah pegawai ini menekan Sinkron SKP."
        />
      ) : (
        <SkpTriwulanTabs
          tahun={tahun}
          skp={skp}
          renderKosong={(judul) => (
            <EmptyState
              icon={FileQuestion}
              title={`${judul} belum ada di Kinara`}
              description="SKP ini belum ada di KIPAPP saat pegawai terakhir menyinkronkan."
            />
          )}
        />
      )}
    </TabsContent>
  );
}
