/**
 * Repository Interface: Tim
 *
 * Defines the contract for tim data access.
 * Implementation will be in the infrastructure layer.
 */

import { Tim } from '../entities/Tim';

export interface CreateTimDTO {
  name: string;
  description?: string;
  isActive?: boolean;
  ikuIds: string[];
  ketuaPegawaiId: string;
}

export interface UpdateTimDTO {
  name?: string;
  description?: string;
  isActive?: boolean;
  ikuIds?: string[];
}

export interface TimFilters {
  name?: string;
  unitKerjaId?: string;
  anggotaPegawaiId?: string;
  ketuaPegawaiId?: string;
  isActive?: boolean;
  includeDeleted?: boolean;
  page?: number;
  limit?: number;
}

export interface ITimRepository {
  create(data: CreateTimDTO): Promise<Tim>;
  findById(id: string): Promise<Tim | null>;
  findAll(filters: TimFilters): Promise<Tim[]>;
  update(id: string, data: UpdateTimDTO): Promise<Tim>;
  softDelete(id: string): Promise<void>;
  restore(id: string): Promise<Tim>;
  count(filters: TimFilters): Promise<number>;
}
