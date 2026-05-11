import { PrismaClient, RKStatus } from '@/infrastructure/database/prisma/generated-client';
import {
  IRKKetuaRepository,
  CreateRKKetuaDTO,
  UpdateRKKetuaDTO,
  RKKetuaFilters,
} from '@/core/repositories/IRKKetuaRepository';
import { RKKetua } from '@/core/entities/RKKetua';

export class PrismaRKKetuaRepository implements IRKKetuaRepository {
  constructor(private prisma: PrismaClient) {}

  private toDomain(data: any): RKKetua {
    return new RKKetua({
      id: data.id,
      ikuId: data.ikuId,
      timId: data.timId,
      code: data.code,
      name: data.name,
      description: data.description,
      status: data.status,
      sortOrder: data.sortOrder,
      createdAt: data.createdAt,
      updatedAt: data.updatedAt,
      deletedAt: data.deletedAt,
      iku: data.iku ?? undefined,
      tim: data.tim ?? undefined,
      _count: data._count ?? undefined,
    });
  }

  async create(data: CreateRKKetuaDTO): Promise<RKKetua> {
    const code = data.code || (await this.generateNextCode(data.ikuId));

    const result = await this.prisma.rKKetua.create({
      data: {
        ikuId: data.ikuId,
        timId: data.timId,
        code,
        name: data.name,
        description: data.description,
        status: (data.status || 'DRAFT') as RKStatus,
        sortOrder: data.sortOrder,
      },
      include: {
        iku: { select: { id: true, code: true, name: true } },
        tim: {
          select: { id: true, name: true },
        },
        _count: { select: { proyek: true } },
      },
    });
    return this.toDomain(result);
  }

  async findById(id: string): Promise<RKKetua | null> {
    const result = await this.prisma.rKKetua.findUnique({
      where: { id },
      include: {
        iku: { select: { id: true, code: true, name: true } },
        tim: {
          select: { id: true, name: true },
        },
        _count: { select: { proyek: true } },
      },
    });
    return result ? this.toDomain(result) : null;
  }

  async findAll(filters: RKKetuaFilters): Promise<RKKetua[]> {
    const where: any = {};
    if (filters.ikuId) where.ikuId = filters.ikuId;
    if (filters.timId) where.timId = filters.timId;
    if (!filters.includeDeleted) where.deletedAt = null;

    const page = filters.page || 1;
    const limit = filters.limit || 20;

    const results = await this.prisma.rKKetua.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      include: {
        iku: { select: { id: true, code: true, name: true } },
        tim: {
          select: { id: true, name: true },
        },
        _count: { select: { proyek: true } },
      },
    });
    return results.map((r) => this.toDomain(r));
  }

  async update(id: string, data: UpdateRKKetuaDTO): Promise<RKKetua> {
    const updateData: any = {};

    if (data.code !== undefined) updateData.code = data.code;
    if (data.name !== undefined) updateData.name = data.name;
    if (data.description !== undefined) updateData.description = data.description;
    if (data.status !== undefined) updateData.status = data.status as RKStatus;
    if (data.sortOrder !== undefined) updateData.sortOrder = data.sortOrder;

    const result = await this.prisma.rKKetua.update({
      where: { id },
      data: updateData,
      include: {
        iku: { select: { id: true, code: true, name: true } },
        tim: {
          select: { id: true, name: true },
        },
        _count: { select: { proyek: true } },
      },
    });
    return this.toDomain(result);
  }

  async softDelete(id: string): Promise<void> {
    await this.prisma.rKKetua.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  async restore(id: string): Promise<RKKetua> {
    const result = await this.prisma.rKKetua.update({
      where: { id },
      data: { deletedAt: null },
    });
    return this.toDomain(result);
  }

  async codeExists(ikuId: string, code: string, excludeId?: string): Promise<boolean> {
    const where: any = { ikuId, code, deletedAt: null };
    if (excludeId) where.id = { not: excludeId };
    const count = await this.prisma.rKKetua.count({ where });
    return count > 0;
  }

  async generateNextCode(ikuId: string): Promise<string> {
    const prefix = 'RKK';

    const existing = await this.prisma.rKKetua.findMany({
      where: {
        ikuId,
        deletedAt: null,
        code: { startsWith: prefix + '-' },
      },
      select: { code: true },
      orderBy: { code: 'desc' },
    });

    let maxNumber = 0;
    for (const record of existing) {
      const match = record.code.match(/^RKK-(\d+)$/);
      if (match) {
        const num = parseInt(match[1], 10);
        if (num > maxNumber) maxNumber = num;
      }
    }

    const nextNumber = maxNumber + 1;
    return `${prefix}-${nextNumber.toString().padStart(2, '0')}`;
  }

  async count(filters: RKKetuaFilters): Promise<number> {
    const where: any = {};
    if (filters.ikuId) where.ikuId = filters.ikuId;
    if (filters.timId) where.timId = filters.timId;
    if (!filters.includeDeleted) where.deletedAt = null;
    return this.prisma.rKKetua.count({ where });
  }
}
