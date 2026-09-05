"use client";

/**
 * Modul: Komponen klien: delegasi tugas (/delegasi-tugas)
 * Tanggung jawab: Interaksi halaman delegasi (sheet per-anggota, sheet massal,
 * manajemen siklus). Daftar tim & periode aktif datang sebagai props dari
 * Server Component (migrasi 016 Task 7); batch siklus TETAP React Query
 * karena dimutasi SiklusManagementCard lewat invalidasi cache query.
 */

import { useMemo, useState } from "react";
import { Layers, Users2, UserPlus } from "lucide-react";
import { PageHeader } from "@/presentation/components/shared/page-header";
import { Card } from "@/presentation/components/ui/card";
import { Button } from "@/presentation/components/ui/button";
import type { Tim } from "@/presentation/hooks/use-tim";
import { useSiklusPenugasanBatch } from "@/presentation/hooks/use-siklus-penugasan";
import { DelegasiAktivitasSheet } from "@/presentation/components/task/delegasi-aktivitas-sheet";
import { BulkDelegasiKegiatanSheet } from "@/presentation/components/task/bulk-delegasi-kegiatan-sheet";
import { SiklusManagementCard } from "@/presentation/components/task/siklus-management-card";
import { Separator } from "@/presentation/components/ui/separator";

interface DelegasiTugasClientProps {
  /** Tim yang diketuai pegawai ini (sudah difilter server). */
  myTims: Tim[];
  /** ID periode aktif untuk pembuatan siklus ("" bila tidak ada). */
  periodeId: string;
  pegawaiId: string;
}

export function DelegasiTugasClient({ myTims, periodeId, pegawaiId }: DelegasiTugasClientProps) {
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
          <Card key={tim.id} className="p-4 space-y-4">
            {/* Header tim + tombol Delegasi Massal */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2 text-navy-800 font-medium">
                <Users2 className="h-4 w-4" />
                <span className="truncate">{tim.name}</span>
                <span className="text-xs text-navy-500 font-normal ml-1">
                  ({anggotaLain.length} anggota)
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleOpenBulk(tim.id)}
                >
                  <Layers className="h-3.5 w-3.5 mr-1.5" />
                  Delegasi Massal
                </Button>
              </div>
            </div>

            {/*
              Panel manajemen siklus mingguan tim ini.
              Data siklus diprefetch lewat batch query sehingga semua tim tidak memicu request terpisah.
            */}
            <div className="rounded-lg border border-warm-200 bg-warm-50/60 p-3">
              <SiklusManagementCard
                timId={tim.id}
                periodeId={periodeId}
                siklusItems={siklusByTimId.get(tim.id) ?? []}
                isBatchLoading={siklusBatchLoading}
              />
            </div>

            <Separator />

            {anggotaLain.length === 0 ? (
              <p className="text-sm text-navy-400">
                Belum ada anggota lain dalam tim ini.
              </p>
            ) : (
              <div className="divide-y divide-warm-100">
                {anggotaLain.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between py-2.5 gap-3"
                  >
                    <div className="flex items-center gap-3">
                      {/* Avatar inisial anggota */}
                      <div className="w-8 h-8 rounded-full bg-navy-100 flex items-center justify-center text-navy-600 text-sm font-semibold shrink-0">
                        {a.pegawai.namaLengkap
                          .split(" ")
                          .map((n) => n[0])
                          .join("")
                          .substring(0, 2)
                          .toUpperCase()}
                      </div>
                      <span className="text-sm text-navy-800">{a.pegawai.namaLengkap}</span>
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
          </Card>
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
