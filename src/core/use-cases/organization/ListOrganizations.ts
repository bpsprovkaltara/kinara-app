/**
 * Use Case: List Organizations
 *
 * Business logic for listing organizations with filters.
 */

import { Organization } from '../../entities/Organization';
import { IOrganizationRepository, OrganizationFilters } from '../../repositories/IOrganizationRepository';

export interface ListOrganizationsRequest {
  filters?: OrganizationFilters;
}

export interface ListOrganizationsResponse {
  success: boolean;
  organizations: Organization[];
  total: number;
  error?: string;
}

export class ListOrganizationsUseCase {
  constructor(private organizationRepository: IOrganizationRepository) {}

  async execute(request: ListOrganizationsRequest = {}): Promise<ListOrganizationsResponse> {
    try {
      // Business Rule: By default, don't include deleted organizations
      const filters: OrganizationFilters = {
        ...request.filters,
        includeDeleted: request.filters?.includeDeleted || false,
      };

      const organizations = await this.organizationRepository.findAll(filters);
      const total = await this.organizationRepository.count(filters);

      return {
        success: true,
        organizations,
        total,
      };
    } catch (error) {
      return {
        success: false,
        organizations: [],
        total: 0,
        error: error instanceof Error ? error.message : 'Failed to list organizations',
      };
    }
  }
}
