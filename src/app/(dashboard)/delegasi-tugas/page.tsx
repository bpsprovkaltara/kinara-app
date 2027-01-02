"use client";

/**
 * Modul: Halaman: /delegasi-tugas
 * Tanggung jawab: UI halaman ketua tim untuk mendelegasikan aktivitas ke anggotanya.
 * Hanya dapat diakses oleh pengguna yang merupakan ketua minimal satu tim.
 */

import { useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { useQueryClient } from "@tanstack/react-query";
import { isAuditor } from "@/application/policies/role-policy";
import { Send, Users2 } from "lucide-react";
import { PageHeader } from "@/presentation/components/shared/page-header";
import { EmptyState } from "@/presentation/components/shared/empty-state";
import { EmptyState as RegistryEmptyState } from "@/presentation/components/patterns/empty-state";
import { PageSkeleton } from "@/presentation/components/shared/page-skeleton";
import { SectionCard } from "@/presentation/components/patterns/section-card";
import { Card } from "@/presentation/components/registry-ui/card";
import { Button } from "@/presentation/components/registry-ui/button";
import { useTimList } from "@/presentation/hooks/use-tim";
import { useActivePeriode } from "@/presentation/hooks/use-periode";
import {
  useSiklusPenugasanBatch,
  type SiklusPenugasanDTO,
} from "@/presentation/hooks/use-siklus-penugasan";
import { useAktivitasList } from "@/presentation/hooks/use-aktivitas";
import {
  BagikanTugasSheet,
  type BagikanTugasMember,
} from "@/presentation/components/task/bagikan-tugas-sheet";
import { SiklusManagementCard } from "@/presentation/components/task/siklus-management-card";
import { getWitaWeekBounds, toIsoDate } from "@/shared/utils/siklus-dates";
import { Separator } from "@/presentation/components/registry-ui/separator";

/**
 * Komponen halaman delegasi tugas.
 * Menampilkan daftar tim yang diketuai pengguna saat ini beserta anggotanya.
 * Klik anggota membuka sheet form delegasi tugas.
 */
export default function DelegasiTugasPage() {
  const { data: session, status: sessionStatus } = useSession();
  const readOnly = isAuditor(session);
  const pegawaiId = readOnly ? undefined : session?.user?.pegawai?.id;

  // Filter di server agar navigasi tidak memuat semua tim lalu disaring di browser.
  const timFilters = useMemo(
    () => (pegawaiId ? { ketuaPegawaiId: pegawaiId, limit: 100 } : {}),
    [pegawaiId],
  );
  const {
    data: timRes,
    isLoading: timLoading,
    isError: timError,
    refetch: refetchTim,
  } = useTimList(timFilters, {
    enabled: !!pegawaiId,
  });
  const { data: periodeRes } = useActivePeriode();

  // ID periode aktif untuk pembuatan siklus
  const periodeId = periodeRes?.data?.[0]?.id ?? "";

  // Hanya tampilkan tim yang diketuai pengguna ini
  const myTims = useMemo(() => {
    const all = timRes?.data ?? [];
    if (!pegawaiId) return [];
    // Guard client-side tetap dipertahankan untuk mencegah data tidak sesuai scope.
    return all.filter((t) =>
      t.anggota?.some((a) => a.pegawai.id === pegawaiId && a.isKetua),
    );
  }, [timRes?.data, pegawaiId]);

  const myTimIds = useMemo(() => myTims.map((tim) => tim.id), [myTims]);
  const { data: siklusBatchRes, isLoading: siklusBatchLoading, isError: siklusBatchError } =
    useSiklusPenugasanBatch(myTimIds, "MINGGUAN", {
      enabled: myTimIds.length > 0,
    });
  const siklusByTimId = useMemo(() => {
    const grouped = new Map<string, NonNullable<typeof siklusBatchRes>["data"]>();
    for (const siklus of siklusBatchRes?.data ?? []) {
      grouped.set(siklus.timId, [...(grouped.get(siklus.timId) ?? []), siklus]);
    }
    return grouped;
  }, [siklusBatchRes?.data]);

  const queryClient = useQueryClient();

  /**
   * Setelah tugas tersimpan: muat siklus dulu (bisa baru dibuat server), baru
   * daftar aktivitas, agar jumlah tugas minggu ini tidak tertinggal oleh
   * permintaan yang terkirim sebelum tugas tersimpan.
   */
  async function muatUlangSetelahBagikan() {
    await queryClient.refetchQueries({ queryKey: ["siklus-penugasan"], type: "active" });
    await queryClient.refetchQueries({ queryKey: ["aktivitas", "list"], type: "active" });
  }

  // Form "Bagikan tugas": tim dan anggota yang langsung terpilih
  const [sheet, setSheet] = useState<{
    timId: string;
    timName: string;
    members: BagikanTugasMember[];
    initialSelected: string[];
  } | null>(null);

  if (readOnly) {
    return (
      <EmptyState
        icon={Users2}
        title="Akses hanya baca"
        description="Peran Auditor tidak dapat mendelegasikan tugas."
      />
    );
  }

  // Tampilkan empty state saat bukan ketua tim mana pun
  const isInitialLoading = sessionStatus === "loading" || timLoading;

  if (isInitialLoading) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Delegasi Tugas"
          description="Bagikan tugas kepada anggota tim Anda."
        />
        <PageSkeleton variant="cards" rows={2} />
      </div>
    );
  }

  // Galat muat tim jangan sampai terbaca sebagai "bukan ketua tim".
  if (timError) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Delegasi Tugas"
          description="Bagikan tugas kepada anggota tim Anda."
        />
        <Card>
          <RegistryEmptyState
            illustration="error"
            title="Gagal memuat tim"
            description="Periksa koneksi Anda, lalu coba lagi."
            action={{ label: "Coba Lagi", onClick: () => void refetchTim(), variant: "outline" }}
          />
        </Card>
      </div>
    );
  }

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

  return (
    <div className="space-y-6">
      <PageHeader
        title="Delegasi Tugas"
        description="Bagikan tugas kepada anggota tim Anda. Siklus mingguan diurus otomatis."
      />

      {myTims.map((tim) => {
        // Anggota selain diri sendiri (ketua)
        const anggotaLain: BagikanTugasMember[] = (tim.anggota ?? [])
          .filter((a) => a.pegawai.id !== pegawaiId)
          .map((a) => ({ id: a.pegawai.id, namaLengkap: a.pegawai.namaLengkap }));

        return (
          <TimDelegasiCard
            key={tim.id}
            timId={tim.id}
            timName={tim.name}
            members={anggotaLain}
            periodeId={periodeId}
            siklusItems={siklusByTimId.get(tim.id) ?? []}
            isSiklusLoading={siklusBatchLoading}
            isSiklusError={siklusBatchError}
            onBagikan={(initialSelected) =>
              setSheet({ timId: tim.id, timName: tim.name, members: anggotaLain, initialSelected })
            }
          />
        );
      })}

      {sheet && (
        <BagikanTugasSheet
          open={!!sheet}
          onOpenChange={(open) => {
            if (!open) setSheet(null);
          }}
          timId={sheet.timId}
          timName={sheet.timName}
          members={sheet.members}
          initialSelected={sheet.initialSelected}
          onSaved={() => void muatUlangSetelahBagikan()}
        />
      )}
    </div>
  );
}

interface TimDelegasiCardProps {
  timId: string;
  timName: string;
  members: BagikanTugasMember[];
  periodeId: string;
  siklusItems: SiklusPenugasanDTO[];
  isSiklusLoading: boolean;
  isSiklusError: boolean;
  onBagikan: (initialSelected: string[]) => void;
}

type AktivitasPenerima = {
  pegawaiId?: string | null;
  rkAnggota?: { rkAnggota?: { anggota?: { pegawaiId?: string }[] } } | null;
};

/**
 * Kartu satu tim: status siklus minggu ini, tombol "Bagikan tugas", dan daftar
 * anggota dengan jumlah tugas minggu ini agar ketua tahu siapa yang sudah dapat.
 */
function TimDelegasiCard({
  timId,
  timName,
  members,
  periodeId,
  siklusItems,
  isSiklusLoading,
  isSiklusError,
  onBagikan,
}: TimDelegasiCardProps) {
  const mingguIni = useMemo(() => toIsoDate(getWitaWeekBounds().start), []);
  const siklusIni = siklusItems.find(
    (s) => s.startDate.slice(0, 10) === mingguIni && s.status !== "DITUTUP",
  );
  const { data: aktivitasRes, isLoading, isError } = useAktivitasList(
    { siklusId: siklusIni?.id, limit: 100 },
    { enabled: !!siklusIni },
  );
  const loaded = aktivitasRes?.data?.length ?? 0;
  const total = aktivitasRes?.total ?? aktivitasRes?.pagination?.total ?? loaded;
  const incomplete = !!siklusIni && total > loaded;
  const jumlahPerAnggota = useMemo(() => {
    const counts = new Map<string, number>();
    if (!siklusIni) return counts;
    for (const a of (aktivitasRes?.data ?? []) as AktivitasPenerima[]) {
      const ids = a.pegawaiId
        ? [a.pegawaiId]
        : (a.rkAnggota?.rkAnggota?.anggota ?? []).map((x) => x.pegawaiId).filter(Boolean);
      for (const id of new Set(ids)) {
        if (id) counts.set(id, (counts.get(id) ?? 0) + 1);
      }
    }
    return counts;
  }, [aktivitasRes?.data, siklusIni]);

  function taskSummary(jumlah: number) {
    if (isSiklusError || (siklusIni && isError)) return "Jumlah tugas gagal dimuat.";
    if (isSiklusLoading || isLoading) return "Memuat jumlah tugas…";
    if (jumlah > 0) return `${jumlah} tugas tercatat di Kinara minggu ini`;
    if (incomplete) return "Tidak ada tugas dalam data yang dimuat.";
    return "Belum ada tugas yang tercatat di Kinara minggu ini.";
  }

  return (
    <SectionCard
      icon={<Users2 aria-hidden="true" />}
      title={timName}
      description={<span className="text-content-secondary">{members.length} anggota</span>}
      action={
        members.length > 0 ? (
          <Button className="h-10" onClick={() => onBagikan([])}>
            <Send className="h-4 w-4 sm:mr-1.5" aria-hidden="true" />
            <span className="hidden sm:inline">Bagikan tugas</span>
            <span className="sr-only sm:hidden">Bagikan tugas</span>
          </Button>
        ) : undefined
      }
      contentClassName="space-y-4"
    >
      {/* Status siklus minggu ini; kontrol manual ada di "Atur siklus". */}
      <div className="rounded-lg border border-border bg-muted/25 p-3">
        <SiklusManagementCard
          timId={timId}
          periodeId={periodeId}
          siklusItems={siklusItems}
          isBatchLoading={isSiklusLoading}
        />
      </div>

      <Separator />
      {incomplete && (
        <p role="status" className="text-sm text-muted-foreground">
          Jumlah tugas belum lengkap. Hanya {loaded} dari {total} tugas yang dimuat.
        </p>
      )}

      {members.length === 0 ? (
        <p className="text-sm text-muted-foreground">Belum ada anggota lain dalam tim ini.</p>
      ) : (
        <div className="divide-y divide-border">
          {members.map((m) => {
            const jumlah = jumlahPerAnggota.get(m.id) ?? 0;
            return (
              <div key={m.id} className="flex items-center justify-between gap-3 py-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-content-secondary">
                    {m.namaLengkap
                      .split(" ")
                      .map((n) => n[0])
                      .join("")
                      .substring(0, 2)
                      .toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-base text-foreground">{m.namaLengkap}</p>
                    <p className="text-sm text-muted-foreground">
                      {taskSummary(jumlah)}
                    </p>
                  </div>
                </div>
                <Button
                  variant="outline"
                  className="h-10 shrink-0"
                  onClick={() => onBagikan([m.id])}
                  aria-label={`Bagikan tugas ke ${m.namaLengkap}`}
                >
                  <Send className="mr-1.5 h-4 w-4" aria-hidden="true" />
                  Bagikan
                </Button>
              </div>
            );
          })}
        </div>
      )}
    </SectionCard>
  );
}
