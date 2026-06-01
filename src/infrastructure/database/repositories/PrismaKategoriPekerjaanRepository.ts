/**
 * Modul: Repository: PrismaKategoriPekerjaanRepository
 * Tanggung jawab: Implementasi Prisma untuk Kategori Pekerjaan Repository; filter soft delete.
 */

import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import {
  IKategoriPekerjaanRepository,
  KategoriPekerjaanFilters,
} from '@/core/repositories/IKategoriPekerjaanRepository';
import { KategoriPekerjaan } from '@/core/entities/KategoriPekerjaan';

export class PrismaKategoriPekerjaanRepository implements IKategoriPekerjaanRepository {
  constructor(private prisma: PrismaClient) {}

  private toDomain(row: any): KategoriPekerjaan {
    return new KategoriPekerjaan({
      id: row.id,
      kode: row.kode,
      nama: row.nama,
      deskripsi: row.deskripsi,
      defaultJenisBukti: row.defaultJenisBukti,
      wajibFile: row.wajibFile,
      wajibLink: row.wajibLink,
      minLampiran: row.minLampiran,
      isActive: row.isActive,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      deletedAt: row.deletedAt,
    });
  }

  private buildWhere(filters?: KategoriPekerjaanFilters) {
    const where: any = {};
    if (!filters?.includeDeleted) where.deletedAt = null;
    if (filters?.isActive !== undefined) where.isActive = filters.isActive;
    if (filters?.search) {
      where.OR = [
        { nama: { contains: filters.search, mode: 'insensitive' } },
        { kode: { contains: filters.search, mode: 'insensitive' } },
      ];
    }
    return where;
  }

  async findAll(filters?: KategoriPekerjaanFilters): Promise<KategoriPekerjaan[]> {
    const rows = await this.prisma.kategoriPekerjaan.findMany({
      where: this.buildWhere(filters),
      orderBy: { kode: 'asc' },
    });
    return rows.map((r) => this.toDomain(r));
  }

  async findById(id: string): Promise<KategoriPekerjaan | null> {
    const row = await this.prisma.kategoriPekerjaan.findUnique({ where: { id } });
    return row && !row.deletedAt ? this.toDomain(row) : null;
  }

  async findByKode(kode: string): Promise<KategoriPekerjaan | null> {
    const row = await this.prisma.kategoriPekerjaan.findFirst({
      where: { kode, deletedAt: null },
    });
    return row ? this.toDomain(row) : null;
  }

  async count(filters?: KategoriPekerjaanFilters): Promise<number> {
    return this.prisma.kategoriPekerjaan.count({ where: this.buildWhere(filters) });
  }
}
