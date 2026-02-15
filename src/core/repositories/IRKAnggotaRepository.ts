/**
 * Repository Interface: RKAnggota
 *
 * Defines the contract for RK Anggota data access.
 * Implementation will be in the infrastructure layer.
 */

import { RKAnggota } from '../entities/RKAnggota';

export interface CreateRKAnggotaDTO {
  proyekId: string;
  pegawaiId: string;
  code: string;
  name: string;
  description?: string;
  status?: string;
  sortOrder?: number;
}

export interface UpdateRKAnggotaDTO {
  name?: string;
  description?: string;
  status?: string;
  sortOrder?: number;
}

export interface RKAnggotaFilters {
  proyekId?: string;
  pegawaiId?: string;
  includeDeleted?: boolean;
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
   * Count total RK Anggotas
   */
  count(filters?: RKAnggotaFilters): Promise<number>;
}
