/**
 * Repository Interface: Tim
 *
 * Defines the contract for tim data access.
 * Implementation will be in the infrastructure layer.
 */

import { Tim } from '../entities/Tim';

export interface CreateTimDTO {
  organizationId: string;
  name: string;
  description?: string;
  isActive?: boolean;
}

export interface UpdateTimDTO {
  name?: string;
  description?: string;
  isActive?: boolean;
}

export interface TimFilters {
  organizationId?: string;
  name?: string;
  includeDeleted?: boolean;
}

export interface ITimRepository {
  /**
   * Create a new tim
   */
  create(data: CreateTimDTO): Promise<Tim>;

  /**
   * Find tim by ID
   */
  findById(id: string): Promise<Tim | null>;

  /**
   * Find all tims with optional filters
   */
  findAll(filters: TimFilters): Promise<Tim[]>;

  /**
   * Update tim
   */
  update(id: string, data: UpdateTimDTO): Promise<Tim>;

  /**
   * Soft delete tim
   */
  softDelete(id: string): Promise<void>;

  /**
   * Restore soft-deleted tim
   */
  restore(id: string): Promise<Tim>;

  /**
   * Count total tims
   */
  count(filters: TimFilters): Promise<number>;
}
