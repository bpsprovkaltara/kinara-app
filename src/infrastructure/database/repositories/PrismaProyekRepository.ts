/**
 * Modul: Repository: PrismaProyekRepository
 * Tanggung jawab: Implementasi Prisma untuk Proyek Repository; filter soft delete.
 */

import { PrismaClient, StatusProyek } from '@/infrastructure/database/prisma/generated-client';
import type { Prisma } from '@/infrastructure/database/prisma/generated-client';
import {
  IProyekRepository,
  CreateProyekDTO,
  UpdateProyekDTO,
  ProyekFilters,
  ProyekDetailView,
  ProyekListScope,
} from '@/core/repositories/IProyekRepository';
import { Proyek } from '@/core/entities/Proyek';
import { buildProyekScopeWhere } from './proyek-list-scope';
import { isUniqueCodeViolation } from './prisma-unique-violation';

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

  /**
   * Membangun klausa WHERE dasar dari filter standar (bukan scope).
   * Dipakai bersama oleh findAll dan count.
   */
  private buildBaseWhere(filters: ProyekFilters): Prisma.ProyekWhereInput {
    const clauses: Prisma.ProyekWhereInput[] = [];

    if (filters.rkKetuaId) clauses.push({ rkKetuaId: filters.rkKetuaId });
    if (filters.picId) clauses.push({ pics: { some: { pegawaiId: filters.picId } } });
    if (filters.status) clauses.push({ status: filters.status as StatusProyek });
    if (!filters.includeDeleted) clauses.push({ deletedAt: null });

    if (filters.search) {
      const search = filters.search;
      clauses.push({
        OR: [
          { code: { contains: search, mode: 'insensitive' } },
          { name: { contains: search, mode: 'insensitive' } },
          { description: { contains: search, mode: 'insensitive' } },
          { pics: { some: { pegawai: { namaLengkap: { contains: search, mode: 'insensitive' } } } } },
        ],
      });
    }

    if (filters.scope) {
      clauses.push(buildProyekScopeWhere(filters.scope));
    }

    return clauses.length === 0 ? {} : clauses.length === 1 ? clauses[0] : { AND: clauses };
  }

  async create(data: CreateProyekDTO): Promise<Proyek> {
    // Bila code sudah disediakan pemanggil, insert langsung (tanpa retry) dalam
    // transaksi yang sama dengan PIC — pertahankan semantik asli.
    if (data.code) {
      // Narrowing data.code tidak menyeberang batas callback transaksi —
      // ikat ke konstanta lokal.
      const providedCode = data.code;
      const result = await this.prisma.$transaction(async (tx) => {
        const proyek = await tx.proyek.create({
          data: {
            rkKetuaId: data.rkKetuaId,
            code: providedCode,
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

    // code-gen + insert (beserta PIC) atomik; retry P2002 pada index kode
    // aktif bila race generateNextCode.
    const MAX_ATTEMPTS = 3;
    for (let attempt = 1; ; attempt++) {
      try {
        const result = await this.prisma.$transaction(async (tx) => {
          const code = await this.generateNextCodeForTx(tx, data.rkKetuaId);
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
      } catch (e) {
        if (attempt < MAX_ATTEMPTS && isUniqueCodeViolation(e)) continue;
        throw e;
      }
    }
  }

  /** Soft-delete: jangan kembalikan baris yang sudah dihapus. */
  async findById(id: string): Promise<Proyek | null> {
    const result = await this.prisma.proyek.findFirst({
      where: { id, deletedAt: null },
      include: proyekInclude,
    });
    return result ? this.toDomain(result) : null;
  }

  async findAll(filters: ProyekFilters = {}): Promise<Proyek[]> {
    const where = this.buildBaseWhere(filters);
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

  /**
   * Mengambil detail view Proyek yang kaya — include lebih dalam dari findAll
   * (rkKetua.tim.anggota, rkKetua.iku, pics dengan userId, _count.kegiatan).
   * Scope diterapkan via AND untuk pembatasan akses aktor.
   */
  async findDetailByIdInScope(
    id: string,
    scope: ProyekListScope,
  ): Promise<ProyekDetailView | null> {
    const scopeWhere = buildProyekScopeWhere(scope);

    const data = await this.prisma.proyek.findFirst({
      where: {
        AND: [{ id, deletedAt: null }, scopeWhere],
      },
      include: {
        rkKetua: {
          select: {
            id: true,
            code: true,
            name: true,
            tim: {
              select: {
                id: true,
                name: true,
                anggota: {
                  where: { deletedAt: null },
                  select: { pegawaiId: true },
                },
              },
            },
            iku: { select: { id: true, code: true, name: true } },
          },
        },
        pics: {
          include: {
            pegawai: {
              select: {
                id: true,
                userId: true,
                namaLengkap: true,
                jabatan: true,
              },
            },
          },
          orderBy: [{ isPrimary: 'desc' as const }, { createdAt: 'asc' as const }],
        },
        _count: {
          select: { rkAnggota: true, kegiatan: true },
        },
      },
    });

    if (!data) return null;

    const primaryPic = data.pics?.find((p) => p.isPrimary) ?? data.pics?.[0];

    return {
      id: data.id,
      rkKetuaId: data.rkKetuaId,
      picId: primaryPic?.pegawaiId ?? '',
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
      rkKetua: data.rkKetua
        ? {
            id: data.rkKetua.id,
            code: data.rkKetua.code,
            name: data.rkKetua.name,
            tim: data.rkKetua.tim
              ? {
                  id: data.rkKetua.tim.id,
                  name: data.rkKetua.tim.name,
                  anggota: data.rkKetua.tim.anggota.map((a) => ({ pegawaiId: a.pegawaiId })),
                }
              : null,
            iku: data.rkKetua.iku ?? null,
          }
        : null,
      pics: data.pics.map((p) => ({
        isPrimary: p.isPrimary,
        pegawaiId: p.pegawaiId,
        pegawai: {
          id: p.pegawai.id,
          userId: p.pegawai.userId,
          namaLengkap: p.pegawai.namaLengkap,
          jabatan: p.pegawai.jabatan,
        },
      })),
      _count: {
        rkAnggota: data._count.rkAnggota,
        kegiatan: data._count.kegiatan,
      },
      pic: primaryPic
        ? {
            id: primaryPic.pegawai.id,
            userId: primaryPic.pegawai.userId,
            namaLengkap: primaryPic.pegawai.namaLengkap,
            jabatan: primaryPic.pegawai.jabatan,
          }
        : null,
    };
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

  /** Varian transaksi dari generateNextCode — dipakai create() agar code-gen
   *  dan insert atomik dalam $transaction. */
  private async generateNextCodeForTx(
    tx: Parameters<Parameters<PrismaClient['$transaction']>[0]>[0],
    rkKetuaId: string,
  ): Promise<string> {
    const prefix = 'PRY';
    const [row] = await tx.$queryRaw<Array<{ max_number: number | null }>>`
      SELECT MAX((substring(code FROM '^PRY-([0-9]+)$'))::int) AS max_number
      FROM proyek
      WHERE rk_ketua_id = ${rkKetuaId}
        AND deleted_at IS NULL
        AND code ~ '^PRY-[0-9]+$'
    `;
    const maxNumber = row?.max_number ?? 0;
    return `${prefix}-${(maxNumber + 1).toString().padStart(2, '0')}`;
  }

  async count(filters: ProyekFilters = {}): Promise<number> {
    // Bangun where identik dengan findAll agar total konsisten dengan data yang dikembalikan
    const where = this.buildBaseWhere(filters);
    return this.prisma.proyek.count({ where });
  }
}
