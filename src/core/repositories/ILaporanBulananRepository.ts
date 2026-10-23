/**
 * Modul: Repository: ILaporanBulananRepository.ts
 * Tanggung jawab: Kontrak akses data Laporan Bulanan — implementasi ada di infrastructure.
 */

import { LaporanBulanan, LaporanScope, LaporanStatus } from '../entities/LaporanBulanan';

export interface CreateLaporanBulananDTO {
  periodeKinerjaId?: string | null;
  siklusPenugasanId?: string | null;
  scope: LaporanScope;
  timId?: string | null;
  pegawaiId?: string | null;
  tahun: number;
  bulan: number;
  judul: string;
  status?: LaporanStatus;
  totalAktivitas: number;
  aktivitasSelesai: number;
  persenPenyelesaian: number;
  totalProyek: number;
  snapshot: Record<string, unknown>;
  generatedById?: string | null;
}

export interface LaporanBulananFilters {
  scope?: LaporanScope;
  timId?: string;
  pegawaiId?: string;
  tahun?: number;
  bulan?: number;
  periodeKinerjaId?: string;
  page?: number;
  limit?: number;
  includeDeleted?: boolean;
  /**
   * Batas visibilitas untuk non-admin, digabung AND dengan filter lain:
   * laporan TIM dengan `timId` di `timIds` atau laporan PEGAWAI dengan
   * `pegawaiId` di `pegawaiIds`. Tidak diisi = tanpa batas (admin).
   */
  visibleTo?: { timIds: string[]; pegawaiIds: string[] };
}

export interface ILaporanBulananRepository {
  /** Buat laporan baru. */
  create(data: CreateLaporanBulananDTO): Promise<LaporanBulanan>;

  /** Cari laporan berdasarkan ID (tidak termasuk yang terhapus). */
  findById(id: string): Promise<LaporanBulanan | null>;

  /** Cari laporan yang sudah ada untuk kombinasi scope + target + tahun + bulan (idempotent check). */
  findExisting(
    scope: LaporanScope,
    timId: string | null,
    pegawaiId: string | null,
    tahun: number,
    bulan: number,
  ): Promise<LaporanBulanan | null>;

  /** Daftar laporan dengan filter dan paginasi. */
  findAll(filters?: LaporanBulananFilters): Promise<LaporanBulanan[]>;

  /** Simpan entity (update). */
  save(entity: LaporanBulanan): Promise<LaporanBulanan>;

  /** Soft delete laporan. */
  softDelete(id: string): Promise<void>;

  /** Hitung total laporan sesuai filter. */
  count(filters?: LaporanBulananFilters): Promise<number>;
}
