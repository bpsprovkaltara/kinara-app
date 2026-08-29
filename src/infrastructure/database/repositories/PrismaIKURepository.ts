/**
 * Prisma Implementation: IKURepository
 *
 * Implements the IIKURepository interface using Prisma.
 *
 * Versi V2: mendukung cascade IKU lintas satker — findChildren, findChildByUnit,
 * dan field-field penurunan (statusPenurunan, targetUsulan, assignedById, dst).
 */

import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { isUniqueCodeViolation } from './prisma-unique-violation';
import {
  IIKURepository,
  CreateIKUDTO,
  UpdateIKUDTO,
  IKUFilters,
  RencanaKinerjaIKUView,
} from '@/core/repositories/IIKURepository';
import { IKU } from '@/core/entities/IKU';

export class PrismaIKURepository implements IIKURepository {
  constructor(private prisma: PrismaClient) {}

  private toDomain(data: any): IKU {
    return new IKU({
      id: data.id,
      periodeId: data.periodeId,
      timId: data.timId ?? undefined,
      unitKerjaId: data.unitKerjaId ?? undefined,
      code: data.code,
      name: data.name,
      description: data.description ?? undefined,
      target: Number(data.target),
      sortOrder: data.sortOrder,
      createdAt: data.createdAt,
      updatedAt: data.updatedAt,
      deletedAt: data.deletedAt ?? undefined,
      // Field cascade
      indukIkuId: data.indukIkuId ?? undefined,
      statusPenurunan: data.statusPenurunan ?? undefined,
      targetUsulan: data.targetUsulan != null ? Number(data.targetUsulan) : undefined,
      assignedById: data.assignedById ?? undefined,
      assignedAt: data.assignedAt ?? undefined,
      approvedById: data.approvedById ?? undefined,
      approvedAt: data.approvedAt ?? undefined,
      // Include data
      tim: data.tim ?? undefined,
      _count: data._count ?? undefined,
    });
  }

  async create(data: CreateIKUDTO): Promise<IKU> {
    // Bila code sudah disediakan pemanggil, insert langsung tanpa retry.
    if (data.code) {
      const result = await this.prisma.iKU.create({
        data: {
          periodeId: data.periodeId,
          timId: data.timId,
          unitKerjaId: data.unitKerjaId,
          code: data.code,
          name: data.name,
          description: data.description,
          target: data.target,
          sortOrder: data.sortOrder ?? 65535,
          indukIkuId: data.indukIkuId,
          statusPenurunan: data.statusPenurunan,
          assignedById: data.assignedById,
          assignedAt: data.assignedAt,
        },
      });
      return this.toDomain(result);
    }

    // code-gen + insert atomik; retry P2002 pada index kode aktif bila race.
    const MAX_ATTEMPTS = 3;
    for (let attempt = 1; ; attempt++) {
      try {
        const result = await this.prisma.$transaction(async (tx) => {
          const code = await this.generateNextCodeForTx(tx, data.periodeId);
          const created = await tx.iKU.create({
            data: {
              periodeId: data.periodeId,
              timId: data.timId,
              unitKerjaId: data.unitKerjaId,
              code,
              name: data.name,
              description: data.description,
              target: data.target,
              sortOrder: data.sortOrder ?? 65535,
              indukIkuId: data.indukIkuId,
              statusPenurunan: data.statusPenurunan,
              assignedById: data.assignedById,
              assignedAt: data.assignedAt,
            },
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
  async findById(id: string): Promise<IKU | null> {
    const result = await this.prisma.iKU.findFirst({
      where: { id, deletedAt: null },
      include: {
        tim: {
          select: { id: true, name: true },
          where: { deletedAt: null },
        },
        _count: { select: { rkKetua: true } },
      },
    });
    return result ? this.toDomain(result) : null;
  }

  async findAll(filters?: IKUFilters): Promise<IKU[]> {
    const where: any = {};

    if (filters?.periodeId) {
      where.periodeId = filters.periodeId;
    }
    if (filters?.timId) {
      where.timId = filters.timId;
    }
    if (filters?.unitKerjaId) {
      where.unitKerjaId = filters.unitKerjaId;
    }
    // Filter by multiple unitKerjaId (untuk PPK Prov melihat semua turunan)
    if (filters?.unitKerjaIds && filters.unitKerjaIds.length > 0) {
      where.unitKerjaId = { in: filters.unitKerjaIds };
    }
    if (filters?.indukIkuId !== undefined) {
      where.indukIkuId = filters.indukIkuId;
    }
    if (filters?.statusPenurunan) {
      where.statusPenurunan = filters.statusPenurunan;
    }
    if (!filters?.includeDeleted) {
      where.deletedAt = null;
    }
    if (filters?.search) {
      where.OR = [
        { name: { contains: filters.search, mode: 'insensitive' } },
        { code: { contains: filters.search, mode: 'insensitive' } },
        { description: { contains: filters.search, mode: 'insensitive' } },
      ];
    }

    const page = filters?.page || 1;
    const limit = filters?.limit || 20;

    const results = await this.prisma.iKU.findMany({
      where,
      orderBy: { sortOrder: 'asc' },
      skip: (page - 1) * limit,
      take: limit,
      include: {
        tim: {
          select: { id: true, name: true },
          where: { deletedAt: null },
        },
        _count: { select: { rkKetua: true } },
      },
    });

    return results.map((r) => this.toDomain(r));
  }

  async update(id: string, data: UpdateIKUDTO): Promise<IKU> {
    const updateData: any = {};

    if (data.timId !== undefined) updateData.timId = data.timId;
    if (data.code !== undefined) updateData.code = data.code;
    if (data.name !== undefined) updateData.name = data.name;
    if (data.description !== undefined) updateData.description = data.description;
    if (data.target !== undefined) updateData.target = data.target;
    if (data.sortOrder !== undefined) updateData.sortOrder = data.sortOrder;
    // Field cascade
    if (data.statusPenurunan !== undefined) updateData.statusPenurunan = data.statusPenurunan;
    if (data.targetUsulan !== undefined) updateData.targetUsulan = data.targetUsulan;
    if (data.assignedById !== undefined) updateData.assignedById = data.assignedById;
    if (data.assignedAt !== undefined) updateData.assignedAt = data.assignedAt;
    if (data.approvedById !== undefined) updateData.approvedById = data.approvedById;
    if (data.approvedAt !== undefined) updateData.approvedAt = data.approvedAt;

    const result = await this.prisma.iKU.update({
      where: { id },
      data: updateData,
      include: {
        tim: {
          select: { id: true, name: true },
          where: { deletedAt: null },
        },
        _count: { select: { rkKetua: true } },
      },
    });

    return this.toDomain(result);
  }

  async softDelete(id: string): Promise<void> {
    await this.prisma.iKU.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  async restore(id: string): Promise<IKU> {
    const result = await this.prisma.iKU.update({
      where: { id },
      data: { deletedAt: null },
    });
    return this.toDomain(result);
  }

  async codeExists(
    periodeId: string,
    code: string,
    excludeId?: string,
    unitKerjaId?: string,
  ): Promise<boolean> {
    const where: any = {
      periodeId,
      code,
      deletedAt: null,
    };
    // Jika unitKerjaId disertakan, cek per unit (unique constraint baru)
    if (unitKerjaId !== undefined) {
      where.unitKerjaId = unitKerjaId;
    }
    if (excludeId) {
      where.id = { not: excludeId };
    }
    const count = await this.prisma.iKU.count({ where });
    return count > 0;
  }

  async generateNextCode(periodeId: string): Promise<string> {
    const prefix = 'IKU';
    const [row] = await this.prisma.$queryRaw<Array<{ max_number: number | null }>>`
      SELECT MAX((substring(code FROM '^IKU-([0-9]+)$'))::int) AS max_number
      FROM iku
      WHERE periode_id = ${periodeId}
        AND deleted_at IS NULL
        AND code ~ '^IKU-[0-9]+$'
    `;
    const nextNumber = (row?.max_number ?? 0) + 1;
    return `${prefix}-${nextNumber.toString().padStart(2, '0')}`;
  }

  /** Varian transaksi dari generateNextCode — dipakai create() agar code-gen
   *  dan insert atomik dalam $transaction. */
  private async generateNextCodeForTx(
    tx: Parameters<Parameters<PrismaClient['$transaction']>[0]>[0],
    periodeId: string,
  ): Promise<string> {
    const prefix = 'IKU';
    const [row] = await tx.$queryRaw<Array<{ max_number: number | null }>>`
      SELECT MAX((substring(code FROM '^IKU-([0-9]+)$'))::int) AS max_number
      FROM iku
      WHERE periode_id = ${periodeId}
        AND deleted_at IS NULL
        AND code ~ '^IKU-[0-9]+$'
    `;
    const nextNumber = (row?.max_number ?? 0) + 1;
    return `${prefix}-${nextNumber.toString().padStart(2, '0')}`;
  }

  async count(filters?: IKUFilters): Promise<number> {
    const where: any = {};

    if (filters?.periodeId) {
      where.periodeId = filters.periodeId;
    }
    if (filters?.timId) {
      where.timId = filters.timId;
    }
    if (filters?.unitKerjaId) {
      where.unitKerjaId = filters.unitKerjaId;
    }
    if (filters?.unitKerjaIds && filters.unitKerjaIds.length > 0) {
      where.unitKerjaId = { in: filters.unitKerjaIds };
    }
    if (filters?.indukIkuId !== undefined) {
      where.indukIkuId = filters.indukIkuId;
    }
    if (filters?.statusPenurunan) {
      where.statusPenurunan = filters.statusPenurunan;
    }
    if (!filters?.includeDeleted) {
      where.deletedAt = null;
    }
    if (filters?.search) {
      where.OR = [
        { name: { contains: filters.search, mode: 'insensitive' } },
        { code: { contains: filters.search, mode: 'insensitive' } },
      ];
    }

    return this.prisma.iKU.count({ where });
  }

  /** Ambil semua IKU anak dari IKU induk tertentu */
  async findChildren(indukIkuId: string): Promise<IKU[]> {
    const results = await this.prisma.iKU.findMany({
      where: { indukIkuId, deletedAt: null },
      include: {
        tim: { select: { id: true, name: true }, where: { deletedAt: null } },
        _count: { select: { rkKetua: true } },
      },
    });
    return results.map((r) => this.toDomain(r));
  }

  /** Cari IKU anak milik unit kerja tertentu dari IKU induk tertentu */
  async findChildByUnit(indukIkuId: string, unitKerjaId: string): Promise<IKU | null> {
    const result = await this.prisma.iKU.findFirst({
      where: { indukIkuId, unitKerjaId, deletedAt: null },
    });
    return result ? this.toDomain(result) : null;
  }

  /**
   * Ambil hierarki lengkap rencana kinerja untuk periode tertentu.
   * Query nested: IKU → Tim → RKKetua → Proyek (PIC) → RKAnggota (anggota + jumlah aktivitas).
   * Target Decimal dikonversi ke number sebelum dikembalikan.
   */
  async findRencanaKinerjaHierarchy(periodeId: string): Promise<RencanaKinerjaIKUView[]> {
    const ikuList = await this.prisma.iKU.findMany({
      where: {
        periodeId,
        deletedAt: null,
      },
      orderBy: { sortOrder: 'asc' },
      select: {
        id: true,
        code: true,
        name: true,
        target: true,
        description: true,
        tim: {
          select: {
            id: true,
            name: true,
          },
        },
        rkKetua: {
          where: { deletedAt: null },
          orderBy: { sortOrder: 'asc' },
          select: {
            id: true,
            code: true,
            name: true,
            status: true,
            description: true,
            tim: {
              select: {
                id: true,
                name: true,
                anggota: {
                  where: { deletedAt: null },
                  select: {
                    id: true,
                    isKetua: true,
                    pegawai: {
                      select: {
                        id: true,
                        namaLengkap: true,
                        jabatan: true,
                      },
                    },
                  },
                },
              },
            },
            proyek: {
              where: { deletedAt: null },
              orderBy: { sortOrder: 'asc' },
              select: {
                id: true,
                code: true,
                name: true,
                status: true,
                description: true,
                startDate: true,
                endDate: true,
                pics: {
                  where: { isPrimary: true },
                  take: 1,
                  select: {
                    pegawai: {
                      select: {
                        id: true,
                        namaLengkap: true,
                        jabatan: true,
                      },
                    },
                  },
                },
                rkAnggota: {
                  where: { deletedAt: null },
                  orderBy: { sortOrder: 'asc' },
                  select: {
                    id: true,
                    code: true,
                    name: true,
                    status: true,
                    description: true,
                    anggota: {
                      where: { deletedAt: null },
                      select: {
                        pegawai: {
                          select: {
                            id: true,
                            namaLengkap: true,
                            jabatan: true,
                          },
                        },
                      },
                    },
                    _count: {
                      select: {
                        aktivitas: {
                          where: { deletedAt: null },
                        },
                      },
                    },
                  },
                },
                _count: {
                  select: {
                    rkAnggota: {
                      where: { deletedAt: null },
                    },
                  },
                },
              },
            },
            _count: {
              select: {
                proyek: {
                  where: { deletedAt: null },
                },
              },
            },
          },
        },
        _count: {
          select: {
            rkKetua: {
              where: { deletedAt: null },
            },
          },
        },
      },
    });

    // Konversi Decimal target ke number agar cocok dengan RencanaKinerjaIKUView
    return ikuList.map((iku) => ({
      ...iku,
      target: Number(iku.target),
    })) as RencanaKinerjaIKUView[];
  }
}
