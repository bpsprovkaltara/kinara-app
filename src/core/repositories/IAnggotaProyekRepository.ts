import { AnggotaProyek } from '../entities/AnggotaProyek';

export interface CreateAnggotaProyekDTO {
  proyekId: string;
  pegawaiId: string;
  role?: string;
}

export interface AnggotaProyekFilters {
  proyekId: string;
  includeDeleted?: boolean;
  page?: number;
  limit?: number;
}

export interface IAnggotaProyekRepository {
  create(data: CreateAnggotaProyekDTO): Promise<AnggotaProyek>;
  findById(id: string): Promise<AnggotaProyek | null>;
  findByProyekAndPegawai(proyekId: string, pegawaiId: string): Promise<AnggotaProyek | null>;
  findAll(filters: AnggotaProyekFilters): Promise<AnggotaProyek[]>;
  softDelete(id: string): Promise<void>;
  restore(id: string): Promise<AnggotaProyek>;
  count(filters: AnggotaProyekFilters): Promise<number>;
}
