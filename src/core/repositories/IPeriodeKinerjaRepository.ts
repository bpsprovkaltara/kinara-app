/**
 * Repository Interface: PeriodeKinerja
 *
 * Defines the contract for performance period data access.
 */

import { PeriodeKinerja, PeriodeStatus, JenisPeriode } from '../entities/PeriodeKinerja';

export interface CreatePeriodeKinerjaDTO {
  organizationId: string;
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
  organizationId?: string;
  year?: number;
  status?: PeriodeStatus;
  isActive?: boolean;
  includeDeleted?: boolean;
}

export interface IPeriodeKinerjaRepository {
  /**
   * Create a new performance period
   */
  create(data: CreatePeriodeKinerjaDTO): Promise<PeriodeKinerja>;

  /**
   * Find period by ID
   */
  findById(id: string): Promise<PeriodeKinerja | null>;

  /**
   * Find all periods with optional filters
   */
  findAll(filters?: PeriodeKinerjaFilters): Promise<PeriodeKinerja[]>;

  /**
   * Find active period for an organization
   */
  findActiveByOrganization(organizationId: string): Promise<PeriodeKinerja | null>;

  /**
   * Find period by organization and year
   */
  findByOrganizationAndYear(organizationId: string, year: number): Promise<PeriodeKinerja | null>;

  /**
   * Update period
   */
  update(id: string, data: UpdatePeriodeKinerjaDTO): Promise<PeriodeKinerja>;

  /**
   * Activate period (deactivate others)
   */
  activate(id: string): Promise<PeriodeKinerja>;

  /**
   * Deactivate period
   */
  deactivate(id: string): Promise<PeriodeKinerja>;

  /**
   * Change period status
   */
  changeStatus(id: string, status: PeriodeStatus): Promise<PeriodeKinerja>;

  /**
   * Soft delete period
   */
  softDelete(id: string): Promise<void>;

  /**
   * Check if year exists for organization
   */
  yearExists(organizationId: string, year: number, excludeId?: string): Promise<boolean>;

  /**
   * Count total periods
   */
  count(filters?: PeriodeKinerjaFilters): Promise<number>;
}
