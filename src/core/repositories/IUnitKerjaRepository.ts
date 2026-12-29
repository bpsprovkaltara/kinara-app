/**
 * Repository Interface: UnitKerja
 *
 * Defines the contract for unit kerja data access.
 * Implementation will be in the infrastructure layer.
 *
 * Versi V2: tambah method untuk hierarki satker lintas unit.
 */

import { UnitKerja } from '../entities/UnitKerja';

export interface CreateUnitKerjaDTO {
  name: string;
  code: string;
  kepalaId?: string;
  sortOrder?: number;
  slug?: string;
  logo?: string;
  address?: string;
  phone?: string;
  email?: string;
  timezone?: string;
  createdById?: string;
  jenisSatker?: 'PROVINSI' | 'KABKOTA';
  indukId?: string;
}

export interface UpdateUnitKerjaDTO {
  name?: string;
  code?: string;
  kepalaId?: string | null;
  sortOrder?: number;
  slug?: string | null;
  logo?: string | null;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  timezone?: string | null;
  indukId?: string | null;
}

export interface UnitKerjaFilters {
  name?: string;
  code?: string;
  indukId?: string;
  includeDeleted?: boolean;
  page?: number;
  limit?: number;
}

export interface IUnitKerjaRepository {
  create(data: CreateUnitKerjaDTO): Promise<UnitKerja>;
  findById(id: string): Promise<UnitKerja | null>;
  findAll(filters: UnitKerjaFilters): Promise<UnitKerja[]>;
  update(id: string, data: UpdateUnitKerjaDTO): Promise<UnitKerja>;
  softDelete(id: string): Promise<void>;
  restore(id: string): Promise<UnitKerja>;
  codeExists(code: string, excludeId?: string): Promise<boolean>;
  count(filters: UnitKerjaFilters): Promise<number>;
  /** Cari semua satker turunan langsung dari indukId (Kab/Kota di bawah Prov) */
  findTurunan(indukId: string): Promise<UnitKerja[]>;
}
