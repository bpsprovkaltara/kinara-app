/**
 * Modul: Repository: IKegiatanRepository.ts
 * Tanggung jawab: Kontrak akses data Kegiatan Repository (implementasi di infrastructure).
 */

import { Kegiatan } from '../entities/Kegiatan';

export interface CreateKegiatanDTO {
  proyekId: string;
  code?: string;
  name: string;
  description?: string;
  lokasi?: string;
  output?: string;
  metode?: string;
  catatan?: string;
  startDate?: Date | null;
  endDate?: Date | null;
  sortOrder?: number;
}

export interface UpdateKegiatanDTO {
  code?: string;
  name?: string;
  description?: string | null;
  lokasi?: string | null;
  output?: string | null;
  metode?: string | null;
  catatan?: string | null;
  startDate?: Date | null;
  endDate?: Date | null;
  sortOrder?: number;
}

export interface KegiatanFilters {
  proyekId?: string;
  search?: string;
  includeDeleted?: boolean;
  page?: number;
  limit?: number;
}

export interface IKegiatanRepository {
  create(data: CreateKegiatanDTO): Promise<Kegiatan>;
  findById(id: string): Promise<Kegiatan | null>;
  findAll(filters?: KegiatanFilters): Promise<Kegiatan[]>;
  update(id: string, data: UpdateKegiatanDTO): Promise<Kegiatan>;
  softDelete(id: string): Promise<void>;
  restore(id: string): Promise<Kegiatan>;
  codeExists(proyekId: string, code: string, excludeId?: string): Promise<boolean>;
  generateNextCode(proyekId: string): Promise<string>;
  count(filters?: KegiatanFilters): Promise<number>;
}
