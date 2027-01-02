/**
 * Modul: Repository: IBahanRepository.ts
 * Tanggung jawab: Kontrak akses data Bahan Repository (implementasi di infrastructure).
 */

import { Bahan, BahanScope } from '../entities/Bahan';

export interface CreateBahanDTO {
  unitKerjaId: string;
  judul: string;
  deskripsi?: string;
  url?: string;
  filePath?: string;
  mimeType?: string;
  sizeBytes?: bigint;
  tags?: string[];
  scope?: BahanScope;
  faviconUrl?: string;
  createdById?: string;
}

export interface UpdateBahanDTO {
  judul?: string;
  deskripsi?: string | null;
  url?: string | null;
  filePath?: string | null;
  mimeType?: string | null;
  sizeBytes?: bigint | null;
  tags?: string[];
  scope?: BahanScope;
  faviconUrl?: string | null;
}

export interface BahanFilters {
  unitKerjaId?: string;
  tag?: string;
  search?: string;
  includeDeleted?: boolean;
  page?: number;
  limit?: number;
  /** Filter berdasarkan scope bahan (PERSONAL / UNIT). */
  scope?: BahanScope;
  /**
   * ID pegawai yang sedang login; diperlukan untuk memfilter bahan PERSONAL
   * agar hanya bahan milik viewer sendiri yang tampil.
   */
  viewerPegawaiId?: string;
}

export interface AttachBahanDTO {
  bahanId: string;
  catatan?: string;
  addedById?: string;
}

export interface BahanLinkRow {
  id: string;
  bahanId: string;
  catatan?: string | null;
  addedAt: Date;
  bahan: ReturnType<Bahan['toJSON']>;
}

export interface IBahanRepository {
  create(data: CreateBahanDTO): Promise<Bahan>;
  findById(id: string): Promise<Bahan | null>;
  findAll(filters?: BahanFilters): Promise<Bahan[]>;
  update(id: string, data: UpdateBahanDTO, pegawaiId?: string | null): Promise<Bahan>;
  softDelete(id: string): Promise<void>;
  count(filters?: BahanFilters): Promise<number>;

  attachToProyek(proyekId: string, data: AttachBahanDTO): Promise<BahanLinkRow>;
  listByProyek(proyekId: string, viewerPegawaiId: string): Promise<BahanLinkRow[]>;
  detachFromProyek(proyekId: string, bahanId: string): Promise<void>;

  attachToKegiatan(kegiatanId: string, data: AttachBahanDTO): Promise<BahanLinkRow>;
  listByKegiatan(kegiatanId: string, viewerPegawaiId: string): Promise<BahanLinkRow[]>;
  detachFromKegiatan(kegiatanId: string, bahanId: string): Promise<void>;

  attachToTim(timId: string, data: AttachBahanDTO): Promise<BahanLinkRow>;
  listByTim(timId: string, viewerPegawaiId: string): Promise<BahanLinkRow[]>;
  detachFromTim(timId: string, bahanId: string): Promise<void>;

  listDistinctTags(unitKerjaId: string, viewerPegawaiId: string, search?: string): Promise<string[]>;
}
