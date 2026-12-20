"use client";

/**
 * Modul: Halaman: /delegasi-tugas
 * Tanggung jawab: UI halaman ketua tim untuk mendelegasikan aktivitas ke anggotanya.
 * Hanya dapat diakses oleh pengguna yang merupakan ketua minimal satu tim.
 */

import { useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { isAuditor } from "@/application/policies/role-policy";
import {
  Layers,
  Users2,
  UserPlus,
} from "lucide-react";
import { PageHeader } from "@/presentation/components/shared/page-header";
import { EmptyState } from "@/presentation/components/shared/empty-state";
import { EmptyState as RegistryEmptyState } from "@/presentation/components/patterns/empty-state";
import { PageSkeleton } from "@/presentation/components/shared/page-skeleton";
import { SectionCard } from "@/presentation/components/patterns/section-card";
import { Card } from "@/presentation/components/registry-ui/card";
import { Button } from "@/presentation/components/registry-ui/button";
import { useTimList } from "@/presentation/hooks/use-tim";
import { useActivePeriode } from "@/presentation/hooks/use-periode";
import { useSiklusPenugasanBatch } from "@/presentation/hooks/use-siklus-penugasan";
import { DelegasiAktivitasSheet } from "@/presentation/components/task/delegasi-aktivitas-sheet";
import { BulkDelegasiKegiatanSheet } from "@/presentation/components/task/bulk-delegasi-kegiatan-sheet";
import { SiklusManagementCard } from "@/presentation/components/task/siklus-management-card";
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
  const { data: siklusBatchRes, isLoading: siklusBatchLoading } =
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

  // State untuk sheet delegasi per-anggota yang sedang terbuka
  const [sheetOpen, setSheetOpen] = useState(false);
  const [selectedMember, setSelectedMember] = useState<{
    timId: string;
    pegawai: { id: string; namaLengkap: string };
  } | null>(null);

  function handleSelectMember(timId: string, pegawai: { id: string; namaLengkap: string }) {
    setSelectedMember({ timId, pegawai });
    setSheetOpen(true);
  }

  // State untuk sheet delegasi massal per kegiatan
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkTim, setBulkTim] = useState<{ id: string } | null>(null);

  function handleOpenBulk(timId: string) {
    setBulkTim({ id: timId });
    setBulkOpen(true);
  }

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
          description="Pilih anggota tim untuk membuat dan mendelegasikan tugas baru."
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
          description="Pilih anggota tim untuk membuat dan mendelegasikan tugas baru."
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
        description="Pilih anggota tim untuk membuat dan mendelegasikan tugas baru."
      />

      {/* Daftar tim beserta anggota yang dapat didelegasi */}
      {myTims.map((tim) => {
        // Tampilkan anggota selain diri sendiri (ketua)
        const anggotaLain = (tim.anggota ?? []).filter(
          (a) => a.pegawai.id !== pegawaiId,
        );

        return (
          <SectionCard
            key={tim.id}
            icon={<Users2 aria-hidden="true" />}
            title={tim.name}
            description={<span className="text-content-secondary">{anggotaLain.length} anggota</span>}
            action={
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleOpenBulk(tim.id)}
                // Di bawah sm hanya ikon agar nama tim tidak terpotong; nama aksesibel tetap.
                aria-label="Delegasi Massal"
              >
                <Layers className="h-3.5 w-3.5 sm:mr-1.5" aria-hidden="true" />
                <span className="hidden sm:inline">Delegasi Massal</span>
              </Button>
            }
            contentClassName="space-y-4"
          >

            {/*
              Panel manajemen siklus mingguan tim ini.
              Data siklus diprefetch lewat batch query sehingga semua tim tidak memicu request terpisah.
            */}
            <div className="rounded-lg border border-border bg-muted/25 p-3">
              <SiklusManagementCard
                timId={tim.id}
                periodeId={periodeId}
                siklusItems={siklusByTimId.get(tim.id) ?? []}
                isBatchLoading={siklusBatchLoading}
              />
            </div>

            <Separator />

            {anggotaLain.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Belum ada anggota lain dalam tim ini.
              </p>
            ) : (
              <div className="divide-y divide-border">
                {anggotaLain.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between py-2.5 gap-3"
                  >
                    <div className="flex items-center gap-3">
                      {/* Avatar inisial anggota */}
                      <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-content-secondary text-sm font-semibold shrink-0">
                        {a.pegawai.namaLengkap
                          .split(" ")
                          .map((n) => n[0])
                          .join("")
                          .substring(0, 2)
                          .toUpperCase()}
                      </div>
                      <span className="text-sm text-foreground">{a.pegawai.namaLengkap}</span>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        handleSelectMember(tim.id, {
                          id: a.pegawai.id,
                          namaLengkap: a.pegawai.namaLengkap,
                        })
                      }
                    >
                      <UserPlus className="h-3.5 w-3.5 mr-1.5" />
                      Delegasi Tugas
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>
        );
      })}

      {/* Sheet form delegasi per-anggota — ditampilkan saat anggota dipilih */}
      {selectedMember && (
        <DelegasiAktivitasSheet
          open={sheetOpen}
          onOpenChange={(open) => {
            setSheetOpen(open);
            if (!open) setSelectedMember(null);
          }}
          timId={selectedMember.timId}
          pegawai={selectedMember.pegawai}
          periodeId={periodeId}
        />
      )}

      {/* Sheet delegasi massal per kegiatan — ditampilkan saat tombol Delegasi Massal diklik */}
      {bulkTim && (
        <BulkDelegasiKegiatanSheet
          open={bulkOpen}
          onOpenChange={(open) => {
            setBulkOpen(open);
            if (!open) setBulkTim(null);
          }}
          timId={bulkTim.id}
          periodeId={periodeId}
        />
      )}
    </div>
  );
}
