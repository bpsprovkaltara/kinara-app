/**
 * Repository Interface: PeriodeKinerja
 *
 * Defines the contract for performance period data access.
 */

import { PeriodeKinerja, PeriodeStatus, JenisPeriode } from '../entities/PeriodeKinerja';

export interface CreatePeriodeKinerjaDTO {
  name: string;
  year: number;
  jenis?: JenisPeriode;
  startDate: Date;
  endDate: Date;
  createdById?: string;
}

export interface UpdatePeriodeKinerjaDTO {
  name?: string;
  startDate?: Date;
  endDate?: Date;
  status?: PeriodeStatus;
  isActive?: boolean;
}

export interface PeriodeKinerjaFilters {
  year?: number;
  status?: PeriodeStatus;
  isActive?: boolean;
  includeDeleted?: boolean;
  page?: number;
  limit?: number;
}

export interface IPeriodeKinerjaRepository {
  create(data: CreatePeriodeKinerjaDTO): Promise<PeriodeKinerja>;
  findById(id: string): Promise<PeriodeKinerja | null>;
  findAll(filters?: PeriodeKinerjaFilters): Promise<PeriodeKinerja[]>;
  findActive(): Promise<PeriodeKinerja | null>;
  findByYear(year: number): Promise<PeriodeKinerja | null>;
  update(id: string, data: UpdatePeriodeKinerjaDTO): Promise<PeriodeKinerja>;
  activate(id: string): Promise<PeriodeKinerja>;
  deactivate(id: string): Promise<PeriodeKinerja>;
  changeStatus(id: string, status: PeriodeStatus): Promise<PeriodeKinerja>;
  softDelete(id: string): Promise<void>;
  yearExists(year: number, excludeId?: string): Promise<boolean>;
  count(filters?: PeriodeKinerjaFilters): Promise<number>;
}
