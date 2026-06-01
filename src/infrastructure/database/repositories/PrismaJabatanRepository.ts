/**
 * Modul: Repository: PrismaJabatanRepository
 * Tanggung jawab: Implementasi Prisma untuk Jabatan Repository; filter soft delete.
 */

import { PrismaClient, JenisJabatan, KategoriJabatan } from '@/infrastructure/database/prisma/generated-client';
import {
  IJabatanRepository,
  CreateJabatanDTO,
  UpdateJabatanDTO,
  JabatanFilters,
} from '@/core/repositories/IJabatanRepository';
import { Jabatan } from '@/core/entities/Jabatan';

export class PrismaJabatanRepository implements IJabatanRepository {
  constructor(private prisma: PrismaClient) {}

  private toDomain(row: any): Jabatan {
    return new Jabatan({
      id: row.id,
      kipappJabatanId: row.kipappJabatanId,
      nama: row.nama,
      jenisJabatan: row.jenisJabatan,
      kategori: row.kategori,
      rumpun: row.rumpun,
      jenjang: row.jenjang,
      kelasJabatan: row.kelasJabatan,
      eselon: row.eselon,
      isActive: row.isActive,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      deletedAt: row.deletedAt,
      pegawaiCount: row._count?.pegawai,
    });
  }

  private buildWhere(filters: JabatanFilters = {}) {
    const where: any = {};
    if (!filters.includeDeleted) where.deletedAt = null;
    if (filters.jenisJabatan) where.jenisJabatan = filters.jenisJabatan;
    if (filters.isActive !== undefined) where.isActive = filters.isActive;
    if (filters.search) {
      where.nama = { contains: filters.search, mode: 'insensitive' };
    }
    return where;
  }

  async create(data: CreateJabatanDTO): Promise<Jabatan> {
    const row = await this.prisma.jabatan.create({
      data: {
        kipappJabatanId: data.kipappJabatanId,
        nama: data.nama,
        jenisJabatan: data.jenisJabatan as JenisJabatan,
        kategori: data.kategori as KategoriJabatan | undefined,
        rumpun: data.rumpun,
        jenjang: data.jenjang,
        kelasJabatan: data.kelasJabatan,
        eselon: data.eselon,
        isActive: data.isActive ?? true,
      },
      include: { _count: { select: { pegawai: true } } },
    });
    return this.toDomain(row);
  }

  async findById(id: string): Promise<Jabatan | null> {
    const row = await this.prisma.jabatan.findUnique({
      where: { id },
      include: { _count: { select: { pegawai: true } } },
    });
    return row && !row.deletedAt ? this.toDomain(row) : null;
  }

  async findAll(filters: JabatanFilters = {}): Promise<Jabatan[]> {
    const page = filters.page || 1;
    const limit = filters.limit || 100;
    const rows = await this.prisma.jabatan.findMany({
      where: this.buildWhere(filters),
      orderBy: { nama: 'asc' },
      skip: (page - 1) * limit,
      take: limit,
      include: { _count: { select: { pegawai: true } } },
    });
    return rows.map((r) => this.toDomain(r));
  }

  async count(filters: JabatanFilters = {}): Promise<number> {
    return this.prisma.jabatan.count({ where: this.buildWhere(filters) });
  }

  async update(id: string, data: UpdateJabatanDTO): Promise<Jabatan> {
    const row = await this.prisma.jabatan.update({
      where: { id },
      data: {
        kipappJabatanId: data.kipappJabatanId,
        nama: data.nama,
        jenisJabatan: data.jenisJabatan as JenisJabatan | undefined,
        kategori: data.kategori as KategoriJabatan | null | undefined,
        rumpun: data.rumpun,
        jenjang: data.jenjang,
        kelasJabatan: data.kelasJabatan,
        eselon: data.eselon,
        isActive: data.isActive,
      },
      include: { _count: { select: { pegawai: true } } },
    });
    return this.toDomain(row);
  }

  async softDelete(id: string): Promise<void> {
    await this.prisma.jabatan.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }
}
