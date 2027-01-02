"use client";

/**
 * Modul: Halaman: /m (Hari ini)
 * Tanggung jawab: Beranda aplikasi mobile — catat aktivitas harian, catatan
 * terbaru yang belum tertaut ke RK tim, dan tugas yang sedang dikerjakan atau perlu revisi.
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { format } from "date-fns";
import { id as localeId } from "date-fns/locale";
import { Plus } from "lucide-react";
import { Button } from "@/presentation/components/registry-ui/button";
import { isAuditor } from "@/application/policies/role-policy";
import { useAktivitasList } from "@/presentation/hooks/use-aktivitas";
import { CatatAktivitasSheet } from "@/presentation/components/mobile/catat-aktivitas-sheet";
import { useBuktiDukungSheet } from "@/presentation/components/mobile/bukti-dukung-sheet";
import { InstallPrompt } from "@/presentation/components/mobile/install-prompt";
import { MobileAktivitasSection } from "@/presentation/components/mobile/mobile-aktivitas-section";
import { MOBILE_BASE_PATH, toLocalIsoDate } from "@/shared/utils/pwa";

const SECTION_LIMIT = 10;

export default function MobileHariIniPage() {
  const { data: session, status: sessionStatus } = useSession();
  const pegawaiId = session?.user?.pegawai?.id;
  const readOnly = sessionStatus === "loading" || isAuditor(session);
  const enabled = !!pegawaiId;

  // Tanggal dibaca di perangkat setelah hidrasi supaya zona waktu server tidak ikut.
  const [today, setToday] = useState<Date | null>(null);
  const [catatOpen, setCatatOpen] = useState(false);
  const { openBukti, buktiSheet } = useBuktiDukungSheet({ pegawaiId, readOnly });

  useEffect(() => {
    setToday(new Date());
    // Pintasan manifest "Catat aktivitas" membuka form langsung.
    if (new URLSearchParams(window.location.search).get("catat") === "1") setCatatOpen(true);
  }, []);

  // Scope server membatasi aktivitas belum tertaut ke milik pegawai sendiri,
  // jadi daftar ini tidak memfilter pegawaiId (sama dengan /task).
  const catatan = useAktivitasList(
    { statusTautan: "BELUM_TERTAUT,TERTAUT_RK_SKP", limit: SECTION_LIMIT },
    { enabled },
  );
  const berjalan = useAktivitasList(
    { pegawaiId, status: "IN_PROGRESS", limit: SECTION_LIMIT },
    { enabled },
  );
  const revisi = useAktivitasList({ pegawaiId, status: "REVISI", limit: SECTION_LIMIT }, { enabled });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-content-primary">Hari ini</h1>
          <p className="text-sm text-content-secondary" suppressHydrationWarning>
            {today ? format(today, "EEEE, d MMMM yyyy", { locale: localeId }) : "\u00a0"}
          </p>
        </div>
        {!readOnly ? (
          <Button onClick={() => setCatatOpen(true)}>
            <Plus className="size-4" aria-hidden="true" />
            Catat aktivitas
          </Button>
        ) : null}
      </div>

      <InstallPrompt />

      {revisi.data?.data && revisi.data.data.length > 0 ? (
        <MobileAktivitasSection
          title="Perlu revisi"
          items={revisi.data.data}
          isLoading={false}
          isError={false}
          onRetry={() => revisi.refetch()}
          emptyText=""
          today={today}
          onOpenBukti={openBukti}
          readOnly={readOnly}
        />
      ) : null}

      <MobileAktivitasSection
        title="Sedang dikerjakan"
        items={berjalan.data?.data}
        isLoading={sessionStatus === "loading" || berjalan.isLoading}
        isError={berjalan.isError}
        onRetry={() => berjalan.refetch()}
        emptyText="Belum ada tugas yang sedang dikerjakan."
        today={today}
        onOpenBukti={openBukti}
        readOnly={readOnly}
        action={
          <Link href={`${MOBILE_BASE_PATH}/tugas`} className="text-body-sm font-medium text-content-brand">
            Semua tugas
          </Link>
        }
      />

      <MobileAktivitasSection
        title="Catatan terbaru"
        items={catatan.data?.data}
        isLoading={sessionStatus === "loading" || catatan.isLoading}
        isError={catatan.isError}
        onRetry={() => catatan.refetch()}
        emptyText="Belum ada catatan. Ketuk Catat aktivitas untuk menambah."
        today={today}
        onOpenBukti={openBukti}
        readOnly={readOnly}
      />

      {!readOnly && today ? (
        <CatatAktivitasSheet
          open={catatOpen}
          onOpenChange={setCatatOpen}
          defaultTanggal={toLocalIsoDate(today)}
          onSavedWithBukti={(aktivitas, bukti) =>
            openBukti({ ...aktivitas, statusTautan: aktivitas.statusTautan ?? "BELUM_TERTAUT", pegawaiId }, bukti)
          }
        />
      ) : null}
      {buktiSheet}
    </div>
  );
}
