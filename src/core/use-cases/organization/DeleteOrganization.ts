/**
 * Use Case: Delete Organization
 *
 * Business logic for soft-deleting an organization.
 */

import { IOrganizationRepository } from '../../repositories/IOrganizationRepository';

export interface DeleteOrganizationRequest {
  id: string;
  deletedById?: string;
}

export interface DeleteOrganizationResponse {
  success: boolean;
  error?: string;
}

export class DeleteOrganizationUseCase {
  constructor(private organizationRepository: IOrganizationRepository) {}

  async execute(request: DeleteOrganizationRequest): Promise<DeleteOrganizationResponse> {
    try {
      // Check if organization exists
      const organization = await this.organizationRepository.findById(request.id);
      if (!organization) {
        return {
          success: false,
          error: 'Organization not found',
        };
      }

      // Business Rule: Cannot delete already deleted organization
      if (organization.isDeleted) {
        return {
          success: false,
          error: 'Organization is already deleted',
        };
      }

      // Soft delete
      await this.organizationRepository.softDelete(request.id);

      return {
        success: true,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to delete organization',
      };
    }
  }
}
