import { PrismaClient, RKStatus } from '@prisma/client';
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
      ikiJptId: data.ikiJptId,
      timId: data.timId,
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

  async create(data: CreateRKKetuaDTO): Promise<RKKetua> {
    const result = await this.prisma.rKKetua.create({
      data: {
        ikiJptId: data.ikiJptId,
        timId: data.timId,
        code: data.code,
        name: data.name,
        description: data.description,
        status: (data.status || 'DRAFT') as RKStatus,
        sortOrder: data.sortOrder,
      },
    });
    return this.toDomain(result);
  }

  async findById(id: string): Promise<RKKetua | null> {
    const result = await this.prisma.rKKetua.findUnique({ where: { id } });
    return result ? this.toDomain(result) : null;
  }

  async findAll(filters: RKKetuaFilters): Promise<RKKetua[]> {
    const where: any = {};
    if (filters.ikiJptId) where.ikiJptId = filters.ikiJptId;
    if (filters.timId) where.timId = filters.timId;
    if (!filters.includeDeleted) where.deletedAt = null;

    const results = await this.prisma.rKKetua.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });
    return results.map((r) => this.toDomain(r));
  }

  async update(id: string, data: UpdateRKKetuaDTO): Promise<RKKetua> {
    const result = await this.prisma.rKKetua.update({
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

  async codeExists(ikiJptId: string, code: string, excludeId?: string): Promise<boolean> {
    const where: any = { ikiJptId, code, deletedAt: null };
    if (excludeId) where.id = { not: excludeId };
    const count = await this.prisma.rKKetua.count({ where });
    return count > 0;
  }

  async count(filters: RKKetuaFilters): Promise<number> {
    const where: any = {};
    if (filters.ikiJptId) where.ikiJptId = filters.ikiJptId;
    if (filters.timId) where.timId = filters.timId;
    if (!filters.includeDeleted) where.deletedAt = null;
    return this.prisma.rKKetua.count({ where });
  }
}
