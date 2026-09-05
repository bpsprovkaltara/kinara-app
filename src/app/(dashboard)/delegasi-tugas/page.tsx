/**
 * Modul: Halaman: /delegasi-tugas
 * Tanggung jawab: Server Component — resolve daftar tim yang diketuai + periode
 * aktif via composition root, oper sebagai props ke komponen klien (migrasi
 * 016 Task 7). Batch siklus mingguan tetap React Query di klien karena
 * dimutasi SiklusManagementCard.
 */

import { redirect } from "next/navigation";

import { getSafeSession } from "@/infrastructure/auth/safe-session";
import { getScopedTimFilters } from "@/application/policies/role-policy";
import { resolveListTimUseCase } from "@/application/composition/tim";
import { getCachedPeriodeKinerja } from "@/application/services/cached-data-service";
import { unwrap } from "@/interface-adapters/http/unwrap";
import type { Tim } from "@/presentation/hooks/use-tim";
import { PageHeader } from "@/presentation/components/shared/page-header";
import { EmptyState } from "@/presentation/components/shared/empty-state";
import { Users2 } from "lucide-react";
import { DelegasiTugasClient } from "@/presentation/components/task/delegasi-tugas-client";

export default async function DelegasiTugasPage() {
  const session = await getSafeSession();
  if (!session) {
    redirect("/login");
  }

  const pegawaiId = session.user?.pegawai?.id ?? "";

  // Tim yang diketuai pegawai ini — filter di server (paritas route GET /tim:
  // scoping role + ketuaPegawaiId, bukan saring-di-browser).
  const myTims: Tim[] = pegawaiId
    ? await (async () => {
        const result = unwrap(
          await resolveListTimUseCase().execute({
            filters: {
              ketuaPegawaiId: pegawaiId,
              limit: 100,
              ...getScopedTimFilters(session),
            },
          }),
        );
        // Bentuk identik respons API lama (tanggal ISO string) untuk props klien.
        return JSON.parse(JSON.stringify(result.data.map((tim) => tim.toJSON()))) as Tim[];
      })()
    : [];

  // Empty state saat bukan ketua tim mana pun
  if (myTims.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Delegasi Tugas"
          description="Buat tugas untuk anggota tim yang Anda pimpin."
        />
        <EmptyState
          icon={Users2}
          title="Anda bukan ketua tim mana pun"
          description="Fitur delegasi tugas hanya tersedia untuk ketua tim aktif."
        />
      </div>
    );
  }

  // ID periode aktif untuk pembuatan siklus (paritas useActivePeriode).
  const { data: periodeAktif } = await getCachedPeriodeKinerja({ isActive: true });
  const periodeId = periodeAktif?.[0]?.id ?? "";

  return (
    <DelegasiTugasClient myTims={myTims} periodeId={periodeId} pegawaiId={pegawaiId} />
  );
}
