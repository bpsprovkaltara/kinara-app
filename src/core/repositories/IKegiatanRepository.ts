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

/**
 * Scope domain untuk pembatasan akses list Kegiatan.
 * Bebas tipe Prisma; dipakai core dan diselesaikan infra.
 */
export interface KegiatanListScope {
  pegawaiId: string;
  role: string;
  unitKerjaId: string | null;
}

export interface KegiatanFilters {
  proyekId?: string;
  /** Filter berdasarkan tim yang mengampu proyek (via proyek.rkKetua.timId). */
  timId?: string;
  search?: string;
  includeDeleted?: boolean;
  page?: number;
  limit?: number;
  /** Scope domain untuk pembatasan akses list sesuai peran aktor. */
  scope?: KegiatanListScope;
}

/**
 * Read-model legacy: RK Anggota milik proyek dari sebuah kegiatan (join lama).
 * rkAnggota = passthrough objek relasi (tipe Prisma, tidak dipetakan ke domain entity).
 */
export interface KegiatanRKAnggotaJoinView {
  id: string;
  kegiatanId: string;
  rkAnggotaId: string;
  rkAnggota: unknown;
  /** Jumlah aktivitas aktif di kegiatan ini yang memakai RK tersebut; 0 = RK proyek yang belum dipakai. */
  aktivitasCount: number;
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
  /** Null bila kegiatan tidak ditemukan (untuk pemetaan 404 di route). */
  listRKAnggotaJoinByKegiatan(kegiatanId: string): Promise<KegiatanRKAnggotaJoinView[] | null>;
}
