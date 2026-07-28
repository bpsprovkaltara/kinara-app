/**
 * Modul: Repository: PrismaPeriodeKinerjaRepository
 * Tanggung jawab: Implementasi Prisma untuk Periode Kinerja Repository; filter soft delete.
 */

import { PrismaClient, PeriodeStatus, JenisPeriode } from '@/infrastructure/database/prisma/generated-client';
import {
  IPeriodeKinerjaRepository,
  CreatePeriodeKinerjaDTO,
  UpdatePeriodeKinerjaDTO,
  PeriodeKinerjaFilters,
} from '@/core/repositories/IPeriodeKinerjaRepository';
import { PeriodeKinerja } from '@/core/entities/PeriodeKinerja';

export class PrismaPeriodeKinerjaRepository implements IPeriodeKinerjaRepository {
  constructor(private prisma: PrismaClient) {}

  private toDomain(data: any): PeriodeKinerja {
    return new PeriodeKinerja({
      id: data.id,
      name: data.name,
      year: data.year,
      jenis: data.jenis,
      startDate: data.startDate,
      endDate: data.endDate,
      status: data.status,
      isActive: data.isActive,
      createdAt: data.createdAt,
      updatedAt: data.updatedAt,
      deletedAt: data.deletedAt ?? undefined,
      createdById: data.createdById ?? undefined,
    });
  }

  async create(data: CreatePeriodeKinerjaDTO): Promise<PeriodeKinerja> {
    const result = await this.prisma.periodeKinerja.create({
      data: {
        name: data.name,
        year: data.year,
        jenis: data.jenis || 'TAHUNAN',
        startDate: data.startDate,
        endDate: data.endDate,
        createdById: data.createdById,
        status: 'DRAFT',
        isActive: false,
      },
    });
    return this.toDomain(result);
  }

  /** Soft-delete: jangan kembalikan baris yang sudah dihapus. */
  async findById(id: string): Promise<PeriodeKinerja | null> {
    const result = await this.prisma.periodeKinerja.findFirst({
      where: { id, deletedAt: null },
    });
    return result ? this.toDomain(result) : null;
  }

  async findActive(): Promise<PeriodeKinerja | null> {
    const result = await this.prisma.periodeKinerja.findFirst({
      where: { isActive: true, deletedAt: null },
    });
    return result ? this.toDomain(result) : null;
  }

  async findByYear(year: number): Promise<PeriodeKinerja | null> {
    const result = await this.prisma.periodeKinerja.findFirst({
      where: { year, deletedAt: null },
    });
    return result ? this.toDomain(result) : null;
  }

  async findAll(filters?: PeriodeKinerjaFilters): Promise<PeriodeKinerja[]> {
    const where: any = { deletedAt: null };

    if (filters?.year) where.year = filters.year;
    if (filters?.status) where.status = filters.status;
    if (filters?.isActive !== undefined) where.isActive = filters.isActive;

    const page = filters?.page || 1;
    const limit = filters?.limit || 20;

    const results = await this.prisma.periodeKinerja.findMany({
      where,
      orderBy: [{ isActive: 'desc' }, { year: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
    });

    return results.map((r) => this.toDomain(r));
  }

  async update(id: string, data: UpdatePeriodeKinerjaDTO): Promise<PeriodeKinerja> {
    const result = await this.prisma.periodeKinerja.update({
      where: { id },
      data: {
        name: data.name,
        startDate: data.startDate,
        endDate: data.endDate,
        status: data.status as PeriodeStatus,
        isActive: data.isActive,
      },
    });
    return this.toDomain(result);
  }

  async activate(id: string): Promise<PeriodeKinerja> {
    return await this.prisma.$transaction(async (tx) => {
      await tx.periodeKinerja.updateMany({
        where: { isActive: true },
        data: { isActive: false },
      });

      const result = await tx.periodeKinerja.update({
        where: { id },
        data: { isActive: true, status: 'AKTIF' },
      });

      return this.toDomain(result);
    });
  }

  async deactivate(id: string): Promise<PeriodeKinerja> {
    const result = await this.prisma.periodeKinerja.update({
      where: { id },
      data: { isActive: false },
    });
    return this.toDomain(result);
  }

  async changeStatus(id: string, status: PeriodeStatus): Promise<PeriodeKinerja> {
    const result = await this.prisma.periodeKinerja.update({
      where: { id },
      data: { status },
    });
    return this.toDomain(result);
  }

  async softDelete(id: string): Promise<void> {
    await this.prisma.periodeKinerja.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  async yearExists(year: number, excludeId?: string): Promise<boolean> {
    const where: any = { year, deletedAt: null };
    if (excludeId) where.id = { not: excludeId };
    const count = await this.prisma.periodeKinerja.count({ where });
    return count > 0;
  }

  async count(filters?: PeriodeKinerjaFilters): Promise<number> {
    const where: any = { deletedAt: null };
    if (filters?.year) where.year = filters.year;
    if (filters?.status) where.status = filters.status;
    if (filters?.isActive !== undefined) where.isActive = filters.isActive;

    return this.prisma.periodeKinerja.count({ where });
  }
}
