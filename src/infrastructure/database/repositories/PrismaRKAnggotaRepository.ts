/**
 * Prisma Implementation: RKAnggotaRepository
 */

import { Prisma, PrismaClient, RKStatus } from '@/infrastructure/database/prisma/generated-client';
import {
  IRKAnggotaRepository,
  CreateRKAnggotaDTO,
  UpdateRKAnggotaDTO,
  RKAnggotaFilters,
} from '@/core/repositories/IRKAnggotaRepository';
import { RKAnggota } from '@/core/entities/RKAnggota';

const includeShape = {
  proyek: { select: { id: true, code: true, name: true } },
  anggota: {
    where: { deletedAt: null },
    include: {
      pegawai: { select: { id: true, namaLengkap: true, nip: true } },
    },
  },
} as const;

export class PrismaRKAnggotaRepository implements IRKAnggotaRepository {
  constructor(private prisma: PrismaClient) {}

  private toDomain(data: any): RKAnggota {
    return new RKAnggota({
      id: data.id,
      proyekId: data.proyekId,
      code: data.code,
      name: data.name,
      description: data.description,
      status: data.status,
      sortOrder: data.sortOrder,
      createdAt: data.createdAt,
      updatedAt: data.updatedAt,
      deletedAt: data.deletedAt,
      anggota: Array.isArray(data.anggota)
        ? data.anggota.map((a: any) => ({
            id: a.id,
            pegawaiId: a.pegawaiId,
            pegawai: a.pegawai
              ? { id: a.pegawai.id, namaLengkap: a.pegawai.namaLengkap, nip: a.pegawai.nip }
              : undefined,
          }))
        : [],
    });
  }

  async create(data: CreateRKAnggotaDTO): Promise<RKAnggota> {
    const code = data.code || (await this.generateNextCode(data.proyekId));

    const result = await this.prisma.$transaction(async (tx) => {
      const created = await tx.rKAnggota.create({
        data: {
          proyekId: data.proyekId,
          code,
          name: data.name,
          description: data.description,
          status: (data.status || 'DRAFT') as RKStatus,
          sortOrder: data.sortOrder,
          anggota: {
            createMany: {
              data: data.pegawaiIds.map((pegawaiId) => ({ pegawaiId })),
            },
          },
        },
        include: includeShape,
      });
      return created;
    });

    return this.toDomain(result);
  }

  async findById(id: string): Promise<RKAnggota | null> {
    const result = await this.prisma.rKAnggota.findUnique({
      where: { id },
      include: includeShape,
    });
    return result ? this.toDomain(result) : null;
  }

  async findByIdInScope(
    id: string,
    scope: Prisma.RKAnggotaWhereInput,
  ): Promise<RKAnggota | null> {
    const result = await this.prisma.rKAnggota.findFirst({
      where: {
        AND: [{ id, deletedAt: null }, scope],
      },
      include: includeShape,
    });
    return result ? this.toDomain(result) : null;
  }

  async findAll(filters: RKAnggotaFilters): Promise<RKAnggota[]> {
    const where: any = {};
    if (filters.proyekId) where.proyekId = filters.proyekId;
    if (filters.anggotaPegawaiId) {
      where.anggota = { some: { pegawaiId: filters.anggotaPegawaiId, deletedAt: null } };
    }
    if (!filters.includeDeleted) where.deletedAt = null;

    const page = filters.page || 1;
    const limit = filters.limit || 20;

    const results = await this.prisma.rKAnggota.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      include: includeShape,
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
      include: includeShape,
    });
    return this.toDomain(result);
  }

  async softDelete(id: string): Promise<void> {
    await this.prisma.rKAnggota.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  async restore(id: string): Promise<RKAnggota> {
    const result = await this.prisma.rKAnggota.update({
      where: { id },
      data: { deletedAt: null },
      include: includeShape,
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
    const [row] = await this.prisma.$queryRaw<Array<{ max_number: number | null }>>`
      SELECT MAX((substring(code FROM '^RKA-([0-9]+)$'))::int) AS max_number
      FROM rk_anggota
      WHERE proyek_id = ${proyekId}
        AND deleted_at IS NULL
        AND code ~ '^RKA-[0-9]+$'
    `;
    const nextNumber = (row?.max_number ?? 0) + 1;
    return `${prefix}-${nextNumber.toString().padStart(2, '0')}`;
  }

  async count(filters: RKAnggotaFilters): Promise<number> {
    const where: any = {};
    if (filters.proyekId) where.proyekId = filters.proyekId;
    if (filters.anggotaPegawaiId) {
      where.anggota = { some: { pegawaiId: filters.anggotaPegawaiId, deletedAt: null } };
    }
    if (!filters.includeDeleted) where.deletedAt = null;
    return this.prisma.rKAnggota.count({ where });
  }
}
