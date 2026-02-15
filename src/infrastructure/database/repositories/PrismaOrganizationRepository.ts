/**
 * Prisma Implementation: OrganizationRepository
 *
 * Implements the IOrganizationRepository interface using Prisma.
 */

import { PrismaClient } from '@prisma/client';
import {
  IOrganizationRepository,
  CreateOrganizationDTO,
  UpdateOrganizationDTO,
  OrganizationFilters,
} from '@/core/repositories/IOrganizationRepository';
import { Organization, OrganizationProps } from '@/core/entities/Organization';

export class PrismaOrganizationRepository implements IOrganizationRepository {
  constructor(private prisma: PrismaClient) {}

  /**
   * Convert Prisma model to Domain Entity
   */
  private toDomain(prismaOrganization: any): Organization {
    return new Organization({
      id: prismaOrganization.id,
      name: prismaOrganization.name,
      slug: prismaOrganization.slug,
      logo: prismaOrganization.logo,
      address: prismaOrganization.address,
      phone: prismaOrganization.phone,
      email: prismaOrganization.email,
      timezone: prismaOrganization.timezone,
      createdAt: prismaOrganization.createdAt,
      updatedAt: prismaOrganization.updatedAt,
      deletedAt: prismaOrganization.deletedAt,
      createdById: prismaOrganization.createdById,
    });
  }

  async create(data: CreateOrganizationDTO): Promise<Organization> {
    const organization = await this.prisma.organization.create({
      data: {
        name: data.name,
        slug: data.slug,
        logo: data.logo,
        address: data.address,
        phone: data.phone,
        email: data.email,
        timezone: data.timezone || 'Asia/Jakarta',
        createdById: data.createdById,
      },
    });

    return this.toDomain(organization);
  }

  async findById(id: string): Promise<Organization | null> {
    const organization = await this.prisma.organization.findUnique({
      where: { id },
    });

    return organization ? this.toDomain(organization) : null;
  }

  async findBySlug(slug: string): Promise<Organization | null> {
    const organization = await this.prisma.organization.findFirst({
      where: {
        slug,
        deletedAt: null,
      },
    });

    return organization ? this.toDomain(organization) : null;
  }

  async findAll(filters?: OrganizationFilters): Promise<Organization[]> {
    const where: any = {};

    if (filters?.name) {
      where.name = {
        contains: filters.name,
        mode: 'insensitive',
      };
    }

    if (filters?.slug) {
      where.slug = filters.slug;
    }

    if (!filters?.includeDeleted) {
      where.deletedAt = null;
    }

    const organizations = await this.prisma.organization.findMany({
      where,
      orderBy: {
        createdAt: 'desc',
      },
    });

    return organizations.map((org) => this.toDomain(org));
  }

  async update(id: string, data: UpdateOrganizationDTO): Promise<Organization> {
    const organization = await this.prisma.organization.update({
      where: { id },
      data: {
        name: data.name,
        slug: data.slug,
        logo: data.logo,
        address: data.address,
        phone: data.phone,
        email: data.email,
        timezone: data.timezone,
      },
    });

    return this.toDomain(organization);
  }

  async softDelete(id: string): Promise<void> {
    await this.prisma.organization.update({
      where: { id },
      data: {
        deletedAt: new Date(),
      },
    });
  }

  async restore(id: string): Promise<Organization> {
    const organization = await this.prisma.organization.update({
      where: { id },
      data: {
        deletedAt: null,
      },
    });

    return this.toDomain(organization);
  }

  async slugExists(slug: string, excludeId?: string): Promise<boolean> {
    const where: any = {
      slug,
      deletedAt: null,
    };

    if (excludeId) {
      where.id = {
        not: excludeId,
      };
    }

    const count = await this.prisma.organization.count({
      where,
    });

    return count > 0;
  }

  async count(filters?: OrganizationFilters): Promise<number> {
    const where: any = {};

    if (filters?.name) {
      where.name = {
        contains: filters.name,
        mode: 'insensitive',
      };
    }

    if (!filters?.includeDeleted) {
      where.deletedAt = null;
    }

    return this.prisma.organization.count({
      where,
    });
  }
}
