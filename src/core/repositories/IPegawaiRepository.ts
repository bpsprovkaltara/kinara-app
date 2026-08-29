/**
 * Repository Interface: Pegawai
 *
 * Defines the contract for pegawai data access.
 * Implementation will be in the infrastructure layer.
 */

import { Pegawai } from "../entities/Pegawai";

export interface CreatePegawaiDTO {
  unitKerjaId: string;
  role?: string;
  nip: string;
  nipBps?: string;
  namaLengkap: string;
  email: string;
  nomorHp?: string;
  jabatan: string;
  jenisJabatan: string;
  golongan: string;
  eselon?: string;
  atasanId?: string;
  tanggalMasuk: Date;
  status?: string;
  foto?: string;
  // User fields (created together)
  password: string;
}

export interface UpdatePegawaiDTO {
  unitKerjaId?: string;
  role?: string;
  nipBps?: string;
  namaLengkap?: string;
  email?: string;
  nomorHp?: string;
  jabatan?: string;
  jenisJabatan?: string;
  golongan?: string;
  eselon?: string;
  atasanId?: string | null;
  tanggalMasuk?: Date;
  status?: string;
  foto?: string;
}

/**
 * Scope domain (bebas tipe Prisma) untuk pembatasan akses daftar Pegawai.
 * Dikirim dari route ke repository agar core bebas dari tipe Prisma.
 */
export interface PegawaiListScope {
  pegawaiId: string;
  role: string;
  unitKerjaId: string | null;
}

export interface PegawaiFilters {
  unitKerjaId?: string;
  status?: string;
  jenisJabatan?: string;
  search?: string;
  includeDeleted?: boolean;
  page?: number;
  limit?: number;
  /** Scope domain untuk pembatasan akses; jika tidak ada → tidak ada pembatasan scope. */
  scope?: PegawaiListScope;
}

export interface IPegawaiRepository {
  create(data: CreatePegawaiDTO): Promise<Pegawai>;
  findById(id: string): Promise<Pegawai | null>;
  findByNip(nip: string): Promise<Pegawai | null>;
  findByNipBps(nipBps: string): Promise<Pegawai | null>;
  findByUserId(userId: string): Promise<Pegawai | null>;
  findAll(filters?: PegawaiFilters): Promise<Pegawai[]>;
  update(id: string, data: UpdatePegawaiDTO, actorId?: string): Promise<Pegawai>;
  softDelete(id: string, actorId?: string): Promise<void>;
  restore(id: string): Promise<Pegawai>;
  nipExists(nip: string, excludeId?: string): Promise<boolean>;
  nipBpsExists(nipBps: string, excludeId?: string): Promise<boolean>;
  emailExists(email: string, excludeId?: string): Promise<boolean>;
  count(filters?: PegawaiFilters): Promise<number>;
  toggleActive(id: string, isActive: boolean): Promise<Pegawai>;
  resetPassword(id: string, hashedPassword: string): Promise<void>;
}
