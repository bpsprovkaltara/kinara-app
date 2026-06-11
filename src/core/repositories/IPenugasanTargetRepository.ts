/**
 * Repository Interface: PenugasanTarget
 *
 * Kontrak akses data untuk koordinasi target Tim Prov → Tim Kab/Kota.
 */

import { PenugasanTarget, StatusPenurunan } from '../entities/PenugasanTarget';

export interface CreatePenugasanTargetDTO {
  sumberTimId: string;
  targetTimId: string;
  ikuId?: string;
  rkKetuaSumberId?: string;
  judul: string;
  deskripsi?: string;
  targetNilai?: number;
  satuan?: string;
  dueDate?: Date;
  assignedById: string;
}

export interface UpdatePenugasanTargetDTO {
  judul?: string;
  deskripsi?: string | null;
  targetNilai?: number | null;
  satuan?: string | null;
  dueDate?: Date | null;
  status?: StatusPenurunan;
  targetUsulan?: number | null;
  approvedById?: string | null;
  approvedAt?: Date | null;
}

export interface PenugasanTargetFilters {
  sumberTimId?: string;
  targetTimId?: string;
  status?: StatusPenurunan;
  /**
   * Scope keamanan (wajib di-set dari layer route): batasi hasil hanya pada
   * penugasan yang menyentuh tim aktor (sebagai sumber ATAU target). Tidak
   * boleh berasal dari query param — cegah IDOR. `[]` = tidak ada akses.
   */
  allowedTimIds?: string[];
  includeDeleted?: boolean;
  page?: number;
  limit?: number;
}

export interface IPenugasanTargetRepository {
  create(data: CreatePenugasanTargetDTO): Promise<PenugasanTarget>;
  findById(id: string): Promise<PenugasanTarget | null>;
  findAll(filters?: PenugasanTargetFilters): Promise<PenugasanTarget[]>;
  update(id: string, data: UpdatePenugasanTargetDTO): Promise<PenugasanTarget>;
  softDelete(id: string): Promise<void>;
  count(filters?: PenugasanTargetFilters): Promise<number>;
}
