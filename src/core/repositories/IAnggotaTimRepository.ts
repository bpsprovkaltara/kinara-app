/**
 * Repository Interface: AnggotaTim
 *
 * Defines the contract for anggota tim data access.
 * Implementation will be in the infrastructure layer.
 */

import { AnggotaTim } from '../entities/AnggotaTim';

/**
 * Read-model: anggota tim aktif beserta detail pegawai ringkas.
 * Passthrough row (bukan domain entity) — dipakai GET /tim/:id/anggota.
 */
export interface AnggotaTimWithPegawaiView {
  id: string;
  timId: string;
  pegawaiId: string;
  isKetua: boolean;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
  pegawai: { id: string; nip: string; namaLengkap: string; jabatan: string } | null;
}

export interface CreateAnggotaTimDTO {
  timId: string;
  pegawaiId: string;
  isKetua?: boolean;
}

export interface UpdateAnggotaTimDTO {
  isKetua?: boolean;
}

export interface AnggotaTimFilters {
  timId: string;
  includeDeleted?: boolean;
  page?: number;
  limit?: number;
}

export interface IAnggotaTimRepository {
  /**
   * Create a new anggota tim
   */
  create(data: CreateAnggotaTimDTO): Promise<AnggotaTim>;

  /**
   * Find anggota tim by ID
   */
  findById(id: string): Promise<AnggotaTim | null>;

  /**
   * Find anggota tim by tim and pegawai
   */
  findByTimAndPegawai(timId: string, pegawaiId: string): Promise<AnggotaTim | null>;

  /**
   * Find all anggota tims with optional filters
   */
  findAll(filters: AnggotaTimFilters): Promise<AnggotaTim[]>;

  /**
   * Update anggota tim
   */
  update(id: string, data: UpdateAnggotaTimDTO): Promise<AnggotaTim>;

  /**
   * Soft delete anggota tim
   */
  softDelete(id: string): Promise<void>;

  /**
   * Restore soft-deleted anggota tim
   */
  restore(id: string): Promise<AnggotaTim>;

  /**
   * Count total anggota tims
   */
  count(filters: AnggotaTimFilters): Promise<number>;

  /**
   * Ambil daftar anggota aktif pada tim beserta detail pegawai ringkas.
   * Filter: timId sama, belum dihapus, pegawai berstatus AKTIF.
   * Urutan: ketua lebih dulu (isKetua desc), lalu berdasarkan waktu bergabung (createdAt asc).
   */
  listByTimWithPegawai(timId: string): Promise<AnggotaTimWithPegawaiView[]>;
}
