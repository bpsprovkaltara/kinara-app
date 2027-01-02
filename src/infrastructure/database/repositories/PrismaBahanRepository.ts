/**
 * Modul: Repository: PrismaBahanRepository
 * Tanggung jawab: Implementasi Prisma untuk Bahan Repository; filter soft delete.
 *   - scope PERSONAL: hanya tampil ke createdById yang cocok dengan viewerPegawaiId.
 *   - scope UNIT: tampil ke semua anggota unit kerja.
 */

import { Prisma, PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import {
  IBahanRepository,
  CreateBahanDTO,
  UpdateBahanDTO,
  BahanFilters,
  AttachBahanDTO,
  BahanLinkRow,
} from '@/core/repositories/IBahanRepository';
import { claimStagedUpload } from '@/infrastructure/uploads/staged-upload-service';
import { Bahan } from '@/core/entities/Bahan';

const bahanInclude = {
  unitKerja: { select: { id: true, code: true, name: true } },
} as const;

const bahanLinkInclude = {
  bahan: { include: bahanInclude },
} as const;

function buildBahanWhere(filters: BahanFilters = {}) {
  const where: Record<string, unknown> = {};
  if (filters.unitKerjaId) where.unitKerjaId = filters.unitKerjaId;
  if (!filters.includeDeleted) where.deletedAt = null;

  const and: Record<string, unknown>[] = [];

  // Filter scope: jika ada viewerPegawaiId maka PERSONAL hanya terlihat oleh creator.
  if (filters.scope) {
    // Filter eksplisit berdasarkan scope yang diminta
    and.push({ scope: filters.scope });
    if (filters.scope === 'PERSONAL' && filters.viewerPegawaiId) {
      and.push({ createdById: filters.viewerPegawaiId });
    }
  } else if (filters.viewerPegawaiId) {
    // Tanpa filter scope: tampilkan UNIT + PERSONAL milik viewer
    and.push({
      OR: [
        { scope: 'UNIT' },
        { scope: 'PERSONAL', createdById: filters.viewerPegawaiId },
      ],
    });
  }

  if (filters.tag) {
    and.push({ tags: { has: filters.tag.trim().toLowerCase() } });
  }

  if (filters.search) {
    const q = filters.search.trim();
    and.push({
      OR: [
        { judul: { contains: q, mode: 'insensitive' } },
        { deskripsi: { contains: q, mode: 'insensitive' } },
        { tags: { has: q.toLowerCase() } },
      ],
    });
  }

  if (and.length) where.AND = and;
  return where;
}

export class PrismaBahanRepository implements IBahanRepository {
  constructor(private prisma: PrismaClient) {}

  private toDomain(data: {
    id: string;
    unitKerjaId: string;
    judul: string;
    deskripsi: string | null;
    url: string | null;
    filePath: string | null;
    mimeType: string | null;
    sizeBytes: bigint | null;
    tags: string[];
    scope: 'PERSONAL' | 'UNIT';
    faviconUrl: string | null;
    createdById: string | null;
    createdAt: Date;
    updatedAt: Date;
    deletedAt: Date | null;
    unitKerja?: { id: string; code: string; name: string };
  }): Bahan {
    return new Bahan({
      id: data.id,
      unitKerjaId: data.unitKerjaId,
      judul: data.judul,
      deskripsi: data.deskripsi,
      url: data.url,
      filePath: data.filePath,
      mimeType: data.mimeType,
      sizeBytes: data.sizeBytes,
      tags: data.tags ?? [],
      scope: data.scope,
      faviconUrl: data.faviconUrl,
      createdById: data.createdById,
      createdAt: data.createdAt,
      updatedAt: data.updatedAt,
      deletedAt: data.deletedAt,
      unitKerja: data.unitKerja,
    });
  }

  private toLink(row: {
    id: string;
    bahanId: string;
    catatan: string | null;
    addedAt: Date;
    bahan: Parameters<PrismaBahanRepository['toDomain']>[0];
  }): BahanLinkRow {
    const bahan = this.toDomain(row.bahan);
    return {
      id: row.id,
      bahanId: row.bahanId,
      catatan: row.catatan,
      addedAt: row.addedAt,
      bahan: bahan.toJSON(),
    };
  }

  async create(data: CreateBahanDTO): Promise<Bahan> {
    const create = (db: Prisma.TransactionClient, file?: { mimeType: string; sizeBytes: bigint }) =>
      db.bahan.create({
        data: {
          unitKerjaId: data.unitKerjaId,
          judul: data.judul,
          deskripsi: data.deskripsi,
          url: data.url,
          filePath: data.filePath,
          mimeType: file?.mimeType,
          sizeBytes: file?.sizeBytes,
          tags: data.tags ?? [],
          scope: data.scope ?? 'UNIT',
          faviconUrl: data.faviconUrl,
          createdById: data.createdById,
        },
        include: bahanInclude,
      });
    const { filePath } = data;
    if (filePath === undefined) return this.toDomain(await create(this.prisma));
    return this.prisma.$transaction(async (tx) => {
      const file = await claimStagedUpload(tx, filePath, data.createdById, null);
      return this.toDomain(await create(tx, file));
    });
  }

  async findById(id: string): Promise<Bahan | null> {
    const row = await this.prisma.bahan.findUnique({
      where: { id },
      include: bahanInclude,
    });
    return row && !row.deletedAt ? this.toDomain(row) : null;
  }

  async findAll(filters: BahanFilters = {}): Promise<Bahan[]> {
    const page = filters.page || 1;
    const limit = filters.limit || 20;

    const rows = await this.prisma.bahan.findMany({
      where: buildBahanWhere(filters),
      include: bahanInclude,
      orderBy: { updatedAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    });
    return rows.map((r) => this.toDomain(r));
  }

  async update(id: string, data: UpdateBahanDTO, pegawaiId?: string | null): Promise<Bahan> {
    const updateData: Record<string, unknown> = {};
    if (data.judul !== undefined) updateData.judul = data.judul;
    if (data.deskripsi !== undefined) updateData.deskripsi = data.deskripsi;
    if (data.url !== undefined) updateData.url = data.url;
    if (data.tags !== undefined) updateData.tags = data.tags;
    if (data.scope !== undefined) updateData.scope = data.scope;
    if (data.faviconUrl !== undefined) updateData.faviconUrl = data.faviconUrl;

    const update = (db: Prisma.TransactionClient) =>
      db.bahan.update({ where: { id }, data: updateData, include: bahanInclude });
    const { filePath } = data;
    if (filePath === undefined) return this.toDomain(await update(this.prisma));
    return this.prisma.$transaction(async (tx) => {
      const current = await tx.bahan.findUniqueOrThrow({ where: { id }, select: { filePath: true } });
      if (filePath !== current.filePath) {
        const file = filePath === null ? null : await claimStagedUpload(tx, filePath, pegawaiId, null);
        Object.assign(updateData, { filePath, mimeType: file?.mimeType ?? null, sizeBytes: file?.sizeBytes ?? null });
      }
      return this.toDomain(await update(tx));
    });
  }

  async softDelete(id: string): Promise<void> {
    await this.prisma.bahan.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  async count(filters: BahanFilters = {}): Promise<number> {
    return this.prisma.bahan.count({ where: buildBahanWhere(filters) });
  }

  async attachToProyek(proyekId: string, data: AttachBahanDTO): Promise<BahanLinkRow> {
    const row = await this.prisma.proyekBahan.upsert({
      where: { proyekId_bahanId: { proyekId, bahanId: data.bahanId } },
      create: {
        proyekId,
        bahanId: data.bahanId,
        catatan: data.catatan,
        addedById: data.addedById,
      },
      update: { catatan: data.catatan, addedById: data.addedById },
      include: bahanLinkInclude,
    });
    return this.toLink(row);
  }

  async listByProyek(proyekId: string, viewerPegawaiId: string): Promise<BahanLinkRow[]> {
    const rows = await this.prisma.proyekBahan.findMany({
      where: { proyekId, bahan: buildBahanWhere({ viewerPegawaiId }) },
      include: bahanLinkInclude,
      orderBy: { addedAt: 'desc' },
    });
    return rows.map((r) => this.toLink(r));
  }

  async detachFromProyek(proyekId: string, bahanId: string): Promise<void> {
    await this.prisma.proyekBahan.deleteMany({ where: { proyekId, bahanId } });
  }

  async attachToKegiatan(kegiatanId: string, data: AttachBahanDTO): Promise<BahanLinkRow> {
    const row = await this.prisma.kegiatanBahan.upsert({
      where: { kegiatanId_bahanId: { kegiatanId, bahanId: data.bahanId } },
      create: {
        kegiatanId,
        bahanId: data.bahanId,
        catatan: data.catatan,
        addedById: data.addedById,
      },
      update: { catatan: data.catatan, addedById: data.addedById },
      include: bahanLinkInclude,
    });
    return this.toLink(row);
  }

  async listByKegiatan(kegiatanId: string, viewerPegawaiId: string): Promise<BahanLinkRow[]> {
    const rows = await this.prisma.kegiatanBahan.findMany({
      where: { kegiatanId, bahan: buildBahanWhere({ viewerPegawaiId }) },
      include: bahanLinkInclude,
      orderBy: { addedAt: 'desc' },
    });
    return rows.map((r) => this.toLink(r));
  }

  async detachFromKegiatan(kegiatanId: string, bahanId: string): Promise<void> {
    await this.prisma.kegiatanBahan.deleteMany({ where: { kegiatanId, bahanId } });
  }

  async attachToTim(timId: string, data: AttachBahanDTO): Promise<BahanLinkRow> {
    const row = await this.prisma.timBahan.upsert({
      where: { timId_bahanId: { timId, bahanId: data.bahanId } },
      create: {
        timId,
        bahanId: data.bahanId,
        catatan: data.catatan,
        addedById: data.addedById,
      },
      update: { catatan: data.catatan, addedById: data.addedById },
      include: bahanLinkInclude,
    });
    return this.toLink(row);
  }

  async listByTim(timId: string, viewerPegawaiId: string): Promise<BahanLinkRow[]> {
    const rows = await this.prisma.timBahan.findMany({
      where: { timId, bahan: buildBahanWhere({ viewerPegawaiId }) },
      include: bahanLinkInclude,
      orderBy: { addedAt: 'desc' },
    });
    return rows.map((r) => this.toLink(r));
  }

  async detachFromTim(timId: string, bahanId: string): Promise<void> {
    await this.prisma.timBahan.deleteMany({ where: { timId, bahanId } });
  }

  async listDistinctTags(unitKerjaId: string, viewerPegawaiId: string, search?: string): Promise<string[]> {
    const q = search?.trim().toLowerCase() ?? '';
    const searchCondition = q
      ? Prisma.sql`AND STRPOS(LOWER(TRIM(tag)), ${q}) > 0`
      : Prisma.empty;

    const rows = await this.prisma.$queryRaw<{ tag: string }[]>`
      SELECT DISTINCT LOWER(TRIM(tag)) AS tag
      FROM bahan CROSS JOIN LATERAL UNNEST(tags) AS tag
      WHERE unit_kerja_id = ${unitKerjaId}
        AND deleted_at IS NULL
        AND (scope = 'UNIT' OR (scope = 'PERSONAL' AND created_by_id = ${viewerPegawaiId}))
        AND TRIM(tag) <> ''
        ${searchCondition}
      ORDER BY tag
      LIMIT 50
    `;

    return rows.map((row) => row.tag);
  }
}
