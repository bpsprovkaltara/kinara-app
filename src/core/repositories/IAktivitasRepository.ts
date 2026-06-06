/**
 * Modul: Repository: IAktivitasRepository.ts
 * Tanggung jawab: Kontrak akses data Aktivitas Repository (implementasi di infrastructure).
 */

import { Aktivitas } from '../entities/Aktivitas';

export interface CreateAktivitasDTO {
  rkAnggotaId: string;
  kegiatanId?: string | null;
  siklusId?: string | null;
  kategoriPekerjaanId?: string | null;
  code?: string;
  name: string;
  description?: string;
  status?: string;
  origin?: string;
  approvalStatus?: string | null;
  tipePeriode?: string;
  output?: string;
  jumlahTarget?: number;
  satuanTarget?: string;
  buktiUrl?: string;
  buktiFilePath?: string;
  startDate?: Date;
  dueDate?: Date;
  sortOrder?: number;
}

export interface UpdateAktivitasDTO {
  code?: string;
  name?: string;
  description?: string;
  status?: string;
  siklusId?: string | null;
  kategoriPekerjaanId?: string | null;
  approvalStatus?: string | null;
  approvedById?: string | null;
  approvedAt?: Date | null;
  rejectionReason?: string | null;
  carryOverFromId?: string | null;
  carryOverCount?: number;
  originalDueDate?: Date | null;
  output?: string | null;
  jumlahTarget?: number | null;
  satuanTarget?: string | null;
  buktiUrl?: string;
  buktiFilePath?: string;
  startDate?: Date | null;
  dueDate?: Date | null;
  completedAt?: Date | null;
  rentangNilai?: string | null;
  dinilaiById?: string | null;
  dinilaiAt?: Date | null;
  submittedForReviewAt?: Date | null;
  reviewedByKetuaAt?: Date | null;
  autoAssessedAt?: Date | null;
  sortOrder?: number;
  kegiatanId?: string | null;
}

export interface AktivitasFilters {
  rkAnggotaId?: string;
  kegiatanId?: string;
  siklusId?: string;
  status?: string;
  approvalStatus?: string;
  origin?: string;
  includeDeleted?: boolean;
  page?: number;
  limit?: number;
}

export interface IAktivitasRepository {
  create(data: CreateAktivitasDTO): Promise<Aktivitas>;
  findById(id: string): Promise<Aktivitas | null>;
  findAll(filters?: AktivitasFilters): Promise<Aktivitas[]>;
  update(id: string, data: UpdateAktivitasDTO): Promise<Aktivitas>;
  softDelete(id: string): Promise<void>;
  restore(id: string): Promise<Aktivitas>;
  codeExists(
    rkAnggotaId: string,
    kegiatanId: string | null | undefined,
    code: string,
    excludeId?: string,
  ): Promise<boolean>;
  generateNextCode(rkAnggotaId: string, kegiatanId?: string | null): Promise<string>;
  assertKegiatanProyekMatch(rkAnggotaId: string, kegiatanId: string): Promise<boolean>;
  createMany(data: CreateAktivitasDTO[]): Promise<Aktivitas[]>;
  count(filters?: AktivitasFilters): Promise<number>;
  findIncompleteBySiklus(siklusId: string): Promise<Aktivitas[]>;
  findNonDoneInSiklus(siklusId: string): Promise<Aktivitas[]>;
  carryOverToSiklus(aktivitasIds: string[], targetSiklusId: string): Promise<number>;
}
