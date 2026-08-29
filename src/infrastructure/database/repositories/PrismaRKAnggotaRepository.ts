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
import {
  type RKAnggotaListScope,
  buildRKAnggotaScopeWhere,
} from './rk-anggota-list-scope';
import { isUniqueCodeViolation } from './prisma-unique-violation';

const includeShape = {
  proyek: { select: { id: true, code: true, name: true } },
  anggota: {
    where: { deletedAt: null },
    include: {
      // Sertakan jabatan agar DTO list FE dapat menampilkan jabatan pegawai
      pegawai: { select: { id: true, namaLengkap: true, nip: true, jabatan: true } },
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
            // Sertakan jabatan dari Prisma agar DTO list dapat menampilkannya
            pegawai: a.pegawai
              ? {
                  id: a.pegawai.id,
                  namaLengkap: a.pegawai.namaLengkap,
                  nip: a.pegawai.nip,
                  jabatan: a.pegawai.jabatan,
                }
              : undefined,
          }))
        : [],
    });
  }

  async create(data: CreateRKAnggotaDTO): Promise<RKAnggota> {
    // Bila code sudah disediakan pemanggil, insert langsung (tanpa retry) dalam
    // transaksi yang sama dengan relasi anggota — pertahankan semantik asli.
    if (data.code) {
      // Narrowing data.code tidak menyeberang batas callback transaksi —
      // ikat ke konstanta lokal.
      const providedCode = data.code;
      const result = await this.prisma.$transaction(async (tx) => {
        const created = await tx.rKAnggota.create({
          data: {
            proyekId: data.proyekId,
            code: providedCode,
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

    // code-gen + insert (beserta relasi anggota) atomik; retry P2002 pada index
    // kode aktif bila race generateNextCode.
    const MAX_ATTEMPTS = 3;
    for (let attempt = 1; ; attempt++) {
      try {
        const result = await this.prisma.$transaction(async (tx) => {
          const code = await this.generateNextCodeForTx(tx, data.proyekId);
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
      } catch (e) {
        if (attempt < MAX_ATTEMPTS && isUniqueCodeViolation(e)) continue;
        throw e;
      }
    }
  }

  /** Soft-delete: jangan kembalikan baris yang sudah dihapus. */
  async findById(id: string): Promise<RKAnggota | null> {
    const result = await this.prisma.rKAnggota.findFirst({
      where: { id, deletedAt: null },
      include: includeShape,
    });
    return result ? this.toDomain(result) : null;
  }

  async findByIdInScope(
    id: string,
    scope: RKAnggotaListScope,
  ): Promise<RKAnggota | null> {
    const scopeWhere = buildRKAnggotaScopeWhere(scope);
    const result = await this.prisma.rKAnggota.findFirst({
      where: {
        AND: [{ id, deletedAt: null }, scopeWhere],
      },
      include: includeShape,
    });
    return result ? this.toDomain(result) : null;
  }

  async findAll(filters: RKAnggotaFilters): Promise<RKAnggota[]> {
    const where = this.buildWhereFromFilters(filters);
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

  /** Varian transaksi dari generateNextCode — dipakai create() agar code-gen
   *  dan insert atomik dalam $transaction. */
  private async generateNextCodeForTx(
    tx: Parameters<Parameters<PrismaClient['$transaction']>[0]>[0],
    proyekId: string,
  ): Promise<string> {
    const prefix = 'RKA';
    const [row] = await tx.$queryRaw<Array<{ max_number: number | null }>>`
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
    const where = this.buildWhereFromFilters(filters);
    return this.prisma.rKAnggota.count({ where });
  }

  /**
   * Membangun klausa WHERE Prisma dari objek filters domain.
   * Menggabungkan filter eksplisit (proyekId, timId, status, search, anggotaPegawaiId)
   * dengan scope akses aktor secara AND.
   */
  private buildWhereFromFilters(filters: RKAnggotaFilters): Prisma.RKAnggotaWhereInput {
    const conditions: Prisma.RKAnggotaWhereInput[] = [];

    if (!filters.includeDeleted) {
      conditions.push({ deletedAt: null });
    }
    if (filters.proyekId) {
      conditions.push({ proyekId: filters.proyekId });
    }
    if (filters.anggotaPegawaiId) {
      conditions.push({
        anggota: { some: { pegawaiId: filters.anggotaPegawaiId, deletedAt: null } },
      });
    }
    if (filters.timId) {
      conditions.push({ proyek: { rkKetua: { timId: filters.timId } } });
    }
    if (filters.status) {
      conditions.push({ status: filters.status as RKStatus });
    }
    if (filters.search) {
      const search = filters.search;
      conditions.push({
        OR: [
          { code: { contains: search, mode: 'insensitive' } },
          { name: { contains: search, mode: 'insensitive' } },
          { description: { contains: search, mode: 'insensitive' } },
          { proyek: { code: { contains: search, mode: 'insensitive' } } },
          { proyek: { name: { contains: search, mode: 'insensitive' } } },
          {
            anggota: {
              some: {
                deletedAt: null,
                pegawai: {
                  OR: [
                    { namaLengkap: { contains: search, mode: 'insensitive' } },
                    { nip: { contains: search, mode: 'insensitive' } },
                    { nipBps: { contains: search, mode: 'insensitive' } },
                  ],
                },
              },
            },
          },
        ],
      });
    }
    if (filters.scope) {
      const scopeWhere = buildRKAnggotaScopeWhere(filters.scope);
      // Hanya tambah scope jika non-empty (admin → {})
      if (Object.keys(scopeWhere).length > 0) {
        conditions.push(scopeWhere);
      }
    }

    return conditions.length > 0 ? { AND: conditions } : {};
  }
}
