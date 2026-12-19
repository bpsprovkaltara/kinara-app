"use client";

/**
 * Modul: Komponen: siklus-management-card.tsx
 * Tanggung jawab: Manajemen siklus mingguan sebuah tim — satu-satunya tempat
 *   ketua tim dapat membuat, merilis, menjadwalkan rilis, dan menutup siklus.
 *
 * Fitur:
 *   - Tampilkan semua siklus yang sudah dibuat (per baris)
 *   - Buat siklus minggu ini (jika belum ada yang aktif)
 *   - Tambah siklus minggu berikutnya dalam bulan yang sama
 *   - Rilis sekarang / jadwalkan rilis (DRAFT) — per siklus
 *   - Tutup siklus (DIRILIS/BERJALAN) — per siklus
 *   - Indikator lintas bulan saat endDate berbeda bulan dengan startDate
 */

import { useMemo, useState } from "react";
import { AlertTriangle, Calendar, Clock, Loader2, Play, Plus, X } from "lucide-react";
import { Button } from "@/presentation/components/registry-ui/button";
import { Input } from "@/presentation/components/registry-ui/input";
import { Label } from "@/presentation/components/registry-ui/label";
import {
  useCloseSiklus,
  useCreateSiklus,
  useReleaseSiklus,
  useScheduleReleaseSiklus,
  useSiklusPenugasan,
  type SiklusPenugasanDTO,
} from "@/presentation/hooks/use-siklus-penugasan";
import {
  getWeekBounds,
  getWeekBoundsForNthWeek,
  isCrossMonth,
} from "@/shared/utils/siklus-dates";

/** Label tampilan untuk setiap nilai enum status siklus. */
const SIKLUS_STATUS_LABEL: Record<string, string> = {
  DRAFT: "Draft",
  DIRILIS: "Dirilis",
  BERJALAN: "Berjalan",
  DITUTUP: "Ditutup",
};

/**
 * Kelas warna badge berdasarkan status siklus.
 * DRAFT=abu, DIRILIS=ungu, BERJALAN=hijau, DITUTUP=slate.
 */
const SIKLUS_STATUS_CLASS: Record<string, string> = {
  DRAFT: "bg-muted text-content-secondary",
  DIRILIS: "bg-info/15 text-info",
  BERJALAN: "bg-success/15 text-success",
  DITUTUP: "bg-muted text-content-secondary",
};

export interface SiklusManagementCardProps {
  timId: string;
  /** ID periode kinerja aktif. Boleh string kosong — tombol buat siklus
   *  disembunyikan jika tidak ada periodeId. */
  periodeId: string;
  /** Data siklus hasil batch query halaman induk; mencegah request per-card. */
  siklusItems?: SiklusPenugasanDTO[];
  /** Status loading batch dari halaman induk. */
  isBatchLoading?: boolean;
}

/**
 * Komponen: SiklusManagementCard.
 * Panel manajemen siklus mingguan — menampilkan seluruh daftar siklus tim
 * beserta tombol aksi per baris (rilis/tutup/jadwalkan).
 */
export function SiklusManagementCard({
  timId,
  periodeId,
  siklusItems,
  isBatchLoading,
}: SiklusManagementCardProps) {
  const usesBatchData = siklusItems !== undefined;
  const { data: siklusRes, isLoading } = useSiklusPenugasan(timId, "MINGGUAN", {
    enabled: !usesBatchData,
  });

  const now = useMemo(() => new Date(), []);
  // API mengembalikan urutan desc (terbaru dulu); balik ke asc untuk tampilan kronologis
  const siklusList = useMemo(
    () => [...(siklusItems ?? siklusRes?.data ?? [])].reverse(),
    [siklusItems, siklusRes?.data],
  );

  // Siklus bulan berjalan — dipakai untuk menentukan slot minggu berikutnya
  const siklusBulanIni = useMemo(
    () =>
      siklusList.filter((s) => {
        const start = new Date(s.startDate);
        return (
          start.getMonth() === now.getMonth() && start.getFullYear() === now.getFullYear()
        );
      }),
    [siklusList, now],
  );

  // Ada siklus aktif (belum ditutup) — tentukan apakah perlu tampilkan tombol "Buat minggu ini"
  const hasActiveSiklus = siklusList.some(
    (s) => s.status === "DRAFT" || s.status === "DIRILIS" || s.status === "BERJALAN",
  );

  // Cek apakah masih ada minggu berikutnya di bulan ini yang belum dibuat
  const canAddNextWeek = useMemo(() => {
    const nextN = siklusBulanIni.length + 1;
    const bounds = getWeekBoundsForNthWeek(now.getFullYear(), now.getMonth() + 1, nextN);
    return bounds.start.getMonth() === now.getMonth();
  }, [siklusBulanIni.length, now]);

  const createSiklus = useCreateSiklus();
  const releaseSiklus = useReleaseSiklus();
  const closeSiklus = useCloseSiklus();
  const scheduleRelease = useScheduleReleaseSiklus();

  // Melacak siklus mana yang form-jadwalkan-rilis-nya sedang terbuka
  const [scheduleFormSiklusId, setScheduleFormSiklusId] = useState<string | null>(null);
  const [scheduleDateTimeInput, setScheduleDateTimeInput] = useState("");
  const [scheduleError, setScheduleError] = useState("");

  /** Buat siklus mingguan baru untuk minggu berjalan. */
  async function handleBuatSiklus() {
    if (!timId || !periodeId) return;
    const { start, end } = getWeekBounds(new Date());
    await createSiklus.mutateAsync({
      timId,
      periodeKinerjaId: periodeId,
      jenis: "MINGGUAN",
      startDate: start.toISOString().slice(0, 10),
      endDate: end.toISOString().slice(0, 10),
    });
  }

  /** Buat siklus minggu berikutnya dalam bulan berjalan. */
  async function handleTambahMingguBerikutnya() {
    if (!timId || !periodeId) return;
    const nextN = siklusBulanIni.length + 1;
    const bounds = getWeekBoundsForNthWeek(now.getFullYear(), now.getMonth() + 1, nextN);
    if (bounds.start.getMonth() !== now.getMonth()) return;
    await createSiklus.mutateAsync({
      timId,
      periodeKinerjaId: periodeId,
      jenis: "MINGGUAN",
      startDate: bounds.start.toISOString().slice(0, 10),
      endDate: bounds.end.toISOString().slice(0, 10),
    });
  }

  /** Buka form jadwal rilis untuk siklus tertentu. */
  function openScheduleForm(siklusId: string) {
    setScheduleFormSiklusId(siklusId);
    setScheduleDateTimeInput("");
    setScheduleError("");
  }

  /** Tutup form jadwal rilis. */
  function closeScheduleForm() {
    setScheduleFormSiklusId(null);
    setScheduleDateTimeInput("");
    setScheduleError("");
  }

  /** Simpan jadwal rilis untuk siklus yang sedang aktif di form. */
  async function handleScheduleRelease() {
    if (!scheduleFormSiklusId || !scheduleDateTimeInput) return;
    setScheduleError("");
    try {
      const isoString = new Date(scheduleDateTimeInput).toISOString();
      await scheduleRelease.mutateAsync({
        siklusId: scheduleFormSiklusId,
        scheduledReleaseAt: isoString,
      });
      closeScheduleForm();
    } catch (e) {
      setScheduleError(e instanceof Error ? e.message : "Gagal menjadwalkan rilis");
    }
  }

  const fmt = (iso: string) =>
    new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short" });

  if (isLoading || (usesBatchData && isBatchLoading)) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground py-1">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        <span>Memuat siklus...</span>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">
        Siklus mingguan
      </p>

      {/* Daftar semua siklus — satu baris per siklus */}
      {siklusList.length > 0 ? (
        <div className="space-y-1.5">
          {siklusList.map((siklus) => (
            <SiklusRow
              key={siklus.id}
              siklus={siklus}
              fmt={fmt}
              isScheduleFormOpen={scheduleFormSiklusId === siklus.id}
              scheduleDateTimeInput={scheduleDateTimeInput}
              scheduleError={scheduleError}
              onRelease={() => releaseSiklus.mutateAsync(siklus.id)}
              onClose={() => closeSiklus.mutateAsync({ siklusId: siklus.id })}
              onOpenScheduleForm={() => openScheduleForm(siklus.id)}
              onCloseScheduleForm={closeScheduleForm}
              onScheduleDateTimeChange={setScheduleDateTimeInput}
              onSaveSchedule={handleScheduleRelease}
              isReleasePending={releaseSiklus.isPending}
              isClosePending={closeSiklus.isPending}
              isSchedulePending={scheduleRelease.isPending}
            />
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Belum ada siklus minggu ini</p>
      )}

      {/* Tombol buat/tambah siklus */}
      <div className="flex flex-wrap gap-2">
        {!hasActiveSiklus && periodeId && (
          <Button
            size="sm"
            variant="secondary"
            onClick={handleBuatSiklus}
            disabled={createSiklus.isPending}
          >
            {createSiklus.isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />
            ) : (
              <Plus className="h-3.5 w-3.5 mr-1" />
            )}
            Buat siklus minggu ini
          </Button>
        )}

        {siklusBulanIni.length > 0 && canAddNextWeek && periodeId && (
          <Button
            size="sm"
            variant="outline"
            className="border-dashed"
            onClick={handleTambahMingguBerikutnya}
            disabled={createSiklus.isPending}
          >
            {createSiklus.isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />
            ) : (
              <Plus className="h-3.5 w-3.5 mr-1" />
            )}
            Tambah minggu berikutnya
          </Button>
        )}
      </div>
    </div>
  );
}

/** Props untuk sub-komponen baris siklus. */
interface SiklusRowProps {
  siklus: SiklusPenugasanDTO;
  fmt: (iso: string) => string;
  isScheduleFormOpen: boolean;
  scheduleDateTimeInput: string;
  scheduleError: string;
  onRelease: () => void;
  onClose: () => void;
  onOpenScheduleForm: () => void;
  onCloseScheduleForm: () => void;
  onScheduleDateTimeChange: (val: string) => void;
  onSaveSchedule: () => void;
  isReleasePending: boolean;
  isClosePending: boolean;
  isSchedulePending: boolean;
}

/**
 * Sub-komponen: SiklusRow.
 * Satu baris siklus: rentang tanggal, badge status, dan tombol aksi.
 */
function SiklusRow({
  siklus,
  fmt,
  isScheduleFormOpen,
  scheduleDateTimeInput,
  scheduleError,
  onRelease,
  onClose,
  onOpenScheduleForm,
  onCloseScheduleForm,
  onScheduleDateTimeChange,
  onSaveSchedule,
  isReleasePending,
  isClosePending,
  isSchedulePending,
}: SiklusRowProps) {
  const crossMonth = isCrossMonth(new Date(siklus.startDate), new Date(siklus.endDate));
  const statusClass = SIKLUS_STATUS_CLASS[siklus.status] ?? "bg-muted text-content-secondary";

  return (
    <div className="rounded-md border border-border bg-muted/15 px-3 py-2 space-y-2">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        {/* Rentang tanggal */}
        <span className="text-content-secondary font-medium tabular-nums">
          {fmt(siklus.startDate)} — {fmt(siklus.endDate)}
        </span>

        {/* Badge lintas bulan */}
        {crossMonth && (
          <span className="flex items-center gap-1 text-xs text-content-accent bg-warning-bg px-2 py-0.5 rounded-full">
            <AlertTriangle className="h-3 w-3" />
            Lintas bulan
          </span>
        )}

        {/* Badge status */}
        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${statusClass}`}>
          {SIKLUS_STATUS_LABEL[siklus.status] ?? siklus.status}
        </span>

        {/* Info jadwal rilis */}
        {siklus.status === "DRAFT" && siklus.scheduledReleaseAt && (
          <span className="flex items-center gap-1 text-xs text-content-accent bg-warning-bg px-2 py-0.5 rounded-full">
            <Clock className="h-3 w-3" />
            Rilis:{" "}
            {new Date(siklus.scheduledReleaseAt).toLocaleString("id-ID", {
              day: "numeric",
              month: "short",
              hour: "2-digit",
              minute: "2-digit",
            })}
          </span>
        )}

        {/* Tombol aksi DRAFT */}
        {siklus.status === "DRAFT" && (
          <>
            <Button size="sm" onClick={onRelease} disabled={isReleasePending}>
              {isReleasePending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />
              ) : (
                <Play className="h-3.5 w-3.5 mr-1" />
              )}
              Rilis sekarang
            </Button>

            {!isScheduleFormOpen && (
              <Button size="sm" variant="outline" onClick={onOpenScheduleForm}>
                <Calendar className="h-3.5 w-3.5 mr-1" />
                Jadwalkan rilis
              </Button>
            )}
          </>
        )}

        {/* Tombol aksi DIRILIS / BERJALAN */}
        {(siklus.status === "DIRILIS" || siklus.status === "BERJALAN") && (
          <Button size="sm" variant="outline" onClick={onClose} disabled={isClosePending}>
            {isClosePending && <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />}
            Tutup siklus
          </Button>
        )}
      </div>

      {/* Form jadwalkan rilis — tampil inline di bawah baris ini */}
      {isScheduleFormOpen && siklus.status === "DRAFT" && (
        <div className="flex flex-wrap items-end gap-2 border border-border rounded-lg p-3 bg-card">
          <div className="space-y-1">
            <Label className="text-xs">Waktu rilis terjadwal</Label>
            <Input
              type="datetime-local"
              className="h-8 text-sm w-auto"
              value={scheduleDateTimeInput}
              onChange={(e) => onScheduleDateTimeChange(e.target.value)}
              min={new Date().toISOString().slice(0, 16)}
            />
          </div>
          <Button
            size="sm"
            onClick={onSaveSchedule}
            disabled={isSchedulePending || !scheduleDateTimeInput}
          >
            {isSchedulePending && <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />}
            Simpan jadwal
          </Button>
          <Button size="sm" variant="ghost" onClick={onCloseScheduleForm}>
            <X className="h-3.5 w-3.5" />
          </Button>
          {scheduleError && (
            <p className="w-full text-xs text-destructive">{scheduleError}</p>
          )}
        </div>
      )}
    </div>
  );
}
