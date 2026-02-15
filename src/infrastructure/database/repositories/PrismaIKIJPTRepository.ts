import { PrismaClient } from '@prisma/client';
import {
  IIKIJPTRepository,
  CreateIKIJPTDTO,
  UpdateIKIJPTDTO,
  IKIJPTFilters,
} from '@/core/repositories/IIKIJPTRepository';
import { IKIJPT } from '@/core/entities/IKIJPT';

export class PrismaIKIJPTRepository implements IIKIJPTRepository {
  constructor(private prisma: PrismaClient) {}

  private toDomain(data: any): IKIJPT {
    return new IKIJPT({
      id: data.id,
      rkJptId: data.rkJptId,
      timId: data.timId ?? undefined,
      organizationId: data.organizationId,
      periodeId: data.periodeId,
      code: data.code,
      name: data.name,
      description: data.description ?? undefined,
      target: Number(data.target),
      sortOrder: data.sortOrder,
      createdAt: data.createdAt,
      updatedAt: data.updatedAt,
      deletedAt: data.deletedAt ?? undefined,
    });
  }

  async create(data: CreateIKIJPTDTO): Promise<IKIJPT> {
    const result = await this.prisma.iKIJPT.create({
      data: {
        rkJptId: data.rkJptId,
        timId: data.timId,
        organizationId: data.organizationId,
        periodeId: data.periodeId,
        code: data.code,
        name: data.name,
        description: data.description,
        target: data.target,
        sortOrder: data.sortOrder,
      },
    });
    return this.toDomain(result);
  }

  async findById(id: string): Promise<IKIJPT | null> {
    const result = await this.prisma.iKIJPT.findUnique({ where: { id } });
    return result ? this.toDomain(result) : null;
  }

  async findAll(filters: IKIJPTFilters): Promise<IKIJPT[]> {
    const where: any = {};

    if (filters.rkJptId) {
      where.rkJptId = filters.rkJptId;
    }
    if (filters.organizationId) {
      where.organizationId = filters.organizationId;
    }
    if (filters.periodeId) {
      where.periodeId = filters.periodeId;
    }
    if (!filters.includeDeleted) {
      where.deletedAt = null;
    }

    const results = await this.prisma.iKIJPT.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });
    return results.map((r) => this.toDomain(r));
  }

  async update(id: string, data: UpdateIKIJPTDTO): Promise<IKIJPT> {
    const result = await this.prisma.iKIJPT.update({
      where: { id },
      data: {
        name: data.name,
        description: data.description,
        target: data.target,
        sortOrder: data.sortOrder,
      },
    });
    return this.toDomain(result);
  }

  async softDelete(id: string): Promise<void> {
    await this.prisma.iKIJPT.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  async restore(id: string): Promise<IKIJPT> {
    const result = await this.prisma.iKIJPT.update({
      where: { id },
      data: { deletedAt: null },
    });
    return this.toDomain(result);
  }

  async codeExists(rkJptId: string, code: string, excludeId?: string): Promise<boolean> {
    const where: any = {
      rkJptId,
      code,
      deletedAt: null,
    };
    if (excludeId) {
      where.id = { not: excludeId };
    }
    const count = await this.prisma.iKIJPT.count({ where });
    return count > 0;
  }

  async count(filters: IKIJPTFilters): Promise<number> {
    const where: any = {};

    if (filters.rkJptId) {
      where.rkJptId = filters.rkJptId;
    }
    if (filters.organizationId) {
      where.organizationId = filters.organizationId;
    }
    if (filters.periodeId) {
      where.periodeId = filters.periodeId;
    }
    if (!filters.includeDeleted) {
      where.deletedAt = null;
    }

    return this.prisma.iKIJPT.count({ where });
  }
}
