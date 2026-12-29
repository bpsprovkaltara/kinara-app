/**
 * Prisma Implementation: UnitKerjaRepository
 *
 * Implements the IUnitKerjaRepository interface using Prisma.
 *
 * Versi V2: tambah findTurunan untuk hierarki satker lintas unit.
 */

import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import {
  IUnitKerjaRepository,
  CreateUnitKerjaDTO,
  UpdateUnitKerjaDTO,
  UnitKerjaFilters,
} from '@/core/repositories/IUnitKerjaRepository';
import { UnitKerja } from '@/core/entities/UnitKerja';

export class PrismaUnitKerjaRepository implements IUnitKerjaRepository {
  constructor(private prisma: PrismaClient) {}

  private toDomain(data: any): UnitKerja {
    return new UnitKerja({
      id: data.id,
      name: data.name,
      code: data.code,
      kepalaId: data.kepalaId ?? undefined,
      sortOrder: data.sortOrder,
      slug: data.slug ?? undefined,
      logo: data.logo ?? undefined,
      address: data.address ?? undefined,
      phone: data.phone ?? undefined,
      email: data.email ?? undefined,
      timezone: data.timezone ?? undefined,
      createdAt: data.createdAt,
      updatedAt: data.updatedAt,
      deletedAt: data.deletedAt ?? undefined,
      createdById: data.createdById ?? undefined,
      jenisSatker: data.jenisSatker ?? undefined,
      indukId: data.indukId ?? undefined,
    });
  }

  async create(data: CreateUnitKerjaDTO): Promise<UnitKerja> {
    const unitKerja = await this.prisma.unitKerja.create({
      data: {
        name: data.name,
        code: data.code,
        kepalaId: data.kepalaId,
        sortOrder: data.sortOrder || 65535,
        slug: data.slug,
        logo: data.logo,
        address: data.address,
        phone: data.phone,
        email: data.email,
        timezone: data.timezone,
        createdById: data.createdById,
        jenisSatker: data.jenisSatker,
        indukId: data.indukId,
      },
    });

    return this.toDomain(unitKerja);
  }

  /** Soft-delete: jangan kembalikan baris yang sudah dihapus. */
  async findById(id: string): Promise<UnitKerja | null> {
    const unitKerja = await this.prisma.unitKerja.findFirst({
      where: { id, deletedAt: null },
    });

    return unitKerja ? this.toDomain(unitKerja) : null;
  }

  async findAll(filters: UnitKerjaFilters): Promise<UnitKerja[]> {
    const where: any = {};

    if (filters.name) {
      where.name = { contains: filters.name, mode: 'insensitive' };
    }

    if (filters.code) {
      where.code = { contains: filters.code, mode: 'insensitive' };
    }

    if (filters.indukId !== undefined) {
      where.indukId = filters.indukId;
    }

    if (!filters.includeDeleted) {
      where.deletedAt = null;
    }

    const page = filters.page || 1;
    const limit = filters.limit || 20;

    const data = await this.prisma.unitKerja.findMany({
      where,
      orderBy: [{ sortOrder: 'asc' }, { code: 'asc' }],
      skip: (page - 1) * limit,
      take: limit,
    });

    return data.map((d) => this.toDomain(d));
  }

  async update(id: string, data: UpdateUnitKerjaDTO): Promise<UnitKerja> {
    const updateData: any = {};

    if (data.name !== undefined) updateData.name = data.name;
    if (data.code !== undefined) updateData.code = data.code;
    if (data.sortOrder !== undefined) updateData.sortOrder = data.sortOrder;
    if (data.kepalaId !== undefined) updateData.kepalaId = data.kepalaId;
    if (data.slug !== undefined) updateData.slug = data.slug;
    if (data.logo !== undefined) updateData.logo = data.logo;
    if (data.address !== undefined) updateData.address = data.address;
    if (data.phone !== undefined) updateData.phone = data.phone;
    if (data.email !== undefined) updateData.email = data.email;
    if (data.timezone !== undefined) updateData.timezone = data.timezone;
    if (data.indukId !== undefined) updateData.indukId = data.indukId;

    const unitKerja = await this.prisma.unitKerja.update({
      where: { id },
      data: updateData,
    });

    return this.toDomain(unitKerja);
  }

  async softDelete(id: string): Promise<void> {
    await this.prisma.unitKerja.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  async restore(id: string): Promise<UnitKerja> {
    const unitKerja = await this.prisma.unitKerja.update({
      where: { id },
      data: { deletedAt: null },
    });

    return this.toDomain(unitKerja);
  }

  async codeExists(code: string, excludeId?: string): Promise<boolean> {
    const where: any = {
      code,
      deletedAt: null,
    };

    if (excludeId) {
      where.id = { not: excludeId };
    }

    const count = await this.prisma.unitKerja.count({ where });
    return count > 0;
  }

  async count(filters: UnitKerjaFilters): Promise<number> {
    const where: any = {};

    if (filters.name) {
      where.name = { contains: filters.name, mode: 'insensitive' };
    }

    if (!filters.includeDeleted) {
      where.deletedAt = null;
    }

    return this.prisma.unitKerja.count({ where });
  }

  /** Ambil semua satker turunan langsung (Kab/Kota) dari indukId (Prov) */
  async findTurunan(indukId: string): Promise<UnitKerja[]> {
    const data = await this.prisma.unitKerja.findMany({
      where: { indukId, deletedAt: null },
      orderBy: [{ sortOrder: 'asc' }, { code: 'asc' }],
    });
    return data.map((d) => this.toDomain(d));
  }
}
