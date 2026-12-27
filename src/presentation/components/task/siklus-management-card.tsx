"use client";

/**
 * Modul: Komponen: siklus-management-card.tsx
 * Tanggung jawab: Ringkasan siklus mingguan sebuah tim di halaman Delegasi Tugas.
 *
 * Siklus mingguan dibuka, dirilis, dan ditutup otomatis (cron open-cycles /
 * close-cycles, dengan cadangan `ensure-weekly` saat ketua mendelegasikan), jadi
 * ketua tim cukup melihat satu baris status. Kontrol manual (buka minggu ini /
 * minggu depan, rilis, jadwalkan rilis, tutup) tetap ada di bagian "Atur siklus"
 * yang tertutup secara bawaan.
 */

import { useMemo, useState } from "react";
import { AlertTriangle, Calendar, ChevronDown, Clock, Loader2, Play, Plus, X } from "lucide-react";
import { Button } from "@/presentation/components/registry-ui/button";
import { Label } from "@/presentation/components/registry-ui/label";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/presentation/components/ui/collapsible";
import { DateTimePicker } from "@/presentation/components/shared/date-time-picker";
import {
  useCloseSiklus,
  useEnsureWeeklySiklus,
  useReleaseSiklus,
  useScheduleReleaseSiklus,
  useSiklusPenugasan,
  type SiklusPenugasanDTO,
} from "@/presentation/hooks/use-siklus-penugasan";
import {
  formatRentangMinggu,
  getWitaWeekBounds,
  isCrossMonth,
  toIsoDate,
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

/** Jumlah siklus terbaru yang ditampilkan di bagian "Atur siklus". */
const MAX_ROWS = 6;

export interface SiklusManagementCardProps {
  timId: string;
  /** Tidak lagi dipakai: periode diambil dari tim di server. Dipertahankan untuk kompatibilitas. */
  periodeId?: string;
  /** Data siklus hasil batch query halaman induk; mencegah request per-card. */
  siklusItems?: SiklusPenugasanDTO[];
  /** Status loading batch dari halaman induk. */
  isBatchLoading?: boolean;
}

/**
 * Komponen: SiklusManagementCard.
 * Satu baris status minggu ini + bagian "Atur siklus" yang bisa dibuka.
 */
export function SiklusManagementCard({
  timId,
  siklusItems,
  isBatchLoading,
}: SiklusManagementCardProps) {
  const usesBatchData = siklusItems !== undefined;
  const { data: siklusRes, isLoading } = useSiklusPenugasan(timId, "MINGGUAN", {
    enabled: !usesBatchData,
  });

  const minggu = useMemo(() => {
    const now = new Date();
    return { ini: getWitaWeekBounds(now, 0), depan: getWitaWeekBounds(now, 1) };
  }, []);

  // API mengembalikan urutan desc (terbaru dulu)
  const siklusDesc = useMemo(
    () => siklusItems ?? siklusRes?.data ?? [],
    [siklusItems, siklusRes?.data],
  );
  const siklusIni = siklusDesc.find(
    (s) => s.startDate.slice(0, 10) === toIsoDate(minggu.ini.start) && s.status !== "DITUTUP",
  );
  const siklusDepan = siklusDesc.find(
    (s) => s.startDate.slice(0, 10) === toIsoDate(minggu.depan.start) && s.status !== "DITUTUP",
  );
  // Tampilkan kronologis (lama → baru) untuk beberapa siklus terakhir
  const rows = useMemo(() => siklusDesc.slice(0, MAX_ROWS).reverse(), [siklusDesc]);

  const ensureSiklus = useEnsureWeeklySiklus();
  const releaseSiklus = useReleaseSiklus();
  const closeSiklus = useCloseSiklus();
  const scheduleRelease = useScheduleReleaseSiklus();

  const [manageOpen, setManageOpen] = useState(false);
  // Melacak siklus mana yang form-jadwalkan-rilis-nya sedang terbuka
  const [scheduleFormSiklusId, setScheduleFormSiklusId] = useState<string | null>(null);
  const [scheduleDateTimeInput, setScheduleDateTimeInput] = useState("");
  const [scheduleError, setScheduleError] = useState("");
  const [ensureError, setEnsureError] = useState("");

  /** Buka (buat + rilis) siklus minggu ini atau minggu depan lewat server. */
  async function handleBuka(mingguPilihan: "INI" | "DEPAN") {
    setEnsureError("");
    try {
      await ensureSiklus.mutateAsync({ timId, minggu: mingguPilihan });
    } catch (e) {
      setEnsureError(e instanceof Error ? e.message : "Gagal membuka siklus");
    }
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
    new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short", timeZone: "UTC" });

  if (isLoading || (usesBatchData && isBatchLoading)) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground py-1">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        <span>Memuat siklus...</span>
      </div>
    );
  }

  const statusIni = !siklusIni
    ? { label: "Dibuka otomatis", className: "bg-muted text-content-secondary" }
    : siklusIni.status === "DRAFT"
      ? { label: "Belum dirilis", className: SIKLUS_STATUS_CLASS.DRAFT }
      : { label: "Berjalan", className: SIKLUS_STATUS_CLASS.BERJALAN };

  return (
    <Collapsible open={manageOpen} onOpenChange={setManageOpen} className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="font-medium text-foreground">
              Minggu ini, {formatRentangMinggu(minggu.ini.start, minggu.ini.end)}
            </span>
            <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${statusIni.className}`}>
              {statusIni.label}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            Siklus mingguan dibuka dan ditutup otomatis. Anda cukup membagi tugas.
          </p>
        </div>
        <CollapsibleTrigger asChild>
          <Button size="sm" variant="ghost" className="gap-1 text-muted-foreground">
            Atur siklus
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform duration-200 ${manageOpen ? "rotate-180" : ""}`}
            />
          </Button>
        </CollapsibleTrigger>
      </div>

      <CollapsibleContent className="space-y-2 border-t border-border pt-3">
        {rows.length > 0 ? (
          <div className="space-y-1.5">
            {rows.map((siklus) => (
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
          <p className="text-sm text-muted-foreground">Belum ada siklus untuk tim ini.</p>
        )}

        <div className="flex flex-wrap gap-2">
          {!siklusIni && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => handleBuka("INI")}
              disabled={ensureSiklus.isPending}
            >
              {ensureSiklus.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />
              ) : (
                <Plus className="h-3.5 w-3.5 mr-1" />
              )}
              Buka minggu ini
            </Button>
          )}
          {!siklusDepan && (
            <Button
              size="sm"
              variant="outline"
              className="border-dashed"
              onClick={() => handleBuka("DEPAN")}
              disabled={ensureSiklus.isPending}
            >
              {ensureSiklus.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />
              ) : (
                <Plus className="h-3.5 w-3.5 mr-1" />
              )}
              Buka minggu depan
            </Button>
          )}
        </div>
        {ensureError && <p className="text-xs text-destructive">{ensureError}</p>}
      </CollapsibleContent>
    </Collapsible>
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
  const scheduleId = `jadwal-rilis-${siklus.id}`;
  const scheduleLabelId = `${scheduleId}-label`;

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
            <Label id={scheduleLabelId} htmlFor={scheduleId} className="text-xs">
              Waktu rilis terjadwal
            </Label>
            <DateTimePicker
              id={scheduleId}
              aria-labelledby={`${scheduleLabelId} ${scheduleId}`}
              className="h-8 min-w-56"
              value={scheduleDateTimeInput}
              onChange={onScheduleDateTimeChange}
              min={new Date()}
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
