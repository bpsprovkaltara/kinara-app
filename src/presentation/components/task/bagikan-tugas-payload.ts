/**
 * Modul: Payload: bagikan-tugas-payload.ts
 * Tanggung jawab: Susun payload POST /api/v1/aktivitas/bulk dari form "Bagikan tugas"
 *   (satu kegiatan, satu atau beberapa anggota, satu atau beberapa tugas).
 *
 * Target selalu `pegawaiId` + `kegiatanId`: server memakai RK Anggota pegawai pada
 * proyek kegiatan itu, atau membuatnya bila belum ada, sehingga ketua tim tidak
 * perlu memilih RK Anggota.
 */

import type { BulkDelegasiTask } from "@/presentation/hooks/use-aktivitas";

/** Satu baris tugas di form. */
export interface BagikanTugasRow {
  name: string;
  /**
   * Tenggat `YYYY-MM-DD`. `undefined` = pakai tenggat bawaan periode,
   * `null` = tanpa tenggat.
   */
  dueDate?: string | null;
  output: string;
  kategoriPekerjaanId: string;
  jumlahTarget: string;
  satuanTarget: string;
}

/** Baris tugas kosong. */
export function emptyBagikanTugasRow(): BagikanTugasRow {
  return { name: "", dueDate: undefined, output: "", kategoriPekerjaanId: "", jumlahTarget: "", satuanTarget: "" };
}

/** Baris punya isian di "Detail lain". */
export function rowHasDetail(row: BagikanTugasRow): boolean {
  return !!(row.output || row.kategoriPekerjaanId || row.jumlahTarget || row.satuanTarget);
}

interface BuildParams {
  pegawaiIds: string[];
  /**
   * RK Anggota yang dipilih ketua untuk anggota yang punya lebih dari satu RK di
   * proyek kegiatan. Anggota lain dikirim tanpa RK dan server yang menentukan.
   */
  rkByPegawai?: Record<string, string>;
  kegiatanId: string;
  siklusId?: string;
  rows: BagikanTugasRow[];
  /** Tenggat bawaan untuk baris yang `dueDate`-nya `undefined`. */
  defaultDueDate?: string | null;
}

/** Fan-out: setiap anggota terpilih mendapat setiap tugas yang bernama. */
export function buildBagikanTugasTasks({
  pegawaiIds,
  rkByPegawai = {},
  kegiatanId,
  siklusId,
  rows,
  defaultDueDate,
}: BuildParams): BulkDelegasiTask[] {
  const validRows = rows.filter((row) => row.name.trim().length > 0);
  const tasks: BulkDelegasiTask[] = [];
  for (const pegawaiId of pegawaiIds) {
    for (const row of validRows) {
      const dueDate = row.dueDate === undefined ? defaultDueDate : row.dueDate;
      const rkAnggotaId = rkByPegawai[pegawaiId];
      tasks.push({
        ...(rkAnggotaId ? { rkAnggotaId } : {}),
        pegawaiId,
        kegiatanId,
        siklusId,
        name: row.name.trim(),
        dueDate: dueDate ?? undefined,
        output: row.output || undefined,
        kategoriPekerjaanId: row.kategoriPekerjaanId || undefined,
        jumlahTarget: row.jumlahTarget ? Number(row.jumlahTarget) : undefined,
        satuanTarget: row.satuanTarget || undefined,
      });
    }
  }
  return tasks;
}

/** Hari dalam satu minggu siklus untuk pilihan tenggat. */
export interface HariTenggat {
  /** `YYYY-MM-DD` */
  iso: string;
  /** Mis. "Jum 25" */
  label: string;
  /** Hari sudah lewat menurut kalender WITA. */
  past: boolean;
}

/**
 * Senin–Sabtu dari minggu yang dimulai `weekStart` (Minggu, 00.00 UTC), dengan
 * tanda hari yang sudah lewat dibanding `today` (00.00 UTC, kalender WITA).
 */
export function hariTenggatMinggu(weekStart: Date, today: Date): HariTenggat[] {
  const days: HariTenggat[] = [];
  for (let i = 1; i <= 6; i++) {
    const d = new Date(weekStart.getTime() + i * 24 * 60 * 60 * 1000);
    days.push({
      iso: d.toISOString().slice(0, 10),
      label: `${d.toLocaleDateString("id-ID", { weekday: "short", timeZone: "UTC" })} ${d.getUTCDate()}`,
      past: d.getTime() < today.getTime(),
    });
  }
  return days;
}

/**
 * Tenggat bawaan: Jumat minggu itu; bila Jumat sudah lewat, hari terakhir yang
 * belum lewat; bila semuanya lewat, tanpa tenggat.
 */
export function defaultTenggat(days: HariTenggat[]): string | null {
  const jumat = days[4];
  if (jumat && !jumat.past) return jumat.iso;
  const open = days.filter((d) => !d.past);
  return open.length > 0 ? open[open.length - 1].iso : null;
}

/** RK Anggota ringkas untuk memilih RK anggota yang punya lebih dari satu. */
export interface RkPilihan {
  id: string;
  name: string;
  anggota: { pegawaiId: string; namaLengkap?: string }[];
}

/**
 * RK Anggota milik `pegawaiId` di antara `rkList`, yang berisi pegawai itu
 * sendiri didahulukan, lalu urutan semula.
 */
export function rkMilik(pegawaiId: string, rkList: RkPilihan[]): RkPilihan[] {
  const milik = rkList.filter((rk) => rk.anggota.some((a) => a.pegawaiId === pegawaiId));
  return [...milik].sort((a, b) => Number(a.anggota.length !== 1) - Number(b.anggota.length !== 1));
}

/** Nama anggota lain pada RK, untuk penjelasan "RK bersama ...". */
export function rekanRk(pegawaiId: string, rk: RkPilihan): string[] {
  return rk.anggota
    .filter((a) => a.pegawaiId !== pegawaiId)
    .map((a) => a.namaLengkap ?? "anggota lain");
}
