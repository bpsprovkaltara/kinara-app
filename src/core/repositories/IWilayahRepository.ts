/**
 * Modul: Repository: IWilayahRepository.ts
 * Tanggung jawab: Kontrak akses data Wilayah Repository (implementasi di infrastructure).
 */

import { Wilayah } from '../entities/Wilayah';

export interface CreateWilayahDTO {
  kipappWilayahId?: string;
  kodeBps?: string;
  nama: string;
  jenis: string;
  parentId?: string | null;
}

export interface UpdateWilayahDTO {
  kipappWilayahId?: string | null;
  kodeBps?: string | null;
  nama?: string;
  jenis?: string;
  parentId?: string | null;
}

export interface WilayahFilters {
  jenis?: string;
  parentId?: string;
  search?: string;
  includeDeleted?: boolean;
  page?: number;
  limit?: number;
}

export interface IWilayahRepository {
  create(data: CreateWilayahDTO): Promise<Wilayah>;
  findById(id: string): Promise<Wilayah | null>;
  findAll(filters?: WilayahFilters): Promise<Wilayah[]>;
  update(id: string, data: UpdateWilayahDTO): Promise<Wilayah>;
  softDelete(id: string): Promise<void>;
  count(filters?: WilayahFilters): Promise<number>;
}
