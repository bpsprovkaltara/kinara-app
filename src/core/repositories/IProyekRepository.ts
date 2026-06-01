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

export interface ProyekFilters {
  rkKetuaId?: string;
  picId?: string;
  status?: string;
  includeDeleted?: boolean;
  page?: number;
  limit?: number;
}

export interface IProyekRepository {
  create(data: CreateProyekDTO): Promise<Proyek>;
  findById(id: string): Promise<Proyek | null>;
  findAll(filters?: ProyekFilters): Promise<Proyek[]>;
  update(id: string, data: UpdateProyekDTO): Promise<Proyek>;
  softDelete(id: string): Promise<void>;
  restore(id: string): Promise<Proyek>;
  codeExists(rkKetuaId: string, code: string, excludeId?: string): Promise<boolean>;
  generateNextCode(rkKetuaId: string): Promise<string>;
  count(filters?: ProyekFilters): Promise<number>;
}
