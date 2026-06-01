/**
 * Modul: Repository: PrismaSiklusPenugasanRepository
 * Tanggung jawab: Implementasi Prisma untuk Siklus Penugasan Repository; filter soft delete.
 */

import { PrismaClient, JenisSiklus, StatusSiklus } from '@/infrastructure/database/prisma/generated-client';
import {
  ISiklusPenugasanRepository,
  CreateSiklusDTO,
  SiklusFilters,
} from '@/core/repositories/ISiklusPenugasanRepository';
import { SiklusPenugasan } from '@/core/entities/SiklusPenugasan';

export class PrismaSiklusPenugasanRepository implements ISiklusPenugasanRepository {
  constructor(private prisma: PrismaClient) {}

  private toDomain(row: any): SiklusPenugasan {
    return new SiklusPenugasan({
      id: row.id,
      timId: row.timId,
      periodeKinerjaId: row.periodeKinerjaId,
      jenis: row.jenis,
      startDate: row.startDate,
      endDate: row.endDate,
      status: row.status,
      releaseDeadline: row.releaseDeadline,
      releasedAt: row.releasedAt,
      releasedById: row.releasedById,
      catatanPenutupan: row.catatanPenutupan,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      deletedAt: row.deletedAt,
      tim: row.tim ? { id: row.tim.id, name: row.tim.name } : undefined,
      aktivitasCount: row._count?.aktivitas,
    });
  }

  private buildWhere(filters?: SiklusFilters) {
    const where: any = {};
    if (!filters?.includeDeleted) where.deletedAt = null;
    if (filters?.timId) where.timId = filters.timId;
    if (filters?.jenis) where.jenis = filters.jenis as JenisSiklus;
    if (filters?.status) where.status = filters.status as StatusSiklus;
    if (filters?.periodeKinerjaId) where.periodeKinerjaId = filters.periodeKinerjaId;
    return where;
  }

  async create(data: CreateSiklusDTO): Promise<SiklusPenugasan> {
    const row = await this.prisma.siklusPenugasan.create({
      data: {
        timId: data.timId,
        periodeKinerjaId: data.periodeKinerjaId ?? null,
        jenis: data.jenis as JenisSiklus,
        startDate: data.startDate,
        endDate: data.endDate,
        releaseDeadline: data.releaseDeadline ?? null,
        status: 'DRAFT',
      },
      include: { tim: { select: { id: true, name: true } } },
    });
    return this.toDomain(row);
  }

  async findById(id: string): Promise<SiklusPenugasan | null> {
    const row = await this.prisma.siklusPenugasan.findUnique({
      where: { id },
      include: {
        tim: { select: { id: true, name: true } },
        _count: { select: { aktivitas: { where: { deletedAt: null } } } },
      },
    });
    return row && !row.deletedAt ? this.toDomain(row) : null;
  }

  async findAll(filters?: SiklusFilters): Promise<SiklusPenugasan[]> {
    const rows = await this.prisma.siklusPenugasan.findMany({
      where: this.buildWhere(filters),
      include: { tim: { select: { id: true, name: true } } },
      orderBy: { startDate: 'desc' },
    });
    return rows.map((r) => this.toDomain(r));
  }

  async findOpenByTim(timId: string, jenis: string, startDate: Date): Promise<SiklusPenugasan | null> {
    const row = await this.prisma.siklusPenugasan.findFirst({
      where: {
        timId,
        jenis: jenis as JenisSiklus,
        startDate,
        deletedAt: null,
      },
    });
    return row ? this.toDomain(row) : null;
  }

  async save(entity: SiklusPenugasan): Promise<SiklusPenugasan> {
    const j = entity.toJSON();
    const row = await this.prisma.siklusPenugasan.update({
      where: { id: entity.id },
      data: {
        status: j.status as StatusSiklus,
        releasedAt: j.releasedAt ? new Date(j.releasedAt) : null,
        releasedById: j.releasedById,
        catatanPenutupan: j.catatanPenutupan,
      },
      include: { tim: { select: { id: true, name: true } } },
    });
    return this.toDomain(row);
  }

  async count(filters?: SiklusFilters): Promise<number> {
    return this.prisma.siklusPenugasan.count({ where: this.buildWhere(filters) });
  }

  async findNextSiklus(timId: string, jenis: string, afterEndDate: Date): Promise<SiklusPenugasan | null> {
    const row = await this.prisma.siklusPenugasan.findFirst({
      where: {
        timId,
        jenis: jenis as JenisSiklus,
        startDate: { gt: afterEndDate },
        deletedAt: null,
        status: { in: ['DRAFT', 'DIRILIS', 'BERJALAN'] },
      },
      orderBy: { startDate: 'asc' },
    });
    return row ? this.toDomain(row) : null;
  }
}
