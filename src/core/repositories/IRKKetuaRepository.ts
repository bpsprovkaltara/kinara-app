/**
 * Repository Interface: RKKetua (Rencana Kinerja Ketua Tim)
 *
 * Defines the contract for RKKetua data access.
 * Implementation will be in the infrastructure layer.
 */

import { RKKetua } from "../entities/RKKetua";

export interface CreateRKKetuaDTO {
  ikuId: string;
  timId: string;
  code?: string;
  name: string;
  description?: string;
  status?: string;
  sortOrder?: number;
}

export interface UpdateRKKetuaDTO {
  code?: string;
  name?: string;
  description?: string;
  status?: string;
  sortOrder?: number;
}

export interface RKKetuaFilters {
  ikuId?: string;
  timId?: string;
  search?: string;
  includeDeleted?: boolean;
  page?: number;
  limit?: number;
}

export interface IRKKetuaRepository {
  create(data: CreateRKKetuaDTO): Promise<RKKetua>;
  findById(id: string): Promise<RKKetua | null>;
  findAll(filters?: RKKetuaFilters): Promise<RKKetua[]>;
  update(id: string, data: UpdateRKKetuaDTO): Promise<RKKetua>;
  softDelete(id: string): Promise<void>;
  restore(id: string): Promise<RKKetua>;
  codeExists(ikuId: string, code: string, excludeId?: string): Promise<boolean>;
  generateNextCode(ikuId: string): Promise<string>;
  count(filters?: RKKetuaFilters): Promise<number>;
}
