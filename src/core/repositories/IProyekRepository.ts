import { Proyek } from '../entities/Proyek';

export interface CreateProyekDTO {
  rkKetuaId: string;
  picId: string;
  code: string;
  name: string;
  description?: string;
  status?: string;
  startDate?: Date;
  endDate?: Date;
  sortOrder?: number;
}

export interface UpdateProyekDTO {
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
  includeDeleted?: boolean;
}

export interface IProyekRepository {
  create(data: CreateProyekDTO): Promise<Proyek>;
  findById(id: string): Promise<Proyek | null>;
  findAll(filters?: ProyekFilters): Promise<Proyek[]>;
  update(id: string, data: UpdateProyekDTO): Promise<Proyek>;
  softDelete(id: string): Promise<void>;
  restore(id: string): Promise<Proyek>;
  count(filters?: ProyekFilters): Promise<number>;
}
