import { PrismaClient, StatusProyek } from '@/infrastructure/database/prisma/generated-client';
import {
  IProyekRepository,
  CreateProyekDTO,
  UpdateProyekDTO,
  ProyekFilters,
} from '@/core/repositories/IProyekRepository';
import { Proyek } from '@/core/entities/Proyek';

export class PrismaProyekRepository implements IProyekRepository {
  constructor(private prisma: PrismaClient) {}

  private toDomain(data: any): Proyek {
    const domain = new Proyek({
      id: data.id,
      rkKetuaId: data.rkKetuaId,
      picId: data.picId,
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
    if (data.pic) (domain as any).pic = data.pic;
    if (data._count) (domain as any)._count = data._count;
    return domain;
  }

  async create(data: CreateProyekDTO): Promise<Proyek> {
    const code = data.code || (await this.generateNextCode(data.rkKetuaId));

    const result = await this.prisma.proyek.create({
      data: {
        rkKetuaId: data.rkKetuaId,
        picId: data.picId,
        code,
        name: data.name,
        description: data.description,
        status: (data.status || 'DRAFT') as StatusProyek,
        startDate: data.startDate,
        endDate: data.endDate,
        sortOrder: data.sortOrder,
      },
    });
    return this.toDomain(result);
  }

  async findById(id: string): Promise<Proyek | null> {
    const result = await this.prisma.proyek.findUnique({ where: { id } });
    return result ? this.toDomain(result) : null;
  }

  async findAll(filters: ProyekFilters): Promise<Proyek[]> {
    const where: any = {};
    if (filters.rkKetuaId) where.rkKetuaId = filters.rkKetuaId;
    if (filters.picId) where.picId = filters.picId;
    if (filters.status) where.status = filters.status;
    if (!filters.includeDeleted) where.deletedAt = null;

    const page = filters.page || 1;
    const limit = filters.limit || 20;

    const results = await this.prisma.proyek.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      include: {
        rkKetua: {
          select: {
            id: true,
            code: true,
            name: true,
            tim: { select: { id: true, name: true } },
          },
        },
        pic: {
          select: {
            id: true,
            namaLengkap: true,
            jabatan: true,
          },
        },
        _count: {
          select: { rkAnggota: true },
        },
      },
    });
    return results.map((r) => this.toDomain(r));
  }

  async update(id: string, data: UpdateProyekDTO): Promise<Proyek> {
    const updateData: any = {};

    if (data.code !== undefined) updateData.code = data.code;
    if (data.picId !== undefined) updateData.picId = data.picId;
    if (data.name !== undefined) updateData.name = data.name;
    if (data.description !== undefined) updateData.description = data.description;
    if (data.status !== undefined) updateData.status = data.status as StatusProyek;
    if (data.startDate !== undefined) updateData.startDate = data.startDate;
    if (data.endDate !== undefined) updateData.endDate = data.endDate;
    if (data.sortOrder !== undefined) updateData.sortOrder = data.sortOrder;

    const result = await this.prisma.proyek.update({
      where: { id },
      data: updateData,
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

    const existing = await this.prisma.proyek.findMany({
      where: {
        rkKetuaId,
        deletedAt: null,
        code: { startsWith: prefix + '-' },
      },
      select: { code: true },
      orderBy: { code: 'desc' },
    });

    let maxNumber = 0;
    for (const record of existing) {
      const match = record.code.match(/^PRY-(\d+)$/);
      if (match) {
        const num = parseInt(match[1], 10);
        if (num > maxNumber) maxNumber = num;
      }
    }

    const nextNumber = maxNumber + 1;
    return `${prefix}-${nextNumber.toString().padStart(2, '0')}`;
  }

  async count(filters: ProyekFilters): Promise<number> {
    const where: any = {};
    if (filters.rkKetuaId) where.rkKetuaId = filters.rkKetuaId;
    if (filters.picId) where.picId = filters.picId;
    if (!filters.includeDeleted) where.deletedAt = null;
    return this.prisma.proyek.count({ where });
  }
}
