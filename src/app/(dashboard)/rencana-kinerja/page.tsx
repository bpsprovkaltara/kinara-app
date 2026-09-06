/**
 * Modul: Halaman: /rencana-kinerja
 * Tanggung jawab: Server Component — resolve daftar periode (cache referensi
 * bersama) dan hierarki IKU→Tim→RK Ketua→Proyek→RK Anggota via composition
 * dengan paritas route GET /api/v1/rencana-kinerja (gate login, hasil use case
 * langsung tanpa mapping DTO tambahan); interaksi expand/collapse dan pemilih
 * periode tetap di komponen klien (migrasi 016 Task 7).
 */

import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Loader2 } from "lucide-react";

import { getSafeSession } from "@/infrastructure/auth/safe-session";
import { getCachedPeriodeKinerja } from "@/application/services/cached-data-service";
import { resolveGetRencanaKinerjaHierarchyUseCase } from "@/application/composition/rencana-kinerja";
import { unwrap } from "@/interface-adapters/http/unwrap";
import type { PeriodeKinerjaData } from "@/presentation/hooks/use-periode";
import type { RKIKUNode } from "@/presentation/hooks/use-rencana-kinerja";
import { RencanaKinerjaClient } from "@/presentation/components/rencana-kinerja/rencana-kinerja-client";

/** Paritas default PeriodeListQuerySchema yang dipakai hook lama tanpa filter. */
const PERIODE_PAGE = { page: 1, limit: 20 } as const;

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function RencanaKinerjaSectionLoading() {
  return (
    <div className="flex items-center justify-center py-12">
      <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
    </div>
  );
}

async function RencanaKinerjaSection({
  selectedPeriodeId,
}: {
  /** "" bila pengguna belum memilih — pakai periode aktif. */
  selectedPeriodeId: string;
}) {
  const { data } = await getCachedPeriodeKinerja(PERIODE_PAGE);
  const periodes = JSON.parse(JSON.stringify(data)) as PeriodeKinerjaData[];
  const activePeriode = periodes.find((p) => p.isActive);
  const periodeId = selectedPeriodeId || activePeriode?.id || "";

  // Paritas hook lama: hierarki hanya diambil bila periode efektif ada; error
  // use case (unwrap throw) dipetakan ke kartu "Gagal memuat data", bukan
  // melempar error boundary.
  let ikuList: RKIKUNode[] = [];
  let loadError = false;
  if (periodeId) {
    try {
      ikuList = JSON.parse(
        JSON.stringify(unwrap(await resolveGetRencanaKinerjaHierarchyUseCase().execute({ periodeId }))),
      ) as RKIKUNode[];
    } catch {
      loadError = true;
    }
  }

  return (
    <RencanaKinerjaClient
      periodes={periodes}
      periodeId={periodeId}
      ikuList={ikuList}
      loadError={loadError}
    />
  );
}

export default async function RencanaKinerjaPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const session = await getSafeSession();
  if (!session) {
    redirect("/login");
  }

  const raw = await searchParams;
  const param = raw["periode"];
  const selectedPeriodeId = typeof param === "string" ? param : "";

  return (
    <Suspense key={selectedPeriodeId} fallback={<RencanaKinerjaSectionLoading />}>
      <RencanaKinerjaSection selectedPeriodeId={selectedPeriodeId} />
    </Suspense>
  );
}
