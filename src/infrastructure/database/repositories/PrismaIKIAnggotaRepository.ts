/**
 * Prisma Implementation: IKIAnggotaRepository
 *
 * Implements the IIKIAnggotaRepository interface using Prisma.
 */

import { PrismaClient } from '@prisma/client';
import {
  IIKIAnggotaRepository,
  CreateIKIAnggotaDTO,
  UpdateIKIAnggotaDTO,
  IKIAnggotaFilters,
} from '@/core/repositories/IIKIAnggotaRepository';
import { IKIAnggota } from '@/core/entities/IKIAnggota';

export class PrismaIKIAnggotaRepository implements IIKIAnggotaRepository {
  constructor(private prisma: PrismaClient) {}

  /**
   * Convert Prisma model to Domain Entity
   */
  private toDomain(data: any): IKIAnggota {
    return new IKIAnggota({
      id: data.id,
      rkAnggotaId: data.rkAnggotaId,
      code: data.code,
      name: data.name,
      description: data.description,
      bobot: Number(data.bobot),
      sortOrder: data.sortOrder,
      createdAt: data.createdAt,
      updatedAt: data.updatedAt,
      deletedAt: data.deletedAt,
    });
  }

  async create(data: CreateIKIAnggotaDTO): Promise<IKIAnggota> {
    const result = await this.prisma.iKIAnggota.create({
      data: {
        rkAnggotaId: data.rkAnggotaId,
        code: data.code,
        name: data.name,
        description: data.description,
        bobot: data.bobot,
        sortOrder: data.sortOrder,
      },
    });

    return this.toDomain(result);
  }

  async findById(id: string): Promise<IKIAnggota | null> {
    const result = await this.prisma.iKIAnggota.findUnique({
      where: { id },
    });

    return result ? this.toDomain(result) : null;
  }

  async findAll(filters: IKIAnggotaFilters): Promise<IKIAnggota[]> {
    const where: any = {};

    if (filters.rkAnggotaId) {
      where.rkAnggotaId = filters.rkAnggotaId;
    }

    if (!filters.includeDeleted) {
      where.deletedAt = null;
    }

    const results = await this.prisma.iKIAnggota.findMany({
      where,
      orderBy: {
        createdAt: 'desc',
      },
    });

    return results.map((r) => this.toDomain(r));
  }

  async update(id: string, data: UpdateIKIAnggotaDTO): Promise<IKIAnggota> {
    const result = await this.prisma.iKIAnggota.update({
      where: { id },
      data: {
        name: data.name,
        description: data.description,
        bobot: data.bobot,
        sortOrder: data.sortOrder,
      },
    });

    return this.toDomain(result);
  }

  async softDelete(id: string): Promise<void> {
    await this.prisma.iKIAnggota.update({
      where: { id },
      data: {
        deletedAt: new Date(),
      },
    });
  }

  async restore(id: string): Promise<IKIAnggota> {
    const result = await this.prisma.iKIAnggota.update({
      where: { id },
      data: {
        deletedAt: null,
      },
    });

    return this.toDomain(result);
  }

  async count(filters: IKIAnggotaFilters): Promise<number> {
    const where: any = {};

    if (filters.rkAnggotaId) {
      where.rkAnggotaId = filters.rkAnggotaId;
    }

    if (!filters.includeDeleted) {
      where.deletedAt = null;
    }

    return this.prisma.iKIAnggota.count({
      where,
    });
  }
}
