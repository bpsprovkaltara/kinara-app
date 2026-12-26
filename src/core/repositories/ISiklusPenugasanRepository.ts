/**
 * Modul: Repository: ISiklusPenugasanRepository.ts
 * Tanggung jawab: Kontrak akses data Siklus Penugasan Repository (implementasi di infrastructure).
 */

import { SiklusPenugasan } from '../entities/SiklusPenugasan';

export interface CreateSiklusDTO {
  timId: string;
  periodeKinerjaId?: string | null;
  jenis: string;
  startDate: Date;
  endDate: Date;
  releaseDeadline?: Date | null;
}

export interface SiklusFilters {
  timId?: string;
  timIds?: string[];
  jenis?: string;
  status?: string;
  periodeKinerjaId?: string;
  includeDeleted?: boolean;
}

export interface CloseSiklusWithCarryOverResult {
  siklus: SiklusPenugasan;
  carryOverCount: number;
  incompleteCount: number;
}

export interface ReleaseDraftResult {
  siklus: SiklusPenugasan | null;
  transitioned: boolean;
}

export interface ISiklusPenugasanRepository {
  create(data: CreateSiklusDTO): Promise<SiklusPenugasan>;
  findById(id: string): Promise<SiklusPenugasan | null>;
  findAll(filters?: SiklusFilters): Promise<SiklusPenugasan[]>;
  findOpenByTim(timId: string, jenis: string, startDate: Date): Promise<SiklusPenugasan | null>;
  save(entity: SiklusPenugasan): Promise<SiklusPenugasan>;
  /** Atomic compare-and-set DRAFT -> DIRILIS. */
  releaseDraft?(id: string, releasedById: string | null): Promise<ReleaseDraftResult>;
  count(filters?: SiklusFilters): Promise<number>;
  findNextSiklus(timId: string, jenis: string, afterEndDate: Date): Promise<SiklusPenugasan | null>;
  /** Cari siklus DRAFT yang jadwal rilisnya sudah lewat (scheduledReleaseAt <= now). */
  findDueScheduled(now: Date): Promise<SiklusPenugasan[]>;
  /**
   * Cari siklus yang belum ditutup (DRAFT/DIRILIS/BERJALAN) dan endDate-nya sudah
   * lewat (endDate < today). DRAFT ikut agar siklus yang tak pernah dirilis tidak
   * tertinggal terbuka. `timId` opsional membatasi ke satu tim.
   */
  findEndedOpenCycles(today: Date, timId?: string): Promise<SiklusPenugasan[]>;
  /** Tutup siklus dan carry-over aktivitas incomplete dalam satu transaksi database. */
  closeWithCarryOver?(
    siklusId: string,
    catatanPenutupan?: string,
  ): Promise<CloseSiklusWithCarryOverResult>;
}
