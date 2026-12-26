"use client";

/**
 * Modul: Komponen: periode-tugas-picker.tsx
 * Tanggung jawab: Satu pertanyaan "Untuk kapan?" di form delegasi, menggantikan
 *   tombol Mode Penugasan + Jenis Periode + daftar siklus. Ketua tim cukup memilih
 *   Minggu ini / Minggu depan / Bulan ini / Tanpa siklus.
 *
 * Siklus mingguan disiapkan di server saat tugas disimpan (`ensure-weekly`):
 * dibuat bila belum ada dan langsung dirilis. Pilihan terakhir diingat per
 * peramban, kecuali "Minggu depan" yang selalu kembali ke "Minggu ini".
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle } from "lucide-react";
import {
  useEnsureWeeklySiklus,
  useSiklusPenugasan,
  type SiklusPenugasanDTO,
} from "@/presentation/hooks/use-siklus-penugasan";
import { formatRentangMinggu, getWitaWeekBounds } from "@/shared/utils/siklus-dates";

export type PeriodeTugas = "MINGGU_INI" | "MINGGU_DEPAN" | "BULAN_INI" | "LANGSUNG";

const STORAGE_KEY = "kinara.delegasi.periode";
const REMEMBERED: PeriodeTugas[] = ["MINGGU_INI", "BULAN_INI", "LANGSUNG"];

function readStoredPeriode(): PeriodeTugas {
  if (typeof window === "undefined") return "MINGGU_INI";
  try {
    const value = window.localStorage.getItem(STORAGE_KEY) as PeriodeTugas | null;
    return value && REMEMBERED.includes(value) ? value : "MINGGU_INI";
  } catch {
    return "MINGGU_INI";
  }
}

function storePeriode(value: PeriodeTugas) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, value === "MINGGU_DEPAN" ? "MINGGU_INI" : value);
  } catch {
    // Penyimpanan peramban bisa diblokir; pilihan cukup berlaku untuk form ini.
  }
}

/** State dan aksi pilihan periode tugas untuk satu tim. */
export interface PeriodeTugasState {
  periode: PeriodeTugas;
  setPeriode: (value: PeriodeTugas) => void;
  /** Siklus bulanan aktif (hanya dimuat saat "Bulan ini" dipilih). */
  activeMonthly: SiklusPenugasanDTO | undefined;
  monthlyLoading: boolean;
  /** false bila "Bulan ini" dipilih tetapi belum ada siklus bulanan aktif. */
  isReady: boolean;
  isResolving: boolean;
  /**
   * Kembalikan siklusId untuk tugas yang akan disimpan; siklus mingguan
   * disiapkan di server bila perlu. `undefined` untuk "Tanpa siklus".
   */
  resolveSiklusId: () => Promise<string | undefined>;
  /** Kembalikan pilihan ke nilai yang diingat. */
  reset: () => void;
}

/** Hook: usePeriodeTugas. */
export function usePeriodeTugas(timId: string): PeriodeTugasState {
  const [periode, setPeriodeState] = useState<PeriodeTugas>("MINGGU_INI");

  // Baca setelah mount agar render server dan klien sama.
  useEffect(() => {
    setPeriodeState(readStoredPeriode());
  }, []);

  const setPeriode = useCallback((value: PeriodeTugas) => {
    setPeriodeState(value);
    storePeriode(value);
  }, []);

  const { data: monthlyRes, isLoading: monthlyLoading } = useSiklusPenugasan(timId, "BULANAN", {
    enabled: !!timId && periode === "BULAN_INI",
  });
  const activeMonthly = useMemo(() => {
    const list = monthlyRes?.data ?? [];
    return (
      list.find((s) => s.status === "DIRILIS" || s.status === "BERJALAN") ??
      list.find((s) => s.status === "DRAFT")
    );
  }, [monthlyRes?.data]);

  const ensure = useEnsureWeeklySiklus();

  const resolveSiklusId = useCallback(async () => {
    if (periode === "LANGSUNG") return undefined;
    if (periode === "BULAN_INI") {
      if (!activeMonthly) throw new Error("Belum ada siklus bulanan aktif untuk tim ini.");
      return activeMonthly.id;
    }
    const res = await ensure.mutateAsync({
      timId,
      minggu: periode === "MINGGU_DEPAN" ? "DEPAN" : "INI",
    });
    if (!res.data?.id) throw new Error("Siklus mingguan gagal disiapkan. Silakan coba lagi.");
    return res.data.id;
  }, [periode, activeMonthly, ensure, timId]);

  const reset = useCallback(() => setPeriodeState(readStoredPeriode()), []);

  return {
    periode,
    setPeriode,
    activeMonthly,
    monthlyLoading: periode === "BULAN_INI" && monthlyLoading,
    isReady: periode !== "BULAN_INI" || !!activeMonthly,
    isResolving: ensure.isPending,
    resolveSiklusId,
    reset,
  };
}

interface PeriodeTugasPickerProps {
  state: PeriodeTugasState;
  /** Instant acuan untuk label tanggal; default sekarang. */
  now?: Date;
}

/**
 * Komponen: PeriodeTugasPicker.
 * Empat pilihan besar dalam grid 2×2 dengan rentang tanggal di bawah judulnya.
 */
export function PeriodeTugasPicker({ state, now }: PeriodeTugasPickerProps) {
  const reference = useMemo(() => now ?? new Date(), [now]);
  const options = useMemo(() => {
    const ini = getWitaWeekBounds(reference, 0);
    const depan = getWitaWeekBounds(reference, 1);
    const bulan = reference.toLocaleDateString("id-ID", {
      month: "long",
      year: "numeric",
      timeZone: "Asia/Makassar",
    });
    return [
      { value: "MINGGU_INI" as const, title: "Minggu ini", detail: formatRentangMinggu(ini.start, ini.end) },
      { value: "MINGGU_DEPAN" as const, title: "Minggu depan", detail: formatRentangMinggu(depan.start, depan.end) },
      { value: "BULAN_INI" as const, title: "Bulan ini", detail: bulan },
      { value: "LANGSUNG" as const, title: "Tanpa siklus", detail: "Langsung aktif" },
    ];
  }, [reference]);

  return (
    <div className="space-y-2">
      <p id="periode-tugas-label" className="text-sm font-medium text-foreground">
        Untuk kapan?
      </p>
      <div role="radiogroup" aria-labelledby="periode-tugas-label" className="grid grid-cols-2 gap-2">
        {options.map((option) => {
          const selected = state.periode === option.value;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => state.setPeriode(option.value)}
              className={`rounded-lg border px-3 py-2.5 text-left transition-colors duration-fast ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                selected
                  ? "border-primary bg-primary/10 ring-1 ring-primary"
                  : "border-border bg-card hover:bg-muted/40"
              }`}
            >
              <span className="block text-sm font-medium text-foreground">{option.title}</span>
              <span className="block text-xs text-muted-foreground">{option.detail}</span>
            </button>
          );
        })}
      </div>

      {(state.periode === "MINGGU_INI" || state.periode === "MINGGU_DEPAN") && (
        <p className="text-xs text-muted-foreground">
          Siklus mingguan disiapkan otomatis saat tugas disimpan.
        </p>
      )}
      {state.periode === "LANGSUNG" && (
        <p className="text-xs text-muted-foreground">Tugas dibuat tanpa siklus dan langsung aktif.</p>
      )}
      {state.periode === "BULAN_INI" && !state.monthlyLoading && !state.activeMonthly && (
        <div className="flex items-start gap-2 text-sm text-content-accent bg-warning-bg border border-warning/30 px-3 py-2.5 rounded-lg">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>Belum ada siklus bulanan aktif untuk tim ini. Pilih minggu ini, atau tanpa siklus.</span>
        </div>
      )}
    </div>
  );
}
