/**
 * Use Case: Get Organization
 *
 * Business logic for retrieving an organization.
 */

import { Organization } from '../../entities/Organization';
import { IOrganizationRepository } from '../../repositories/IOrganizationRepository';

export interface GetOrganizationRequest {
  id?: string;
  slug?: string;
}

export interface GetOrganizationResponse {
  success: boolean;
  organization?: Organization;
  error?: string;
}

export class GetOrganizationUseCase {
  constructor(private organizationRepository: IOrganizationRepository) {}

  async execute(request: GetOrganizationRequest): Promise<GetOrganizationResponse> {
    try {
      if (!request.id && !request.slug) {
        return {
          success: false,
          error: 'Organization ID or slug is required',
        };
      }

      let organization: Organization | null = null;

      if (request.id) {
        organization = await this.organizationRepository.findById(request.id);
      } else if (request.slug) {
        organization = await this.organizationRepository.findBySlug(request.slug);
      }

      if (!organization) {
        return {
          success: false,
          error: 'Organization not found',
        };
      }

      // Business Rule: Don't return soft-deleted organizations
      if (organization.isDeleted) {
        return {
          success: false,
          error: 'Organization not found',
        };
      }

      return {
        success: true,
        organization,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get organization',
      };
    }
  }
}
