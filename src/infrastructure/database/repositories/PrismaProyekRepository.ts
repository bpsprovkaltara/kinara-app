/**
 * Modul: Repository: PrismaProyekRepository
 * Tanggung jawab: Implementasi Prisma untuk Proyek Repository; filter soft delete.
 */

import { PrismaClient, StatusProyek } from '@/infrastructure/database/prisma/generated-client';
import {
  IProyekRepository,
  CreateProyekDTO,
  UpdateProyekDTO,
  ProyekFilters,
} from '@/core/repositories/IProyekRepository';
import { Proyek } from '@/core/entities/Proyek';

const proyekInclude = {
  rkKetua: {
    select: {
      id: true,
      code: true,
      name: true,
      tim: { select: { id: true, name: true } },
    },
  },
  pics: {
    include: {
      pegawai: {
        select: { id: true, namaLengkap: true, jabatan: true },
      },
    },
    orderBy: [{ isPrimary: 'desc' as const }, { createdAt: 'asc' as const }],
  },
  _count: { select: { rkAnggota: true } },
};

export class PrismaProyekRepository implements IProyekRepository {
  constructor(private prisma: PrismaClient) {}

  private primaryPicId(data: { pics?: { pegawaiId: string; isPrimary: boolean }[] }): string {
    const primary = data.pics?.find((p) => p.isPrimary) ?? data.pics?.[0];
    return primary?.pegawaiId ?? '';
  }

  private toDomain(data: any): Proyek {
    const domain = new Proyek({
      id: data.id,
      rkKetuaId: data.rkKetuaId,
      picId: this.primaryPicId(data),
      code: data.code,
      name: data.name,
      description: data.description,
      status: data.status,
      startDate: data.startDate,
      endDate: data.endDate,
      sortOrder: data.sortOrder,
      createdAt: data.createdAt,
      updatedAt: data.updatedAt,
      deletedAt: data.deletedAt,
    });
    if (data.rkKetua) (domain as any).rkKetua = data.rkKetua;
    const primaryPic = data.pics?.find((p: any) => p.isPrimary) ?? data.pics?.[0];
    if (primaryPic?.pegawai) (domain as any).pic = primaryPic.pegawai;
    if (data._count) (domain as any)._count = data._count;
    if (data.pics) (domain as any).pics = data.pics;
    return domain;
  }

  async create(data: CreateProyekDTO): Promise<Proyek> {
    const code = data.code || (await this.generateNextCode(data.rkKetuaId));

    const result = await this.prisma.$transaction(async (tx) => {
      const proyek = await tx.proyek.create({
        data: {
          rkKetuaId: data.rkKetuaId,
          code,
          name: data.name,
          description: data.description,
          status: (data.status || 'DRAFT') as StatusProyek,
          startDate: data.startDate,
          endDate: data.endDate,
          sortOrder: data.sortOrder,
        },
      });
      await tx.proyekPIC.create({
        data: {
          proyekId: proyek.id,
          pegawaiId: data.picId,
          isPrimary: true,
        },
      });
      return tx.proyek.findUniqueOrThrow({
        where: { id: proyek.id },
        include: proyekInclude,
      });
    });
    return this.toDomain(result);
  }

  async findById(id: string): Promise<Proyek | null> {
    const result = await this.prisma.proyek.findUnique({
      where: { id },
      include: proyekInclude,
    });
    return result ? this.toDomain(result) : null;
  }

  async findAll(filters: ProyekFilters): Promise<Proyek[]> {
    const where: any = {};
    if (filters.rkKetuaId) where.rkKetuaId = filters.rkKetuaId;
    if (filters.picId) {
      where.pics = { some: { pegawaiId: filters.picId } };
    }
    if (filters.status) where.status = filters.status;
    if (!filters.includeDeleted) where.deletedAt = null;

    const page = filters.page || 1;
    const limit = filters.limit || 20;

    const results = await this.prisma.proyek.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      include: proyekInclude,
    });
    return results.map((r) => this.toDomain(r));
  }

  async update(id: string, data: UpdateProyekDTO): Promise<Proyek> {
    const result = await this.prisma.$transaction(async (tx) => {
      const updateData: any = {};
      if (data.code !== undefined) updateData.code = data.code;
      if (data.name !== undefined) updateData.name = data.name;
      if (data.description !== undefined) updateData.description = data.description;
      if (data.status !== undefined) updateData.status = data.status as StatusProyek;
      if (data.startDate !== undefined) updateData.startDate = data.startDate;
      if (data.endDate !== undefined) updateData.endDate = data.endDate;
      if (data.sortOrder !== undefined) updateData.sortOrder = data.sortOrder;

      await tx.proyek.update({ where: { id }, data: updateData });

      if (data.picId !== undefined) {
        await tx.proyekPIC.updateMany({
          where: { proyekId: id },
          data: { isPrimary: false },
        });
        await tx.proyekPIC.upsert({
          where: { proyekId_pegawaiId: { proyekId: id, pegawaiId: data.picId } },
          create: { proyekId: id, pegawaiId: data.picId, isPrimary: true },
          update: { isPrimary: true },
        });
      }

      return tx.proyek.findUniqueOrThrow({
        where: { id },
        include: proyekInclude,
      });
    });
    return this.toDomain(result);
  }

  async softDelete(id: string): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.proyek.update({
        where: { id },
        data: { deletedAt: new Date() },
      }),
      this.prisma.rKAnggota.updateMany({
        where: { proyekId: id, deletedAt: null },
        data: { deletedAt: new Date() },
      }),
    ]);
  }

  async restore(id: string): Promise<Proyek> {
    const result = await this.prisma.proyek.update({
      where: { id },
      data: { deletedAt: null },
      include: proyekInclude,
    });
    return this.toDomain(result);
  }

  async codeExists(rkKetuaId: string, code: string, excludeId?: string): Promise<boolean> {
    const where: any = { rkKetuaId, code, deletedAt: null };
    if (excludeId) where.id = { not: excludeId };
    const count = await this.prisma.proyek.count({ where });
    return count > 0;
  }

  async generateNextCode(rkKetuaId: string): Promise<string> {
    const prefix = 'PRY';
    const [row] = await this.prisma.$queryRaw<Array<{ max_number: number | null }>>`
      SELECT MAX((substring(code FROM '^PRY-([0-9]+)$'))::int) AS max_number
      FROM proyek
      WHERE rk_ketua_id = ${rkKetuaId}
        AND deleted_at IS NULL
        AND code ~ '^PRY-[0-9]+$'
    `;
    const maxNumber = row?.max_number ?? 0;
    return `${prefix}-${(maxNumber + 1).toString().padStart(2, '0')}`;
  }

  async count(filters: ProyekFilters): Promise<number> {
    const where: any = {};
    if (filters.rkKetuaId) where.rkKetuaId = filters.rkKetuaId;
    if (filters.picId) {
      where.pics = { some: { pegawaiId: filters.picId } };
    }
    if (!filters.includeDeleted) where.deletedAt = null;
    return this.prisma.proyek.count({ where });
  }
}
