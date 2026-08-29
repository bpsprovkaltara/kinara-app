/**
 * Modul: Repository: PrismaRKKetuaRepository
 * Tanggung jawab: Implementasi Prisma untuk RKKetua Repository; filter soft delete.
 */

import { Prisma, PrismaClient, RKStatus } from '@/infrastructure/database/prisma/generated-client';
import {
  IRKKetuaRepository,
  CreateRKKetuaDTO,
  UpdateRKKetuaDTO,
  RKKetuaFilters,
} from '@/core/repositories/IRKKetuaRepository';
import { RKKetua } from '@/core/entities/RKKetua';
import {
  RKKetuaListScope,
  buildRKKetuaScopeWhere,
} from './rk-ketua-list-scope';
import { isUniqueCodeViolation } from './prisma-unique-violation';

const includeShape = {
  iku: { select: { id: true, code: true, name: true } },
  tim: {
    select: { id: true, name: true },
  },
  _count: { select: { proyek: true } },
} as const;

export class PrismaRKKetuaRepository implements IRKKetuaRepository {
  constructor(private prisma: PrismaClient) {}

  private toDomain(data: any): RKKetua {
    return new RKKetua({
      id: data.id,
      ikuId: data.ikuId,
      timId: data.timId,
      code: data.code,
      name: data.name,
      description: data.description,
      status: data.status,
      sortOrder: data.sortOrder,
      createdAt: data.createdAt,
      updatedAt: data.updatedAt,
      deletedAt: data.deletedAt,
      iku: data.iku ?? undefined,
      tim: data.tim ?? undefined,
      _count: data._count ?? undefined,
    });
  }

  async create(data: CreateRKKetuaDTO): Promise<RKKetua> {
    // Bila code sudah disediakan pemanggil, insert langsung tanpa retry.
    if (data.code) {
      const result = await this.prisma.rKKetua.create({
        data: {
          ikuId: data.ikuId,
          timId: data.timId,
          code: data.code,
          name: data.name,
          description: data.description,
          status: (data.status || 'DRAFT') as RKStatus,
          sortOrder: data.sortOrder,
        },
        include: includeShape,
      });
      return this.toDomain(result);
    }

    // code-gen + insert atomik; retry P2002 pada index kode aktif bila race.
    const MAX_ATTEMPTS = 3;
    for (let attempt = 1; ; attempt++) {
      try {
        const result = await this.prisma.$transaction(async (tx) => {
          const code = await this.generateNextCodeForTx(tx, data.ikuId);
          const created = await tx.rKKetua.create({
            data: {
              ikuId: data.ikuId,
              timId: data.timId,
              code,
              name: data.name,
              description: data.description,
              status: (data.status || 'DRAFT') as RKStatus,
              sortOrder: data.sortOrder,
            },
            include: includeShape,
          });
          return created;
        });
        return this.toDomain(result);
      } catch (e) {
        if (attempt < MAX_ATTEMPTS && isUniqueCodeViolation(e)) continue;
        throw e;
      }
    }
  }

  /** Soft-delete: jangan kembalikan baris yang sudah dihapus. */
  async findById(id: string): Promise<RKKetua | null> {
    const result = await this.prisma.rKKetua.findFirst({
      where: { id, deletedAt: null },
      include: includeShape,
    });
    return result ? this.toDomain(result) : null;
  }

  async findByIdInScope(
    id: string,
    scope: RKKetuaListScope,
  ): Promise<RKKetua | null> {
    const scopeWhere = buildRKKetuaScopeWhere(scope);
    const result = await this.prisma.rKKetua.findFirst({
      where: {
        AND: [{ id, deletedAt: null }, scopeWhere],
      },
      include: includeShape,
    });
    return result ? this.toDomain(result) : null;
  }

  async findAll(filters: RKKetuaFilters): Promise<RKKetua[]> {
    const where: any = {};
    if (filters.ikuId) where.ikuId = filters.ikuId;
    if (filters.timId) where.timId = filters.timId;
    if (!filters.includeDeleted) where.deletedAt = null;

    const page = filters.page || 1;
    const limit = filters.limit || 20;

    const results = await this.prisma.rKKetua.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      include: includeShape,
    });
    return results.map((r) => this.toDomain(r));
  }

  async findAllInScope(
    filters: RKKetuaFilters,
    scope: RKKetuaListScope,
  ): Promise<RKKetua[]> {
    const scopeWhere = buildRKKetuaScopeWhere(scope);
    const where: Prisma.RKKetuaWhereInput = {
      ...(filters.ikuId ? { ikuId: filters.ikuId } : {}),
      ...(filters.timId ? { timId: filters.timId } : {}),
      ...(!filters.includeDeleted ? { deletedAt: null } : {}),
    };
    const page = filters.page || 1;
    const limit = filters.limit || 20;

    const results = await this.prisma.rKKetua.findMany({
      where: { AND: [where, scopeWhere] },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      include: includeShape,
    });
    return results.map((r) => this.toDomain(r));
  }

  async update(id: string, data: UpdateRKKetuaDTO): Promise<RKKetua> {
    const updateData: any = {};

    if (data.code !== undefined) updateData.code = data.code;
    if (data.name !== undefined) updateData.name = data.name;
    if (data.description !== undefined) updateData.description = data.description;
    if (data.status !== undefined) updateData.status = data.status as RKStatus;
    if (data.sortOrder !== undefined) updateData.sortOrder = data.sortOrder;

    const result = await this.prisma.rKKetua.update({
      where: { id },
      data: updateData,
      include: includeShape,
    });
    return this.toDomain(result);
  }

  async softDelete(id: string): Promise<void> {
    await this.prisma.rKKetua.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  async restore(id: string): Promise<RKKetua> {
    const result = await this.prisma.rKKetua.update({
      where: { id },
      data: { deletedAt: null },
    });
    return this.toDomain(result);
  }

  async codeExists(ikuId: string, code: string, excludeId?: string): Promise<boolean> {
    const where: any = { ikuId, code, deletedAt: null };
    if (excludeId) where.id = { not: excludeId };
    const count = await this.prisma.rKKetua.count({ where });
    return count > 0;
  }

  async generateNextCode(ikuId: string): Promise<string> {
    const prefix = 'RKK';
    const [row] = await this.prisma.$queryRaw<Array<{ max_number: number | null }>>`
      SELECT MAX((substring(code FROM '^RKK-([0-9]+)$'))::int) AS max_number
      FROM rk_ketua
      WHERE iku_id = ${ikuId}
        AND deleted_at IS NULL
        AND code ~ '^RKK-[0-9]+$'
    `;
    const nextNumber = (row?.max_number ?? 0) + 1;
    return `${prefix}-${nextNumber.toString().padStart(2, '0')}`;
  }

  /** Varian transaksi dari generateNextCode — dipakai create() agar code-gen
   *  dan insert atomik dalam $transaction. */
  private async generateNextCodeForTx(
    tx: Parameters<Parameters<PrismaClient['$transaction']>[0]>[0],
    ikuId: string,
  ): Promise<string> {
    const prefix = 'RKK';
    const [row] = await tx.$queryRaw<Array<{ max_number: number | null }>>`
      SELECT MAX((substring(code FROM '^RKK-([0-9]+)$'))::int) AS max_number
      FROM rk_ketua
      WHERE iku_id = ${ikuId}
        AND deleted_at IS NULL
        AND code ~ '^RKK-[0-9]+$'
    `;
    const nextNumber = (row?.max_number ?? 0) + 1;
    return `${prefix}-${nextNumber.toString().padStart(2, '0')}`;
  }

  async count(filters: RKKetuaFilters): Promise<number> {
    const where: any = {};
    if (filters.ikuId) where.ikuId = filters.ikuId;
    if (filters.timId) where.timId = filters.timId;
    if (!filters.includeDeleted) where.deletedAt = null;
    return this.prisma.rKKetua.count({ where });
  }

  async countInScope(
    filters: RKKetuaFilters,
    scope: RKKetuaListScope,
  ): Promise<number> {
    const scopeWhere = buildRKKetuaScopeWhere(scope);
    const where: Prisma.RKKetuaWhereInput = {
      ...(filters.ikuId ? { ikuId: filters.ikuId } : {}),
      ...(filters.timId ? { timId: filters.timId } : {}),
      ...(!filters.includeDeleted ? { deletedAt: null } : {}),
    };
    return this.prisma.rKKetua.count({ where: { AND: [where, scopeWhere] } });
  }
}
