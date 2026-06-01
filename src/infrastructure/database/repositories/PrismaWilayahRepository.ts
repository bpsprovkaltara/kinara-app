/**
 * Modul: Repository: PrismaWilayahRepository
 * Tanggung jawab: Implementasi Prisma untuk Wilayah Repository; filter soft delete.
 */

import { PrismaClient, JenisWilayah } from '@/infrastructure/database/prisma/generated-client';
import {
  IWilayahRepository,
  CreateWilayahDTO,
  UpdateWilayahDTO,
  WilayahFilters,
} from '@/core/repositories/IWilayahRepository';
import { Wilayah } from '@/core/entities/Wilayah';

const includeShape = {
  parent: { select: { id: true, kodeBps: true, nama: true } },
  _count: { select: { children: true, unitKerja: true } },
} as const;

export class PrismaWilayahRepository implements IWilayahRepository {
  constructor(private prisma: PrismaClient) {}

  private toDomain(row: any): Wilayah {
    return new Wilayah({
      id: row.id,
      kipappWilayahId: row.kipappWilayahId,
      kodeBps: row.kodeBps,
      nama: row.nama,
      jenis: row.jenis,
      parentId: row.parentId,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      deletedAt: row.deletedAt,
      parent: row.parent,
      childrenCount: row._count?.children,
      unitKerjaCount: row._count?.unitKerja,
    });
  }

  private buildWhere(filters: WilayahFilters = {}) {
    const where: any = {};
    if (!filters.includeDeleted) where.deletedAt = null;
    if (filters.jenis) where.jenis = filters.jenis;
    if (filters.parentId) where.parentId = filters.parentId;
    if (filters.search) {
      where.OR = [
        { nama: { contains: filters.search, mode: 'insensitive' } },
        { kodeBps: { contains: filters.search, mode: 'insensitive' } },
      ];
    }
    return where;
  }

  async create(data: CreateWilayahDTO): Promise<Wilayah> {
    const row = await this.prisma.wilayah.create({
      data: {
        kipappWilayahId: data.kipappWilayahId,
        kodeBps: data.kodeBps,
        nama: data.nama,
        jenis: data.jenis as JenisWilayah,
        parentId: data.parentId ?? null,
      },
      include: includeShape,
    });
    return this.toDomain(row);
  }

  async findById(id: string): Promise<Wilayah | null> {
    const row = await this.prisma.wilayah.findUnique({ where: { id }, include: includeShape });
    return row && !row.deletedAt ? this.toDomain(row) : null;
  }

  async findAll(filters: WilayahFilters = {}): Promise<Wilayah[]> {
    const page = filters.page || 1;
    const limit = filters.limit || 100;
    const rows = await this.prisma.wilayah.findMany({
      where: this.buildWhere(filters),
      orderBy: [{ jenis: 'asc' }, { nama: 'asc' }],
      skip: (page - 1) * limit,
      take: limit,
      include: includeShape,
    });
    return rows.map((r) => this.toDomain(r));
  }

  async count(filters: WilayahFilters = {}): Promise<number> {
    return this.prisma.wilayah.count({ where: this.buildWhere(filters) });
  }

  async update(id: string, data: UpdateWilayahDTO): Promise<Wilayah> {
    const row = await this.prisma.wilayah.update({
      where: { id },
      data: {
        kipappWilayahId: data.kipappWilayahId,
        kodeBps: data.kodeBps,
        nama: data.nama,
        jenis: data.jenis as JenisWilayah | undefined,
        parentId: data.parentId,
      },
      include: includeShape,
    });
    return this.toDomain(row);
  }

  async softDelete(id: string): Promise<void> {
    await this.prisma.wilayah.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }
}
