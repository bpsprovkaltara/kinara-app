"use client";

/**
 * Modul: Halaman: /m/tugas (Tugas saya)
 * Tanggung jawab: Daftar aktivitas tertaut milik pegawai (dari delegasi atau RK),
 * disaring per status di server dan dipaginasi. Bukti dukung dibuka dari tiap kartu.
 */

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/presentation/components/registry-ui/button";
import { cn } from "@/shared/utils/cn";
import { isAuditor } from "@/application/policies/role-policy";
import { useAktivitasList } from "@/presentation/hooks/use-aktivitas";
import { useBuktiDukungSheet } from "@/presentation/components/mobile/bukti-dukung-sheet";
import { MobileAktivitasSection } from "@/presentation/components/mobile/mobile-aktivitas-section";

const PAGE_LIMIT = 20;

/** Filter status; `undefined` = semua status. */
const TUGAS_STATUS_FILTERS = [
  { value: undefined, label: "Semua" },
  { value: "TODO", label: "Belum mulai" },
  { value: "IN_PROGRESS", label: "Berjalan" },
  { value: "REVISI", label: "Revisi" },
  { value: "REVIEW", label: "Direview" },
  { value: "DONE", label: "Selesai" },
] as const;

type StatusFilter = (typeof TUGAS_STATUS_FILTERS)[number]["value"];

export default function MobileTugasSayaPage() {
  const { data: session, status: sessionStatus } = useSession();
  const pegawaiId = session?.user?.pegawai?.id;
  const readOnly = sessionStatus === "loading" || isAuditor(session);
  const { openBukti, buktiSheet } = useBuktiDukungSheet({ pegawaiId, readOnly });
  const [status, setStatus] = useState<StatusFilter>(undefined);
  const [page, setPage] = useState(1);
  const [today, setToday] = useState<Date | null>(null);

  useEffect(() => setToday(new Date()), []);

  const query = useAktivitasList(
    { pegawaiId, status, page, limit: PAGE_LIMIT },
    { enabled: !!pegawaiId },
  );
  const pagination = query.data?.pagination;

  function selectStatus(next: StatusFilter) {
    setStatus(next);
    setPage(1);
  }

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold text-content-primary">Tugas saya</h1>

      <div role="group" aria-label="Saring status" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {TUGAS_STATUS_FILTERS.map((option) => {
          const active = option.value === status;
          return (
            <button
              key={option.label}
              type="button"
              aria-pressed={active}
              onClick={() => selectStatus(option.value)}
              className={cn(
                "shrink-0 rounded-full border px-3 py-1.5 text-sm transition-[color,background-color,border-color,transform] duration-fast ease-out active:scale-[0.98]",
                active
                  ? "border-brand-primary bg-brand-primary text-brand-primary-fg"
                  : "border-border-default bg-surface-raised text-content-secondary",
              )}
            >
              {option.label}
            </button>
          );
        })}
      </div>

      <MobileAktivitasSection
        title={pagination ? `${pagination.total} tugas` : "Tugas"}
        items={query.data?.data}
        isLoading={sessionStatus === "loading" || query.isLoading}
        isError={query.isError}
        onRetry={() => query.refetch()}
        emptyText="Tidak ada tugas dengan status ini."
        today={today}
        onOpenBukti={openBukti}
        readOnly={readOnly}
      />

      {pagination && pagination.totalPages > 1 ? (
        <div className="flex items-center justify-between gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={!pagination.hasPreviousPage}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            <ChevronLeft className="size-4" aria-hidden="true" />
            Sebelumnya
          </Button>
          <span className="text-sm text-content-secondary">
            Halaman {pagination.page} dari {pagination.totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={!pagination.hasNextPage}
            onClick={() => setPage((p) => p + 1)}
          >
            Berikutnya
            <ChevronRight className="size-4" aria-hidden="true" />
          </Button>
        </div>
      ) : null}
      {buktiSheet}
    </div>
  );
}
