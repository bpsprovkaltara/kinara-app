import { PrismaClient, JenisBahan } from '@/infrastructure/database/prisma/generated-client';
import {
  IBahanRepository,
  CreateBahanDTO,
  UpdateBahanDTO,
  BahanFilters,
  AttachBahanDTO,
  BahanLinkRow,
} from '@/core/repositories/IBahanRepository';
import { Bahan } from '@/core/entities/Bahan';

const bahanInclude = {
  unitKerja: { select: { id: true, code: true, name: true } },
} as const;

const bahanLinkInclude = {
  bahan: { include: bahanInclude },
} as const;

export class PrismaBahanRepository implements IBahanRepository {
  constructor(private prisma: PrismaClient) {}

  private toDomain(data: any): Bahan {
    return new Bahan({
      id: data.id,
      unitKerjaId: data.unitKerjaId,
      jenis: data.jenis,
      judul: data.judul,
      deskripsi: data.deskripsi,
      url: data.url,
      filePath: data.filePath,
      mimeType: data.mimeType,
      sizeBytes: data.sizeBytes,
      tags: data.tags ?? [],
      createdById: data.createdById,
      createdAt: data.createdAt,
      updatedAt: data.updatedAt,
      deletedAt: data.deletedAt,
      unitKerja: data.unitKerja,
    });
  }

  private toLink(row: any): BahanLinkRow {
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
    const row = await this.prisma.bahan.create({
      data: {
        unitKerjaId: data.unitKerjaId,
        jenis: data.jenis as JenisBahan,
        judul: data.judul,
        deskripsi: data.deskripsi,
        url: data.url,
        filePath: data.filePath,
        mimeType: data.mimeType,
        sizeBytes: data.sizeBytes,
        tags: data.tags ?? [],
        createdById: data.createdById,
      },
      include: bahanInclude,
    });
    return this.toDomain(row);
  }

  async findById(id: string): Promise<Bahan | null> {
    const row = await this.prisma.bahan.findUnique({
      where: { id },
      include: bahanInclude,
    });
    return row && !row.deletedAt ? this.toDomain(row) : null;
  }

  async findAll(filters: BahanFilters = {}): Promise<Bahan[]> {
    const where: any = {};
    if (filters.unitKerjaId) where.unitKerjaId = filters.unitKerjaId;
    if (filters.jenis) where.jenis = filters.jenis;
    if (filters.search) {
      where.OR = [
        { judul: { contains: filters.search, mode: 'insensitive' } },
        { deskripsi: { contains: filters.search, mode: 'insensitive' } },
      ];
    }
    if (!filters.includeDeleted) where.deletedAt = null;

    const page = filters.page || 1;
    const limit = filters.limit || 20;

    const rows = await this.prisma.bahan.findMany({
      where,
      include: bahanInclude,
      orderBy: { updatedAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    });
    return rows.map((r) => this.toDomain(r));
  }

  async update(id: string, data: UpdateBahanDTO): Promise<Bahan> {
    const updateData: any = {};
    if (data.jenis !== undefined) updateData.jenis = data.jenis as JenisBahan;
    if (data.judul !== undefined) updateData.judul = data.judul;
    if (data.deskripsi !== undefined) updateData.deskripsi = data.deskripsi;
    if (data.url !== undefined) updateData.url = data.url;
    if (data.filePath !== undefined) updateData.filePath = data.filePath;
    if (data.mimeType !== undefined) updateData.mimeType = data.mimeType;
    if (data.sizeBytes !== undefined) updateData.sizeBytes = data.sizeBytes;
    if (data.tags !== undefined) updateData.tags = data.tags;

    const row = await this.prisma.bahan.update({
      where: { id },
      data: updateData,
      include: bahanInclude,
    });
    return this.toDomain(row);
  }

  async softDelete(id: string): Promise<void> {
    await this.prisma.bahan.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  async count(filters: BahanFilters = {}): Promise<number> {
    const where: any = {};
    if (filters.unitKerjaId) where.unitKerjaId = filters.unitKerjaId;
    if (filters.jenis) where.jenis = filters.jenis;
    if (!filters.includeDeleted) where.deletedAt = null;
    return this.prisma.bahan.count({ where });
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

  async listByProyek(proyekId: string): Promise<BahanLinkRow[]> {
    const rows = await this.prisma.proyekBahan.findMany({
      where: { proyekId, bahan: { deletedAt: null } },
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

  async listByKegiatan(kegiatanId: string): Promise<BahanLinkRow[]> {
    const rows = await this.prisma.kegiatanBahan.findMany({
      where: { kegiatanId, bahan: { deletedAt: null } },
      include: bahanLinkInclude,
      orderBy: { addedAt: 'desc' },
    });
    return rows.map((r) => this.toLink(r));
  }

  async detachFromKegiatan(kegiatanId: string, bahanId: string): Promise<void> {
    await this.prisma.kegiatanBahan.deleteMany({ where: { kegiatanId, bahanId } });
  }
}
