/**
 * Use Case: Create Organization
 *
 * Business logic for creating a new organization.
 */

import { Organization } from '../../entities/Organization';
import { IOrganizationRepository, CreateOrganizationDTO } from '../../repositories/IOrganizationRepository';

export interface CreateOrganizationRequest {
  name: string;
  slug: string;
  logo?: string;
  address?: string;
  phone?: string;
  email?: string;
  timezone?: string;
  createdById?: string;
}

export interface CreateOrganizationResponse {
  success: boolean;
  organization?: Organization;
  error?: string;
}

export class CreateOrganizationUseCase {
  constructor(private organizationRepository: IOrganizationRepository) {}

  async execute(request: CreateOrganizationRequest): Promise<CreateOrganizationResponse> {
    try {
      // Business Rule: Slug must be unique
      const slugExists = await this.organizationRepository.slugExists(request.slug);
      if (slugExists) {
        return {
          success: false,
          error: 'Organization slug already exists',
        };
      }

      // Business Rule: Normalize slug to lowercase
      const normalizedSlug = request.slug.toLowerCase().trim();

      // Create organization
      const organization = await this.organizationRepository.create({
        ...request,
        slug: normalizedSlug,
        timezone: request.timezone || 'Asia/Jakarta',
      });

      return {
        success: true,
        organization,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to create organization',
      };
    }
  }
}
