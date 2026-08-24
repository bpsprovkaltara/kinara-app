/**
 * Repository Interface: IKU (Indikator Kinerja Utama)
 *
 * Defines the contract for IKU data access.
 * Implementation will be in the infrastructure layer.
 *
 * Versi V2: tambah method untuk cascade IKU lintas satker dan read-model
 * hierarki rencana kinerja (IKU → RKKetua → Proyek → RKAnggota).
 */

import { IKU, StatusPenurunan } from '../entities/IKU';

export interface CreateIKUDTO {
  periodeId: string;
  timId?: string;
  unitKerjaId?: string;
  code?: string;
  name: string;
  description?: string;
  target: number;
  sortOrder?: number;
  // Field cascade penurunan
  indukIkuId?: string;
  statusPenurunan?: StatusPenurunan;
  assignedById?: string;
  assignedAt?: Date;
}

export interface UpdateIKUDTO {
  timId?: string | null;
  code?: string;
  name?: string;
  description?: string | null;
  target?: number;
  sortOrder?: number;
  // Field cascade penurunan
  statusPenurunan?: StatusPenurunan;
  targetUsulan?: number | null;
  assignedById?: string | null;
  assignedAt?: Date | null;
  approvedById?: string | null;
  approvedAt?: Date | null;
}

export interface IKUFilters {
  periodeId?: string;
  timId?: string;
  unitKerjaId?: string;
  unitKerjaIds?: string[];
  indukIkuId?: string;
  statusPenurunan?: StatusPenurunan;
  search?: string;
  includeDeleted?: boolean;
  page?: number;
  limit?: number;
}

// ---------------------------------------------------------------------------
// View types untuk read-model hierarki rencana kinerja (read-only, flat-select)
// ---------------------------------------------------------------------------

/** Data ringkas pegawai yang muncul di hierarki rencana kinerja. */
export interface RKPegawaiRingkas {
  id: string;
  namaLengkap: string;
  jabatan: string;
}

/** View RKAnggota dalam hierarki rencana kinerja. */
export interface RencanaKinerjaRKAnggotaView {
  id: string;
  code: string;
  name: string;
  status: string;
  description: string | null;
  anggota: { pegawai: RKPegawaiRingkas | null }[];
  _count: { aktivitas: number };
}

/** View Proyek dalam hierarki rencana kinerja. */
export interface RencanaKinerjaProyekView {
  id: string;
  code: string;
  name: string;
  status: string;
  description: string | null;
  startDate: Date | null;
  endDate: Date | null;
  pics: { pegawai: RKPegawaiRingkas | null }[];
  rkAnggota: RencanaKinerjaRKAnggotaView[];
  _count: { rkAnggota: number };
}

/** View RKKetua dalam hierarki rencana kinerja. */
export interface RencanaKinerjaRKKetuaView {
  id: string;
  code: string;
  name: string;
  status: string;
  description: string | null;
  tim: {
    id: string;
    name: string;
    anggota: { id: string; isKetua: boolean; pegawai: RKPegawaiRingkas | null }[];
  } | null;
  proyek: RencanaKinerjaProyekView[];
  _count: { proyek: number };
}

/** View IKU (root) dalam hierarki rencana kinerja — target sudah dikonversi ke number. */
export interface RencanaKinerjaIKUView {
  id: string;
  code: string;
  name: string;
  target: number;
  description: string | null;
  tim: { id: string; name: string } | null;
  rkKetua: RencanaKinerjaRKKetuaView[];
  _count: { rkKetua: number };
}

// ---------------------------------------------------------------------------

export interface IIKURepository {
  create(data: CreateIKUDTO): Promise<IKU>;
  findById(id: string): Promise<IKU | null>;
  findAll(filters?: IKUFilters): Promise<IKU[]>;
  update(id: string, data: UpdateIKUDTO): Promise<IKU>;
  softDelete(id: string): Promise<void>;
  restore(id: string): Promise<IKU>;
  codeExists(
    periodeId: string,
    code: string,
    excludeId?: string,
    unitKerjaId?: string
  ): Promise<boolean>;
  generateNextCode(periodeId: string): Promise<string>;
  count(filters?: IKUFilters): Promise<number>;
  /** Cari IKU anak berdasarkan IKU induk */
  findChildren(indukIkuId: string): Promise<IKU[]>;
  /** Cari IKU anak untuk unit kerja tertentu dari IKU induk tertentu */
  findChildByUnit(indukIkuId: string, unitKerjaId: string): Promise<IKU | null>;
  /**
   * Ambil hierarki lengkap rencana kinerja untuk periode tertentu:
   * IKU → Tim → RKKetua → Proyek (PIC) → RKAnggota (anggota + jumlah aktivitas).
   * Dipakai oleh route /api/v1/rencana-kinerja melalui use case agregat.
   */
  findRencanaKinerjaHierarchy(periodeId: string): Promise<RencanaKinerjaIKUView[]>;
}
