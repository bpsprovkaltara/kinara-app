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
      proyek: data.proyek ?? undefined,
      pegawai: data.pegawai ?? undefined,
      _count: data._count ?? undefined,
    });
  }

  async create(data: CreateRKAnggotaDTO): Promise<RKAnggota> {
    const code = data.code || (await this.generateNextCode(data.proyekId));

    const result = await this.prisma.rKAnggota.create({
      data: {
        proyekId: data.proyekId,
        pegawaiId: data.pegawaiId,
        code,
        name: data.name,
        description: data.description,
        status: (data.status || 'DRAFT') as RKStatus,
        sortOrder: data.sortOrder,
      },
      include: {
        proyek: {
          select: { id: true, code: true, name: true },
        },
        pegawai: {
          select: { id: true, namaLengkap: true, nip: true },
        },
        _count: { select: { taskItems: true } },
      },
    });

    return this.toDomain(result);
  }

  async findById(id: string): Promise<RKAnggota | null> {
    const result = await this.prisma.rKAnggota.findUnique({
      where: { id },
      include: {
        proyek: {
          select: { id: true, code: true, name: true },
        },
        pegawai: {
          select: { id: true, namaLengkap: true, nip: true },
        },
        _count: { select: { taskItems: true } },
      },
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

    const page = filters.page || 1;
    const limit = filters.limit || 20;

    const results = await this.prisma.rKAnggota.findMany({
      where,
      orderBy: {
        createdAt: 'desc',
      },
      skip: (page - 1) * limit,
      take: limit,
      include: {
        proyek: {
          select: { id: true, code: true, name: true },
        },
        pegawai: {
          select: { id: true, namaLengkap: true, nip: true },
        },
        _count: { select: { taskItems: true } },
      },
    });

    return results.map((r) => this.toDomain(r));
  }

  async update(id: string, data: UpdateRKAnggotaDTO): Promise<RKAnggota> {
    const updateData: any = {};

    if (data.code !== undefined) updateData.code = data.code;
    if (data.name !== undefined) updateData.name = data.name;
    if (data.description !== undefined) updateData.description = data.description;
    if (data.status !== undefined) updateData.status = data.status as RKStatus;
    if (data.sortOrder !== undefined) updateData.sortOrder = data.sortOrder;

    const result = await this.prisma.rKAnggota.update({
      where: { id },
      data: updateData,
      include: {
        proyek: {
          select: { id: true, code: true, name: true },
        },
        pegawai: {
          select: { id: true, namaLengkap: true, nip: true },
        },
        _count: { select: { taskItems: true } },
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

  async codeExists(proyekId: string, code: string, excludeId?: string): Promise<boolean> {
    const where: any = { proyekId, code, deletedAt: null };
    if (excludeId) where.id = { not: excludeId };
    const count = await this.prisma.rKAnggota.count({ where });
    return count > 0;
  }

  async generateNextCode(proyekId: string): Promise<string> {
    const prefix = 'RKA';

    const existing = await this.prisma.rKAnggota.findMany({
      where: {
        proyekId,
        deletedAt: null,
        code: { startsWith: prefix + '-' },
      },
      select: { code: true },
      orderBy: { code: 'desc' },
    });

    let maxNumber = 0;
    for (const record of existing) {
      const match = record.code.match(/^RKA-(\d+)$/);
      if (match) {
        const num = parseInt(match[1], 10);
        if (num > maxNumber) maxNumber = num;
      }
    }

    const nextNumber = maxNumber + 1;
    return `${prefix}-${nextNumber.toString().padStart(2, '0')}`;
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
