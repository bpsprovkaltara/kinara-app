/**
 * Modul: Repository: IKategoriPekerjaanRepository.ts
 * Tanggung jawab: Kontrak akses data Kategori Pekerjaan Repository (implementasi di infrastructure).
 */

import { KategoriPekerjaan } from '../entities/KategoriPekerjaan';

export interface KategoriPekerjaanFilters {
  isActive?: boolean;
  search?: string;
  includeDeleted?: boolean;
}

export interface IKategoriPekerjaanRepository {
  findAll(filters?: KategoriPekerjaanFilters): Promise<KategoriPekerjaan[]>;
  findById(id: string): Promise<KategoriPekerjaan | null>;
  findByKode(kode: string): Promise<KategoriPekerjaan | null>;
  count(filters?: KategoriPekerjaanFilters): Promise<number>;
}
