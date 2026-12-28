/**
 * Modul: Repository: IAktivitasRepository.ts
 * Tanggung jawab: Kontrak akses data Aktivitas Repository (implementasi di infrastructure).
 */

import { Aktivitas } from '../entities/Aktivitas';
import type { StatusTautan } from '../services/aktivitas-status-tautan';

export interface CreateAktivitasDTO {
  /** Kosong/null = aktivitas belum tertaut (M2); wajib `pegawaiId`. */
  rkAnggotaId?: string | null;
  /** Pemilik aktivitas belum tertaut; opsional untuk aktivitas tertaut. */
  pegawaiId?: string | null;
  kegiatanId?: string | null;
  siklusId?: string | null;
  kategoriPekerjaanId?: string | null;
  code?: string;
  name: string;
  description?: string;
  status?: string;
  origin?: string;
  approvalStatus?: string | null;
  tipePeriode?: string;
  output?: string;
  jumlahTarget?: number;
  satuanTarget?: string;
  buktiUrl?: string;
  buktiFilePath?: string;
  startDate?: Date;
  dueDate?: Date;
  sortOrder?: number;
}

export interface UpdateAktivitasDTO {
  code?: string;
  name?: string;
  description?: string;
  status?: string;
  siklusId?: string | null;
  kategoriPekerjaanId?: string | null;
  approvalStatus?: string | null;
  approvedById?: string | null;
  approvedAt?: Date | null;
  rejectionReason?: string | null;
  carryOverFromId?: string | null;
  carryOverCount?: number;
  originalDueDate?: Date | null;
  output?: string | null;
  jumlahTarget?: number | null;
  satuanTarget?: string | null;
  buktiUrl?: string;
  buktiFilePath?: string;
  startDate?: Date | null;
  dueDate?: Date | null;
  completedAt?: Date | null;
  rentangNilai?: string | null;
  dinilaiById?: string | null;
  dinilaiAt?: Date | null;
  submittedForReviewAt?: Date | null;
  reviewedByKetuaAt?: Date | null;
  autoAssessedAt?: Date | null;
  sortOrder?: number;
  kegiatanId?: string | null;
  /** Tempelan pertama: mengisi RK tanpa melepas tautan yang sudah ada. */
  rkAnggotaId?: string;
}

/**
 * Filter opsional untuk query list Aktivitas.
 * Scope diimplementasikan di infra sebagai klausa WHERE Prisma;
 * core hanya mendefinisikan shape-nya agar use case tidak bergantung ke Prisma.
 */
export interface AktivitasListScope {
  pegawaiId: string;
  role: string;
  unitKerjaId: string | null;
}

export interface AktivitasFilters {
  rkAnggotaId?: string;
  kegiatanId?: string;
  siklusId?: string;
  /** Filter pegawai: anggota RK Anggota, atau pemilik aktivitas belum tertaut. */
  pegawaiId?: string;
  /** Keadaan tautan yang dikembalikan; undefined = DEFAULT_LIST_STATUS_TAUTAN (kompatibel klien lama). */
  statusTautan?: StatusTautan[];
  /** Filter berdasarkan tim melalui hierarki RKAnggota → Proyek → RKKetua. */
  timId?: string;
  /** Pencarian teks pada code/name/description aktivitas + relasi kegiatan/rk-anggota. */
  search?: string;
  status?: string;
  approvalStatus?: string;
  origin?: string;
  includeDeleted?: boolean;
  page?: number;
  limit?: number;
  /** Scope pembatasan akses berdasarkan peran aktor — dikonversi ke WHERE di infrastruktur. */
  scope?: AktivitasListScope;
}

export interface IAktivitasRepository {
  create(data: CreateAktivitasDTO): Promise<Aktivitas>;
  findById(id: string): Promise<Aktivitas | null>;
  /**
   * Mencari Aktivitas berdasarkan ID dalam batas scope aktor.
   * Mengembalikan null bila tidak ditemukan atau aktor tidak berwenang.
   */
  findByIdInScope(id: string, scope: AktivitasListScope): Promise<Aktivitas | null>;
  findAll(filters?: AktivitasFilters): Promise<Aktivitas[]>;
  update(id: string, data: UpdateAktivitasDTO): Promise<Aktivitas>;
  /**
   * Seperti `update`, dengan status menjadi REVISI. Kabar WhatsApp untuk anggota RK dicatat dalam
   * transaksi yang sama, hanya bila statusnya memang berubah.
   */
  kembalikanUntukRevisi(id: string, data?: UpdateAktivitasDTO): Promise<Aktivitas>;
  softDelete(id: string): Promise<void>;
  restore(id: string): Promise<Aktivitas>;
  codeExists(
    rkAnggotaId: string,
    kegiatanId: string | null | undefined,
    code: string,
    excludeId?: string,
  ): Promise<boolean>;
  /** Kode aktivitas belum tertaut unik per pemilik untuk baris aktif (partial unique M2). */
  unlinkedCodeExists(pegawaiId: string, code: string, excludeId?: string): Promise<boolean>;
  generateNextCode(rkAnggotaId: string, kegiatanId?: string | null): Promise<string>;
  /** Kode berikutnya `CTT-NNNN` per pemilik untuk aktivitas belum tertaut aktif. */
  generateNextUnlinkedCode(pegawaiId: string): Promise<string>;
  assertKegiatanProyekMatch(rkAnggotaId: string, kegiatanId: string): Promise<boolean>;
  createMany(data: CreateAktivitasDTO[]): Promise<Aktivitas[]>;
  count(filters?: AktivitasFilters): Promise<number>;
  /** Jumlah aktivitas per status; `filters.status` diabaikan, filter dan scope lain tetap berlaku. */
  countByStatus(filters?: AktivitasFilters): Promise<Record<string, number>>;
  findIncompleteBySiklus(siklusId: string): Promise<Aktivitas[]>;
  findNonDoneInSiklus(siklusId: string): Promise<Aktivitas[]>;
  carryOverToSiklus(aktivitasIds: string[], targetSiklusId: string): Promise<number>;
}
