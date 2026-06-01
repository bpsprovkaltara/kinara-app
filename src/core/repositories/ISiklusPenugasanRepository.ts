/**
 * Modul: Repository: ISiklusPenugasanRepository.ts
 * Tanggung jawab: Kontrak akses data Siklus Penugasan Repository (implementasi di infrastructure).
 */

import { SiklusPenugasan } from '../entities/SiklusPenugasan';

export interface CreateSiklusDTO {
  timId: string;
  periodeKinerjaId?: string | null;
  jenis: string;
  startDate: Date;
  endDate: Date;
  releaseDeadline?: Date | null;
}

export interface SiklusFilters {
  timId?: string;
  jenis?: string;
  status?: string;
  periodeKinerjaId?: string;
  includeDeleted?: boolean;
}

export interface ISiklusPenugasanRepository {
  create(data: CreateSiklusDTO): Promise<SiklusPenugasan>;
  findById(id: string): Promise<SiklusPenugasan | null>;
  findAll(filters?: SiklusFilters): Promise<SiklusPenugasan[]>;
  findOpenByTim(timId: string, jenis: string, startDate: Date): Promise<SiklusPenugasan | null>;
  save(entity: SiklusPenugasan): Promise<SiklusPenugasan>;
  count(filters?: SiklusFilters): Promise<number>;
  findNextSiklus(timId: string, jenis: string, afterEndDate: Date): Promise<SiklusPenugasan | null>;
}
