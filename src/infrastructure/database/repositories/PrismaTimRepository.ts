/**
 * Prisma Implementation: TimRepository
 *
 * Implements the ITimRepository interface using Prisma.
 */

import { PrismaClient } from '@prisma/client';
import {
  ITimRepository,
  CreateTimDTO,
  UpdateTimDTO,
  TimFilters,
} from '@/core/repositories/ITimRepository';
import { Tim } from '@/core/entities/Tim';

export class PrismaTimRepository implements ITimRepository {
  constructor(private prisma: PrismaClient) {}

  /**
   * Convert Prisma model to Domain Entity
   */
  private toDomain(data: any): Tim {
    return new Tim({
      id: data.id,
      organizationId: data.organizationId,
      name: data.name,
      description: data.description,
      isActive: data.isActive,
      createdAt: data.createdAt,
      updatedAt: data.updatedAt,
      deletedAt: data.deletedAt,
    });
  }

  async create(data: CreateTimDTO): Promise<Tim> {
    const result = await this.prisma.tim.create({
      data: {
        organizationId: data.organizationId,
        name: data.name,
        description: data.description,
        isActive: data.isActive ?? true,
      },
    });

    return this.toDomain(result);
  }

  async findById(id: string): Promise<Tim | null> {
    const result = await this.prisma.tim.findUnique({
      where: { id },
    });

    return result ? this.toDomain(result) : null;
  }

  async findAll(filters: TimFilters): Promise<Tim[]> {
    const where: any = {};

    if (filters.organizationId) {
      where.organizationId = filters.organizationId;
    }

    if (filters.name) {
      where.name = {
        contains: filters.name,
        mode: 'insensitive',
      };
    }

    if (!filters.includeDeleted) {
      where.deletedAt = null;
    }

    const results = await this.prisma.tim.findMany({
      where,
      orderBy: {
        createdAt: 'desc',
      },
    });

    return results.map((r) => this.toDomain(r));
  }

  async update(id: string, data: UpdateTimDTO): Promise<Tim> {
    const result = await this.prisma.tim.update({
      where: { id },
      data: {
        name: data.name,
        description: data.description,
        isActive: data.isActive,
      },
    });

    return this.toDomain(result);
  }

  async softDelete(id: string): Promise<void> {
    await this.prisma.tim.update({
      where: { id },
      data: {
        deletedAt: new Date(),
      },
    });
  }

  async restore(id: string): Promise<Tim> {
    const result = await this.prisma.tim.update({
      where: { id },
      data: {
        deletedAt: null,
      },
    });

    return this.toDomain(result);
  }

  async count(filters: TimFilters): Promise<number> {
    const where: any = {};

    if (filters.organizationId) {
      where.organizationId = filters.organizationId;
    }

    if (filters.name) {
      where.name = {
        contains: filters.name,
        mode: 'insensitive',
      };
    }

    if (!filters.includeDeleted) {
      where.deletedAt = null;
    }

    return this.prisma.tim.count({
      where,
    });
  }
}
