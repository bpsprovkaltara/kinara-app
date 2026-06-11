/**
 * Repository Interface: IKU (Indikator Kinerja Utama)
 *
 * Defines the contract for IKU data access.
 * Implementation will be in the infrastructure layer.
 *
 * Versi V2: tambah method untuk cascade IKU lintas satker.
 */

import { IKU, StatusPenurunan } from '../entities/IKU';

export interface CreateIKUDTO {
  periodeId: string;
  timId?: string;
  unitKerjaId?: string;
  code?: string;
  name: string;
  description?: string;
  target: number;
  sortOrder?: number;
  // Field cascade penurunan
  indukIkuId?: string;
  statusPenurunan?: StatusPenurunan;
  assignedById?: string;
  assignedAt?: Date;
}

export interface UpdateIKUDTO {
  timId?: string | null;
  code?: string;
  name?: string;
  description?: string | null;
  target?: number;
  sortOrder?: number;
  // Field cascade penurunan
  statusPenurunan?: StatusPenurunan;
  targetUsulan?: number | null;
  assignedById?: string | null;
  assignedAt?: Date | null;
  approvedById?: string | null;
  approvedAt?: Date | null;
}

export interface IKUFilters {
  periodeId?: string;
  timId?: string;
  unitKerjaId?: string;
  unitKerjaIds?: string[];
  indukIkuId?: string;
  statusPenurunan?: StatusPenurunan;
  search?: string;
  includeDeleted?: boolean;
  page?: number;
  limit?: number;
}

export interface IIKURepository {
  create(data: CreateIKUDTO): Promise<IKU>;
  findById(id: string): Promise<IKU | null>;
  findAll(filters?: IKUFilters): Promise<IKU[]>;
  update(id: string, data: UpdateIKUDTO): Promise<IKU>;
  softDelete(id: string): Promise<void>;
  restore(id: string): Promise<IKU>;
  codeExists(
    periodeId: string,
    code: string,
    excludeId?: string,
    unitKerjaId?: string
  ): Promise<boolean>;
  generateNextCode(periodeId: string): Promise<string>;
  count(filters?: IKUFilters): Promise<number>;
  /** Cari IKU anak berdasarkan IKU induk */
  findChildren(indukIkuId: string): Promise<IKU[]>;
  /** Cari IKU anak untuk unit kerja tertentu dari IKU induk tertentu */
  findChildByUnit(indukIkuId: string, unitKerjaId: string): Promise<IKU | null>;
}
