/**
 * Repository Interface: Organization
 *
 * Defines the contract for organization data access.
 * Implementation will be in the infrastructure layer.
 */

import { Organization } from '../entities/Organization';

export interface CreateOrganizationDTO {
  name: string;
  slug: string;
  logo?: string;
  address?: string;
  phone?: string;
  email?: string;
  timezone?: string;
  createdById?: string;
}

export interface UpdateOrganizationDTO {
  name?: string;
  slug?: string;
  logo?: string;
  address?: string;
  phone?: string;
  email?: string;
  timezone?: string;
}

export interface OrganizationFilters {
  name?: string;
  slug?: string;
  includeDeleted?: boolean;
}

export interface IOrganizationRepository {
  /**
   * Create a new organization
   */
  create(data: CreateOrganizationDTO): Promise<Organization>;

  /**
   * Find organization by ID
   */
  findById(id: string): Promise<Organization | null>;

  /**
   * Find organization by slug
   */
  findBySlug(slug: string): Promise<Organization | null>;

  /**
   * Find all organizations with optional filters
   */
  findAll(filters?: OrganizationFilters): Promise<Organization[]>;

  /**
   * Update organization
   */
  update(id: string, data: UpdateOrganizationDTO): Promise<Organization>;

  /**
   * Soft delete organization
   */
  softDelete(id: string): Promise<void>;

  /**
   * Restore soft-deleted organization
   */
  restore(id: string): Promise<Organization>;

  /**
   * Check if slug exists
   */
  slugExists(slug: string, excludeId?: string): Promise<boolean>;

  /**
   * Count total organizations
   */
  count(filters?: OrganizationFilters): Promise<number>;
}
