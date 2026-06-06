/**
 * Modul: Helper: delegasi-aktivitas-payload.ts
 * Tanggung jawab: Menyusun payload bulk delegasi tugas dari state form sheet.
 */

import type { BulkDelegasiTask } from "@/presentation/hooks/use-aktivitas";

export type DelegasiTargetMode = "rk" | "kegiatan";

export interface DelegasiTugasRowInput {
  name: string;
  output: string;
  dueDate: Date | undefined;
  kategoriPekerjaanId: string;
  jumlahTarget: string;
  satuanTarget: string;
}

interface BuildDelegasiAktivitasTasksParams {
  targetMode: DelegasiTargetMode;
  rows: DelegasiTugasRowInput[];
  rkAnggotaId?: string;
  pegawaiId: string;
  kegiatanId?: string;
  siklusId?: string;
}

/** Susun payload sesuai mode target delegasi yang dipilih ketua tim. */
export function buildDelegasiAktivitasTasks({
  targetMode,
  rows,
  rkAnggotaId,
  pegawaiId,
  kegiatanId,
  siklusId,
}: BuildDelegasiAktivitasTasksParams): BulkDelegasiTask[] {
  return rows
    .filter((row) => row.name.trim().length > 0)
    .map((row) => ({
      ...(targetMode === "rk" ? { rkAnggotaId } : { pegawaiId }),
      kegiatanId: kegiatanId || undefined,
      siklusId,
      kategoriPekerjaanId: row.kategoriPekerjaanId || undefined,
      name: row.name.trim(),
      output: row.output || undefined,
      dueDate: row.dueDate ? row.dueDate.toISOString().slice(0, 10) : undefined,
      jumlahTarget: row.jumlahTarget ? Number(row.jumlahTarget) : undefined,
      satuanTarget: row.satuanTarget || undefined,
    }));
}
