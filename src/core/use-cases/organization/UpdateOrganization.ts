/**
 * Use Case: Update Organization
 *
 * Business logic for updating an organization.
 */

import { Organization } from '../../entities/Organization';
import { IOrganizationRepository, UpdateOrganizationDTO } from '../../repositories/IOrganizationRepository';

export interface UpdateOrganizationRequest {
  id: string;
  data: UpdateOrganizationDTO;
  updatedById?: string;
}

export interface UpdateOrganizationResponse {
  success: boolean;
  organization?: Organization;
  error?: string;
}

export class UpdateOrganizationUseCase {
  constructor(private organizationRepository: IOrganizationRepository) {}

  async execute(request: UpdateOrganizationRequest): Promise<UpdateOrganizationResponse> {
    try {
      // Check if organization exists
      const existing = await this.organizationRepository.findById(request.id);
      if (!existing) {
        return {
          success: false,
          error: 'Organization not found',
        };
      }

      // Business Rule: Cannot update deleted organization
      if (existing.isDeleted) {
        return {
          success: false,
          error: 'Cannot update deleted organization',
        };
      }

      // Business Rule: If slug is being changed, ensure it's unique
      if (request.data.slug && request.data.slug !== existing.slug) {
        const slugExists = await this.organizationRepository.slugExists(
          request.data.slug,
          request.id
        );
        if (slugExists) {
          return {
            success: false,
            error: 'Organization slug already exists',
          };
        }

        // Normalize slug
        request.data.slug = request.data.slug.toLowerCase().trim();
      }

      // Update organization
      const organization = await this.organizationRepository.update(request.id, request.data);

      return {
        success: true,
        organization,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to update organization',
      };
    }
  }
}
