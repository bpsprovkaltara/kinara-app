/**
 * Repository Interface: RKAnggota
 *
 * Defines the contract for RK Anggota data access.
 * Implementation will be in the infrastructure layer.
 */

import { RKAnggota } from '../entities/RKAnggota';

export interface CreateRKAnggotaDTO {
  proyekId: string;
  pegawaiIds: string[];
  code?: string;
  name: string;
  description?: string;
  status?: string;
  sortOrder?: number;
}

export interface UpdateRKAnggotaDTO {
  code?: string;
  name?: string;
  description?: string;
  status?: string;
  sortOrder?: number;
}

/**
 * Scope domain (bebas tipe Prisma) untuk pembatasan akses daftar RK Anggota.
 * Dikirim dari route ke repository agar core bebas dari tipe Prisma.
 */
export interface RKAnggotaScope {
  pegawaiId: string;
  role: string;
  unitKerjaId: string | null;
}

export interface RKAnggotaFilters {
  proyekId?: string;
  anggotaPegawaiId?: string;
  /** Filter berdasarkan tim melalui proyek.rkKetua.timId */
  timId?: string;
  /** Filter berdasarkan status RKAnggota */
  status?: string;
  /** Pencarian teks bebas (code, name, description, proyek, anggota) */
  search?: string;
  includeDeleted?: boolean;
  page?: number;
  limit?: number;
  /** Scope domain untuk pembatasan akses; jika tidak ada → tidak ada pembatasan scope */
  scope?: RKAnggotaScope;
}

export interface IRKAnggotaRepository {
  /**
   * Create a new RK Anggota
   */
  create(data: CreateRKAnggotaDTO): Promise<RKAnggota>;

  /**
   * Find RK Anggota by ID
   */
  findById(id: string): Promise<RKAnggota | null>;

  /**
   * Sama seperti findById, tetapi tetap mengembalikan RK yang sudah diarsipkan.
   * Tempelan catatan perlu membedakan kartu hilang dan kartu diarsipkan.
   */
  findByIdIncludingArchived(id: string): Promise<RKAnggota | null>;

  /**
   * Find all RK Anggotas with optional filters
   */
  findAll(filters?: RKAnggotaFilters): Promise<RKAnggota[]>;

  /**
   * Update RK Anggota
   */
  update(id: string, data: UpdateRKAnggotaDTO): Promise<RKAnggota>;

  /**
   * Soft delete RK Anggota
   */
  softDelete(id: string): Promise<void>;

  /**
   * Restore soft-deleted RK Anggota
   */
  restore(id: string): Promise<RKAnggota>;

  /**
   * Check if code exists
   */
  codeExists(proyekId: string, code: string, excludeId?: string): Promise<boolean>;

  /**
   * Generate next sequential code
   */
  generateNextCode(proyekId: string): Promise<string>;

  /**
   * Count total RK Anggotas
   */
  count(filters?: RKAnggotaFilters): Promise<number>;

  /**
   * Find RK Anggota by ID dengan pembatasan scope aktor.
   * Mengembalikan null jika tidak ada atau di luar scope.
   */
  findByIdInScope(id: string, scope: RKAnggotaScope): Promise<RKAnggota | null>;
}
