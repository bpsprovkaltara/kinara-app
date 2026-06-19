/**
 * Modul: Repository: IProyekRepository.ts
 * Tanggung jawab: Kontrak akses data Proyek Repository (implementasi di infrastructure).
 */

import { Proyek } from '../entities/Proyek';

export interface CreateProyekDTO {
  rkKetuaId: string;
  picId: string;
  code?: string;
  name: string;
  description?: string;
  status?: string;
  startDate?: Date;
  endDate?: Date;
  sortOrder?: number;
}

export interface UpdateProyekDTO {
  code?: string;
  name?: string;
  description?: string;
  status?: string;
  picId?: string;
  startDate?: Date;
  endDate?: Date;
  sortOrder?: number;
}

/**
 * Scope domain lintas layer: dikirim route ke repository untuk pembatasan akses.
 * Bebas dari tipe Prisma agar core tidak bergantung pada infrastructure.
 */
export interface ProyekListScope {
  pegawaiId: string;
  role: string;
  unitKerjaId: string | null;
}

export interface ProyekFilters {
  rkKetuaId?: string;
  picId?: string;
  status?: string;
  search?: string;
  /** Scope domain aktor; digunakan untuk pembatasan akses berbasis peran. */
  scope?: ProyekListScope;
  includeDeleted?: boolean;
  page?: number;
  limit?: number;
}

/**
 * View model detail Proyek yang kaya — bebas tipe Prisma.
 * Digunakan oleh GET /api/v1/proyek/[id] yang membutuhkan relasi lebih dalam
 * dari findAll (rkKetua.tim.anggota, rkKetua.iku, pics, _count.kegiatan).
 */
export interface ProyekDetailView {
  id: string;
  rkKetuaId: string;
  picId: string;
  code: string;
  name: string;
  description: string | null;
  status: string;
  startDate: Date | null;
  endDate: Date | null;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
  rkKetua: {
    id: string;
    code: string;
    name: string;
    tim: {
      id: string;
      name: string;
      anggota: { pegawaiId: string }[];
    } | null;
    iku: { id: string; code: string; name: string } | null;
  } | null;
  pics: Array<{
    isPrimary: boolean;
    pegawaiId: string;
    pegawai: {
      id: string;
      userId: string;
      namaLengkap: string;
      jabatan: string;
    };
  }>;
  _count: {
    rkAnggota: number;
    kegiatan: number;
  };
  /** PIC utama (primary) atau pics[0]; null bila tidak ada. */
  pic: {
    id: string;
    userId: string;
    namaLengkap: string;
    jabatan: string;
  } | null;
}

export interface IProyekRepository {
  create(data: CreateProyekDTO): Promise<Proyek>;
  findById(id: string): Promise<Proyek | null>;
  findAll(filters?: ProyekFilters): Promise<Proyek[]>;
  /**
   * Mengambil detail view Proyek yang kaya (relasi dalam) dengan filter scope.
   * Mengembalikan null jika tidak ditemukan atau di luar scope aktor.
   */
  findDetailByIdInScope(id: string, scope: ProyekListScope): Promise<ProyekDetailView | null>;
  update(id: string, data: UpdateProyekDTO): Promise<Proyek>;
  softDelete(id: string): Promise<void>;
  restore(id: string): Promise<Proyek>;
  codeExists(rkKetuaId: string, code: string, excludeId?: string): Promise<boolean>;
  generateNextCode(rkKetuaId: string): Promise<string>;
  count(filters?: ProyekFilters): Promise<number>;
}
