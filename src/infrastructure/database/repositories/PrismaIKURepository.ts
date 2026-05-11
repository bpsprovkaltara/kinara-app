/**
 * Prisma Implementation: IKURepository
 *
 * Implements the IIKURepository interface using Prisma.
 */

import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import {
  IIKURepository,
  CreateIKUDTO,
  UpdateIKUDTO,
  IKUFilters,
} from '@/core/repositories/IIKURepository';
import { IKU } from '@/core/entities/IKU';

export class PrismaIKURepository implements IIKURepository {
  constructor(private prisma: PrismaClient) {}

  private toDomain(data: any): IKU {
    return new IKU({
      id: data.id,
      periodeId: data.periodeId,
      timId: data.timId ?? undefined,
      code: data.code,
      name: data.name,
      description: data.description ?? undefined,
      target: Number(data.target),
      sortOrder: data.sortOrder,
      createdAt: data.createdAt,
      updatedAt: data.updatedAt,
      deletedAt: data.deletedAt ?? undefined,
      tim: data.tim ?? undefined,
      _count: data._count ?? undefined,
    });
  }

  async create(data: CreateIKUDTO): Promise<IKU> {
    const code = data.code || (await this.generateNextCode(data.periodeId));

    const result = await this.prisma.iKU.create({
      data: {
        periodeId: data.periodeId,
        timId: data.timId,
        code,
        name: data.name,
        description: data.description,
        target: data.target,
        sortOrder: data.sortOrder ?? 65535,
      },
    });
    return this.toDomain(result);
  }

  async findById(id: string): Promise<IKU | null> {
    const result = await this.prisma.iKU.findUnique({
      where: { id },
      include: {
        tim: {
          select: { id: true, name: true },
          where: { deletedAt: null },
        },
        _count: { select: { rkKetua: true } },
      },
    });
    return result ? this.toDomain(result) : null;
  }

  async findAll(filters?: IKUFilters): Promise<IKU[]> {
    const where: any = {};

    if (filters?.periodeId) {
      where.periodeId = filters.periodeId;
    }
    if (filters?.timId) {
      where.timId = filters.timId;
    }
    if (!filters?.includeDeleted) {
      where.deletedAt = null;
    }
    if (filters?.search) {
      where.OR = [
        { name: { contains: filters.search, mode: 'insensitive' } },
        { code: { contains: filters.search, mode: 'insensitive' } },
        { description: { contains: filters.search, mode: 'insensitive' } },
      ];
    }

    const page = filters?.page || 1;
    const limit = filters?.limit || 20;

    const results = await this.prisma.iKU.findMany({
      where,
      orderBy: { sortOrder: 'asc' },
      skip: (page - 1) * limit,
      take: limit,
      include: {
        tim: {
          select: { id: true, name: true },
          where: { deletedAt: null },
        },
        _count: { select: { rkKetua: true } },
      },
    });

    return results.map((r) => this.toDomain(r));
  }

  async update(id: string, data: UpdateIKUDTO): Promise<IKU> {
    const updateData: any = {};

    if (data.timId !== undefined) updateData.timId = data.timId;
    if (data.code !== undefined) updateData.code = data.code;
    if (data.name !== undefined) updateData.name = data.name;
    if (data.description !== undefined) updateData.description = data.description;
    if (data.target !== undefined) updateData.target = data.target;
    if (data.sortOrder !== undefined) updateData.sortOrder = data.sortOrder;

    const result = await this.prisma.iKU.update({
      where: { id },
      data: updateData,
      include: {
        tim: {
          select: { id: true, name: true },
          where: { deletedAt: null },
        },
        _count: { select: { rkKetua: true } },
      },
    });

    return this.toDomain(result);
  }

  async softDelete(id: string): Promise<void> {
    await this.prisma.iKU.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  async restore(id: string): Promise<IKU> {
    const result = await this.prisma.iKU.update({
      where: { id },
      data: { deletedAt: null },
    });
    return this.toDomain(result);
  }

  async codeExists(
    periodeId: string,
    code: string,
    excludeId?: string
  ): Promise<boolean> {
    const where: any = {
      periodeId,
      code,
      deletedAt: null,
    };
    if (excludeId) {
      where.id = { not: excludeId };
    }
    const count = await this.prisma.iKU.count({ where });
    return count > 0;
  }

  async generateNextCode(periodeId: string): Promise<string> {
    const prefix = 'IKU';

    const existing = await this.prisma.iKU.findMany({
      where: {
        periodeId,
        deletedAt: null,
        code: { startsWith: prefix + '-' },
      },
      select: { code: true },
      orderBy: { code: 'desc' },
    });

    let maxNumber = 0;
    for (const record of existing) {
      const match = record.code.match(/^IKU-(\d+)$/);
      if (match) {
        const num = parseInt(match[1], 10);
        if (num > maxNumber) maxNumber = num;
      }
    }

    const nextNumber = maxNumber + 1;
    return `${prefix}-${nextNumber.toString().padStart(2, '0')}`;
  }

  async count(filters?: IKUFilters): Promise<number> {
    const where: any = {};

    if (filters?.periodeId) {
      where.periodeId = filters.periodeId;
    }
    if (filters?.timId) {
      where.timId = filters.timId;
    }
    if (!filters?.includeDeleted) {
      where.deletedAt = null;
    }
    if (filters?.search) {
      where.OR = [
        { name: { contains: filters.search, mode: 'insensitive' } },
        { code: { contains: filters.search, mode: 'insensitive' } },
      ];
    }

    return this.prisma.iKU.count({ where });
  }
}
