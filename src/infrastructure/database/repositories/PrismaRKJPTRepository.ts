import { PrismaClient } from '@prisma/client';
import {
  IRKJPTRepository,
  CreateRKJPTDTO,
  UpdateRKJPTDTO,
  RKJPTFilters,
} from '@/core/repositories/IRKJPTRepository';
import { RKJPT } from '@/core/entities/RKJPT';

export class PrismaRKJPTRepository implements IRKJPTRepository {
  constructor(private prisma: PrismaClient) {}

  private toDomain(data: any): RKJPT {
    return new RKJPT({
      id: data.id,
      pegawaiId: data.pegawaiId,
      organizationId: data.organizationId,
      periodeId: data.periodeId,
      unitKerjaId: data.unitKerjaId,
      code: data.code,
      name: data.name,
      description: data.description,
      sortOrder: data.sortOrder,
      createdAt: data.createdAt,
      updatedAt: data.updatedAt,
      deletedAt: data.deletedAt,
    });
  }

  async create(data: CreateRKJPTDTO): Promise<RKJPT> {
    const result = await this.prisma.rKJPT.create({
      data: {
        pegawaiId: data.pegawaiId,
        organizationId: data.organizationId,
        periodeId: data.periodeId,
        unitKerjaId: data.unitKerjaId,
        code: data.code,
        name: data.name,
        description: data.description,
        sortOrder: data.sortOrder,
      },
    });

    return this.toDomain(result);
  }

  async findById(id: string): Promise<RKJPT | null> {
    const result = await this.prisma.rKJPT.findUnique({
      where: { id },
    });

    return result ? this.toDomain(result) : null;
  }

  async findAll(filters: RKJPTFilters): Promise<RKJPT[]> {
    const where: any = {};

    if (filters.pegawaiId) {
      where.pegawaiId = filters.pegawaiId;
    }

    if (filters.organizationId) {
      where.organizationId = filters.organizationId;
    }

    if (filters.periodeId) {
      where.periodeId = filters.periodeId;
    }

    if (filters.unitKerjaId) {
      where.unitKerjaId = filters.unitKerjaId;
    }

    if (!filters.includeDeleted) {
      where.deletedAt = null;
    }

    const results = await this.prisma.rKJPT.findMany({
      where,
      orderBy: {
        createdAt: 'desc',
      },
    });

    return results.map((r) => this.toDomain(r));
  }

  async update(id: string, data: UpdateRKJPTDTO): Promise<RKJPT> {
    const result = await this.prisma.rKJPT.update({
      where: { id },
      data: {
        name: data.name,
        description: data.description,
        sortOrder: data.sortOrder,
      },
    });

    return this.toDomain(result);
  }

  async softDelete(id: string): Promise<void> {
    await this.prisma.rKJPT.update({
      where: { id },
      data: {
        deletedAt: new Date(),
      },
    });
  }

  async restore(id: string): Promise<RKJPT> {
    const result = await this.prisma.rKJPT.update({
      where: { id },
      data: {
        deletedAt: null,
      },
    });

    return this.toDomain(result);
  }

  async codeExists(pegawaiId: string, periodeId: string, code: string, excludeId?: string): Promise<boolean> {
    const where: any = {
      pegawaiId,
      periodeId,
      code,
      deletedAt: null,
    };

    if (excludeId) {
      where.id = {
        not: excludeId,
      };
    }

    const count = await this.prisma.rKJPT.count({
      where,
    });

    return count > 0;
  }

  async count(filters: RKJPTFilters): Promise<number> {
    const where: any = {};

    if (filters.pegawaiId) {
      where.pegawaiId = filters.pegawaiId;
    }

    if (filters.organizationId) {
      where.organizationId = filters.organizationId;
    }

    if (filters.periodeId) {
      where.periodeId = filters.periodeId;
    }

    if (filters.unitKerjaId) {
      where.unitKerjaId = filters.unitKerjaId;
    }

    if (!filters.includeDeleted) {
      where.deletedAt = null;
    }

    return this.prisma.rKJPT.count({
      where,
    });
  }
}
