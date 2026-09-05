/**
 * Modul: Repository: PrismaKegiatanRepository
 * Tanggung jawab: Implementasi Prisma untuk Kegiatan Repository; filter soft delete.
 */

import { Prisma, PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import {
  IKegiatanRepository,
  CreateKegiatanDTO,
  UpdateKegiatanDTO,
  KegiatanFilters,
  KegiatanRKAnggotaJoinView,
} from '@/core/repositories/IKegiatanRepository';
import { buildKegiatanScopeWhere, type KegiatanListScope } from './kegiatan-list-scope';
import { isUniqueCodeViolation } from './prisma-unique-violation';
import { Kegiatan } from '@/core/entities/Kegiatan';

const includeShape = {
  proyek: { select: { id: true, code: true, name: true } },
  _count: { select: { aktivitas: { where: { deletedAt: null } } } },
} as const;

export class PrismaKegiatanRepository implements IKegiatanRepository {
  constructor(private prisma: PrismaClient) {}

  private toDomain(data: any): Kegiatan {
    return new Kegiatan({
      id: data.id,
      proyekId: data.proyekId,
      code: data.code,
      name: data.name,
      description: data.description,
      lokasi: data.lokasi,
      output: data.output,
      metode: data.metode,
      catatan: data.catatan,
      startDate: data.startDate,
      endDate: data.endDate,
      sortOrder: data.sortOrder,
      createdAt: data.createdAt,
      updatedAt: data.updatedAt,
      deletedAt: data.deletedAt,
      proyek: data.proyek
        ? { id: data.proyek.id, code: data.proyek.code, name: data.proyek.name }
        : undefined,
      rkAnggotaCount: data._count?.aktivitas,
    });
  }

  async create(data: CreateKegiatanDTO): Promise<Kegiatan> {
    // Bila code sudah disediakan pemanggil, insert langsung tanpa retry.
    if (data.code) {
      const result = await this.prisma.kegiatan.create({
        data: {
          proyekId: data.proyekId,
          code: data.code,
          name: data.name,
          description: data.description,
          lokasi: data.lokasi,
          output: data.output,
          metode: data.metode,
          catatan: data.catatan,
          startDate: data.startDate !== undefined ? data.startDate : null,
          endDate: data.endDate !== undefined ? data.endDate : null,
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
          // Serialisasi codegen per proyek: adapter pg menjalankan tx paralel di
          // koneksi terpisah, jadi budget retry P2002 saja bisa habis di race
          // N-arah. Advisory lock transaksional rilis otomatis saat commit/rollback.
          await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${data.proyekId}))`;
          const code = await this.generateNextCodeForTx(tx, data.proyekId);
          const created = await tx.kegiatan.create({
            data: {
              proyekId: data.proyekId,
              code,
              name: data.name,
              description: data.description,
              lokasi: data.lokasi,
              output: data.output,
              metode: data.metode,
              catatan: data.catatan,
              startDate: data.startDate !== undefined ? data.startDate : null,
              endDate: data.endDate !== undefined ? data.endDate : null,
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
  async findById(id: string): Promise<Kegiatan | null> {
    const result = await this.prisma.kegiatan.findFirst({
      where: { id, deletedAt: null },
      include: includeShape,
    });
    return result ? this.toDomain(result) : null;
  }

  async findByIdInScope(
    id: string,
    scope: KegiatanListScope,
  ): Promise<Kegiatan | null> {
    const result = await this.prisma.kegiatan.findFirst({
      where: {
        AND: [{ id, deletedAt: null }, buildKegiatanScopeWhere(scope)],
      },
      include: includeShape,
    });
    return result ? this.toDomain(result) : null;
  }

  async findAll(filters: KegiatanFilters = {}): Promise<Kegiatan[]> {
    const page = filters.page ?? 1;
    const limit = filters.limit ?? 20;

    const rows = await this.prisma.kegiatan.findMany({
      where: this.buildWhere(filters),
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
      include: includeShape,
    });
    return rows.map((r) => this.toDomain(r));
  }

  async update(id: string, data: UpdateKegiatanDTO): Promise<Kegiatan> {
    const updateData: any = {};
    if (data.code !== undefined) updateData.code = data.code;
    if (data.name !== undefined) updateData.name = data.name;
    if (data.description !== undefined) updateData.description = data.description;
    if (data.lokasi !== undefined) updateData.lokasi = data.lokasi;
    if (data.output !== undefined) updateData.output = data.output;
    if (data.metode !== undefined) updateData.metode = data.metode;
    if (data.catatan !== undefined) updateData.catatan = data.catatan;
    if (data.startDate !== undefined) updateData.startDate = data.startDate;
    if (data.endDate !== undefined) updateData.endDate = data.endDate;
    if (data.sortOrder !== undefined) updateData.sortOrder = data.sortOrder;

    const result = await this.prisma.kegiatan.update({
      where: { id },
      data: updateData,
      include: includeShape,
    });
    return this.toDomain(result);
  }

  async softDelete(id: string): Promise<void> {
    await this.prisma.kegiatan.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  async restore(id: string): Promise<Kegiatan> {
    const result = await this.prisma.kegiatan.update({
      where: { id },
      data: { deletedAt: null },
      include: includeShape,
    });
    return this.toDomain(result);
  }

  async codeExists(proyekId: string, code: string, excludeId?: string): Promise<boolean> {
    const where: any = { proyekId, code, deletedAt: null };
    if (excludeId) where.id = { not: excludeId };
    const count = await this.prisma.kegiatan.count({ where });
    return count > 0;
  }

  async generateNextCode(proyekId: string): Promise<string> {
    const prefix = 'KEG';
    const [row] = await this.prisma.$queryRaw<Array<{ max_number: number | null }>>`
      SELECT MAX((substring(code FROM '^KEG-([0-9]+)$'))::int) AS max_number
      FROM kegiatan
      WHERE proyek_id = ${proyekId}
        AND deleted_at IS NULL
        AND code ~ '^KEG-[0-9]+$'
    `;
    const max = row?.max_number ?? 0;
    return `${prefix}-${(max + 1).toString().padStart(2, '0')}`;
  }

  /** Varian transaksi dari generateNextCode — dipakai create() agar code-gen
   *  dan insert atomik dalam $transaction. */
  private async generateNextCodeForTx(
    tx: Parameters<Parameters<PrismaClient['$transaction']>[0]>[0],
    proyekId: string,
  ): Promise<string> {
    const prefix = 'KEG';
    const [row] = await tx.$queryRaw<Array<{ max_number: number | null }>>`
      SELECT MAX((substring(code FROM '^KEG-([0-9]+)$'))::int) AS max_number
      FROM kegiatan
      WHERE proyek_id = ${proyekId}
        AND deleted_at IS NULL
        AND code ~ '^KEG-[0-9]+$'
    `;
    const max = row?.max_number ?? 0;
    return `${prefix}-${(max + 1).toString().padStart(2, '0')}`;
  }

  async count(filters: KegiatanFilters = {}): Promise<number> {
    return this.prisma.kegiatan.count({ where: this.buildWhere(filters) });
  }

  /**
   * Read-model legacy: ambil daftar RK Anggota milik proyek dari sebuah kegiatan.
   * Dipakai route GET/POST /kegiatan/[id]/rk-anggota (join lama via proyekId).
   * Mengembalikan null bila kegiatan tidak ditemukan (dipetakan ke NotFoundError di route).
   */
  async listRKAnggotaJoinByKegiatan(kegiatanId: string): Promise<KegiatanRKAnggotaJoinView[] | null> {
    const kegiatan = await this.prisma.kegiatan.findFirst({
      where: { id: kegiatanId, deletedAt: null },
      select: { proyekId: true },
    });
    if (!kegiatan) return null;

    const rkAnggotaList = await this.prisma.rKAnggota.findMany({
      where: { proyekId: kegiatan.proyekId, deletedAt: null },
      include: {
        anggota: {
          where: { deletedAt: null },
          include: { pegawai: { select: { id: true, namaLengkap: true, nip: true } } },
        },
      },
      orderBy: { code: 'asc' },
    });

    return rkAnggotaList.map((rka) => ({
      id: rka.id,
      kegiatanId,
      rkAnggotaId: rka.id,
      rkAnggota: rka,
    }));
  }

  /**
   * Membangun klausa WHERE Prisma dari KegiatanFilters domain.
   * Mendukung: proyekId, timId, search (OR code/name/description), scope, soft delete.
   */
  private buildWhere(filters: KegiatanFilters): Prisma.KegiatanWhereInput {
    const conditions: Prisma.KegiatanWhereInput[] = [];

    if (!filters.includeDeleted) {
      conditions.push({ deletedAt: null });
    }
    if (filters.proyekId) {
      conditions.push({ proyekId: filters.proyekId });
    }
    if (filters.timId) {
      conditions.push({ proyek: { rkKetua: { timId: filters.timId } } });
    }
    if (filters.search) {
      conditions.push({
        OR: [
          { code: { contains: filters.search, mode: 'insensitive' } },
          { name: { contains: filters.search, mode: 'insensitive' } },
          { description: { contains: filters.search, mode: 'insensitive' } },
        ],
      });
    }
    if (filters.scope) {
      conditions.push(buildKegiatanScopeWhere(filters.scope));
    }

    return conditions.length > 0 ? { AND: conditions } : {};
  }
}
