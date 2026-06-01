/**
 * Modul: Repository: IJabatanRepository.ts
 * Tanggung jawab: Kontrak akses data Jabatan Repository (implementasi di infrastructure).
 */

import { Jabatan } from '../entities/Jabatan';

export interface CreateJabatanDTO {
  kipappJabatanId?: string;
  nama: string;
  jenisJabatan: string;
  kategori?: string;
  rumpun?: string;
  jenjang?: string;
  kelasJabatan?: number;
  eselon?: string;
  isActive?: boolean;
}

export interface UpdateJabatanDTO {
  kipappJabatanId?: string | null;
  nama?: string;
  jenisJabatan?: string;
  kategori?: string | null;
  rumpun?: string | null;
  jenjang?: string | null;
  kelasJabatan?: number | null;
  eselon?: string | null;
  isActive?: boolean;
}

export interface JabatanFilters {
  search?: string;
  jenisJabatan?: string;
  isActive?: boolean;
  includeDeleted?: boolean;
  page?: number;
  limit?: number;
}

export interface IJabatanRepository {
  create(data: CreateJabatanDTO): Promise<Jabatan>;
  findById(id: string): Promise<Jabatan | null>;
  findAll(filters?: JabatanFilters): Promise<Jabatan[]>;
  update(id: string, data: UpdateJabatanDTO): Promise<Jabatan>;
  softDelete(id: string): Promise<void>;
  count(filters?: JabatanFilters): Promise<number>;
}
