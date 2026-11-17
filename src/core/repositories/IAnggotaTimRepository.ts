/**
 * Repository Interface: AnggotaTim
 *
 * Defines the contract for anggota tim data access.
 * Implementation will be in the infrastructure layer.
 */

import { AnggotaTim, SumberKeanggotaanTim, StatusKeanggotaanTim } from '../entities/AnggotaTim';

/**
 * Read-model: anggota tim (aktif atau riwayat) beserta detail pegawai ringkas.
 * Passthrough row (bukan domain entity) — dipakai GET /tim/:id/anggota
 * (`listByTimWithPegawai`) dan GET /tim/:id/anggota?riwayat=true
 * (`listHistoryByTimWithPegawai`, issue #52).
 */
export interface AnggotaTimWithPegawaiView {
  id: string;
  timId: string;
  pegawaiId: string;
  isKetua: boolean;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
  /** Tanggal mulai keanggotaan (ADR 0003). */
  tanggalMulai: Date;
  /** Tanggal selesai keanggotaan — null selama masih aktif. */
  tanggalSelesai: Date | null;
  sumber: SumberKeanggotaanTim;
  status: StatusKeanggotaanTim;
  catatan: string | null;
  /** Siapa dan kapan status/catatan terakhir diubah (issue #54). */
  statusDiubahOlehId: string | null;
  statusDiubahPada: Date | null;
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

/**
 * DTO ubah status lapangan + catatan (issue #54). `statusDiubahOlehId` adalah
 * Pegawai.id aktor (disimpan di kolom audit baris); `actorUserId` adalah
 * User.id aktor untuk `ActivityLog.actorId` (model ActivityLog mengacu ke User,
 * bukan Pegawai).
 */
export interface UpdateAnggotaTimStatusDTO {
  status: StatusKeanggotaanTim;
  catatan?: string | null;
  statusDiubahOlehId: string;
  actorUserId: string;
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
   * Find anggota tim by ID termasuk baris yang sudah berakhir/dihapus (issue #54):
   * dipakai use case ubah status untuk membedakan "tidak ditemukan" (404) dari
   * "sudah berakhir" (409) — `findById` tidak cukup karena memfilter `deletedAt: null`.
   */
  findByIdIncludingDeleted(id: string): Promise<AnggotaTim | null>;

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
   * Ubah status lapangan + catatan (issue #54). Menulis kolom audit
   * (statusDiubahOlehId/statusDiubahPada) dan satu baris ActivityLog, atomik
   * dalam transaksi database yang sama (AGENTS.md: operasi atomik di
   * repository, bukan di route).
   */
  updateStatus(id: string, data: UpdateAnggotaTimStatusDTO): Promise<AnggotaTim>;

  /**
   * Soft delete anggota tim
   */
  softDelete(id: string): Promise<void>;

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

  /**
   * Ambil riwayat anggota yang sudah keluar dari tim (issue #52): baris
   * `deletedAt` terisi (dan karenanya `tanggalSelesai` terisi, invariant
   * ADR 0003). Tidak memfilter status `pegawai` — riwayat tetap relevan
   * walau pegawainya kemudian NON_AKTIF. Urutan: tanggalSelesai terbaru
   * lebih dulu.
   */
  listHistoryByTimWithPegawai(timId: string): Promise<AnggotaTimWithPegawaiView[]>;
}
