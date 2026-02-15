/**
 * Repository Interface: IKIAnggota
 *
 * Defines the contract for IKI Anggota data access.
 * Implementation will be in the infrastructure layer.
 */

import { IKIAnggota } from '../entities/IKIAnggota';

export interface CreateIKIAnggotaDTO {
  rkAnggotaId: string;
  code: string;
  name: string;
  description?: string;
  bobot: number;
  sortOrder?: number;
}

export interface UpdateIKIAnggotaDTO {
  name?: string;
  description?: string;
  bobot?: number;
  sortOrder?: number;
}

export interface IKIAnggotaFilters {
  rkAnggotaId?: string;
  includeDeleted?: boolean;
}

export interface IIKIAnggotaRepository {
  /**
   * Create a new IKI Anggota
   */
  create(data: CreateIKIAnggotaDTO): Promise<IKIAnggota>;

  /**
   * Find IKI Anggota by ID
   */
  findById(id: string): Promise<IKIAnggota | null>;

  /**
   * Find all IKI Anggotas with optional filters
   */
  findAll(filters?: IKIAnggotaFilters): Promise<IKIAnggota[]>;

  /**
   * Update IKI Anggota
   */
  update(id: string, data: UpdateIKIAnggotaDTO): Promise<IKIAnggota>;

  /**
   * Soft delete IKI Anggota
   */
  softDelete(id: string): Promise<void>;

  /**
   * Restore soft-deleted IKI Anggota
   */
  restore(id: string): Promise<IKIAnggota>;

  /**
   * Count total IKI Anggotas
   */
  count(filters?: IKIAnggotaFilters): Promise<number>;
}
