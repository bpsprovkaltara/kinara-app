/**
 * Prisma Implementation: RKAnggotaRepository
 *
 * Implements the IRKAnggotaRepository interface using Prisma.
 */

import { PrismaClient, RKStatus } from '@prisma/client';
import {
  IRKAnggotaRepository,
  CreateRKAnggotaDTO,
  UpdateRKAnggotaDTO,
  RKAnggotaFilters,
} from '@/core/repositories/IRKAnggotaRepository';
import { RKAnggota } from '@/core/entities/RKAnggota';

export class PrismaRKAnggotaRepository implements IRKAnggotaRepository {
  constructor(private prisma: PrismaClient) {}

  /**
   * Convert Prisma model to Domain Entity
   */
  private toDomain(data: any): RKAnggota {
    return new RKAnggota({
      id: data.id,
      proyekId: data.proyekId,
      pegawaiId: data.pegawaiId,
      code: data.code,
      name: data.name,
      description: data.description,
      status: data.status,
      sortOrder: data.sortOrder,
      createdAt: data.createdAt,
      updatedAt: data.updatedAt,
      deletedAt: data.deletedAt,
    });
  }

  async create(data: CreateRKAnggotaDTO): Promise<RKAnggota> {
    const result = await this.prisma.rKAnggota.create({
      data: {
        proyekId: data.proyekId,
        pegawaiId: data.pegawaiId,
        code: data.code,
        name: data.name,
        description: data.description,
        status: (data.status || 'DRAFT') as RKStatus,
        sortOrder: data.sortOrder,
      },
    });

    return this.toDomain(result);
  }

  async findById(id: string): Promise<RKAnggota | null> {
    const result = await this.prisma.rKAnggota.findUnique({
      where: { id },
    });

    return result ? this.toDomain(result) : null;
  }

  async findAll(filters: RKAnggotaFilters): Promise<RKAnggota[]> {
    const where: any = {};

    if (filters.proyekId) {
      where.proyekId = filters.proyekId;
    }

    if (filters.pegawaiId) {
      where.pegawaiId = filters.pegawaiId;
    }

    if (!filters.includeDeleted) {
      where.deletedAt = null;
    }

    const results = await this.prisma.rKAnggota.findMany({
      where,
      orderBy: {
        createdAt: 'desc',
      },
    });

    return results.map((r) => this.toDomain(r));
  }

  async update(id: string, data: UpdateRKAnggotaDTO): Promise<RKAnggota> {
    const result = await this.prisma.rKAnggota.update({
      where: { id },
      data: {
        name: data.name,
        description: data.description,
        status: data.status as RKStatus | undefined,
        sortOrder: data.sortOrder,
      },
    });

    return this.toDomain(result);
  }

  async softDelete(id: string): Promise<void> {
    await this.prisma.rKAnggota.update({
      where: { id },
      data: {
        deletedAt: new Date(),
      },
    });
  }

  async restore(id: string): Promise<RKAnggota> {
    const result = await this.prisma.rKAnggota.update({
      where: { id },
      data: {
        deletedAt: null,
      },
    });

    return this.toDomain(result);
  }

  async count(filters: RKAnggotaFilters): Promise<number> {
    const where: any = {};

    if (filters.proyekId) {
      where.proyekId = filters.proyekId;
    }

    if (filters.pegawaiId) {
      where.pegawaiId = filters.pegawaiId;
    }

    if (!filters.includeDeleted) {
      where.deletedAt = null;
    }

    return this.prisma.rKAnggota.count({
      where,
    });
  }
}
