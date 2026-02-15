/**
 * Repository Interface: IKU (Indikator Kinerja Utama)
 *
 * Defines the contract for IKU data access.
 * Implementation will be in the infrastructure layer.
 */

import { IKU } from '../entities/IKU';

export interface CreateIKUDTO {
  organizationId: string;
  periodeId: string;
  timId?: string;
  code: string;
  name: string;
  description?: string;
  target: number;
  sortOrder?: number;
}

export interface UpdateIKUDTO {
  timId?: string | null;
  code?: string;
  name?: string;
  description?: string | null;
  target?: number;
  sortOrder?: number;
}

export interface IKUFilters {
  organizationId?: string;
  periodeId?: string;
  timId?: string;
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
    organizationId: string,
    periodeId: string,
    code: string,
    excludeId?: string
  ): Promise<boolean>;
  count(filters?: IKUFilters): Promise<number>;
}
