/**
 * Modul: Repository: PrismaAktivitasLampiranRepository
 * Tanggung jawab: Implementasi Prisma untuk Aktivitas Lampiran Repository; filter soft delete.
 */

import { PrismaClient, JenisBahan, StatusLampiran } from '@/infrastructure/database/prisma/generated-client';
import {
  IAktivitasLampiranRepository,
  CreateLampiranDTO,
} from '@/core/repositories/IAktivitasLampiranRepository';
import { AktivitasLampiran } from '@/core/entities/AktivitasLampiran';
import { STATUS_AKTIVITAS_BUKTI_TERKUNCI } from '@/core/services/hapus-bukti-dukung';

export class PrismaAktivitasLampiranRepository implements IAktivitasLampiranRepository {
  constructor(private prisma: PrismaClient) {}

  private toDomain(row: any): AktivitasLampiran {
    return new AktivitasLampiran({
      id: row.id,
      aktivitasId: row.aktivitasId,
      jenis: row.jenis,
      judul: row.judul,
      url: row.url,
      filePath: row.filePath,
      originalFileName: row.originalFileName,
      mimeType: row.mimeType,
      sizeBytes: row.sizeBytes,
      status: row.status,
      catatanRevisi: row.catatanRevisi,
      verifiedById: row.verifiedById,
      verifiedAt: row.verifiedAt,
      uploadedById: row.uploadedById,
      storage: row.storage,
      driveFileId: row.driveFileId,
      driveOwnerPegawaiId: row.driveOwnerPegawaiId,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      deletedAt: row.deletedAt,
    });
  }

  async create(data: CreateLampiranDTO): Promise<AktivitasLampiran> {
    const row = await this.prisma.aktivitasLampiran.create({
      data: {
        aktivitasId: data.aktivitasId,
        jenis: data.jenis as JenisBahan,
        judul: data.judul,
        url: data.url ?? null,
        filePath: data.filePath ?? null,
        originalFileName: data.originalFileName ?? null,
        mimeType: data.mimeType ?? null,
        sizeBytes: data.sizeBytes ?? null,
        uploadedById: data.uploadedById ?? null,
        storage: data.filePath ? 'LOCAL' : 'LINK',
        status: 'PENDING',
      },
    });
    return this.toDomain(row);
  }

  async findById(id: string): Promise<AktivitasLampiran | null> {
    const row = await this.prisma.aktivitasLampiran.findUnique({ where: { id } });
    return row && !row.deletedAt ? this.toDomain(row) : null;
  }

  async findByAktivitasId(aktivitasId: string): Promise<AktivitasLampiran[]> {
    const rows = await this.prisma.aktivitasLampiran.findMany({
      where: { aktivitasId, deletedAt: null },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map((r) => this.toDomain(r));
  }

  async save(entity: AktivitasLampiran): Promise<AktivitasLampiran> {
    const j = entity.toJSON();
    const row = await this.prisma.aktivitasLampiran.update({
      where: { id: entity.id },
      data: {
        status: j.status as StatusLampiran,
        catatanRevisi: j.catatanRevisi,
        verifiedById: j.verifiedById,
        verifiedAt: j.verifiedAt ? new Date(j.verifiedAt) : null,
      },
    });
    return this.toDomain(row);
  }

  async softDeleteUnchanged(entity: AktivitasLampiran): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      const deleted = await tx.aktivitasLampiran.updateMany({
        where: {
          id: entity.id,
          status: entity.status as StatusLampiran,
          deletedAt: null,
          aktivitas: { status: { notIn: [...STATUS_AKTIVITAS_BUKTI_TERKUNCI] } },
        },
        data: { deletedAt: new Date() },
      });
      if (deleted.count !== 1) return false;
      await tx.stagedUpload.deleteMany({ where: { lampiranId: entity.id } });
      return true;
    });
  }

  async countApprovedByAktivitas(aktivitasId: string): Promise<number> {
    return this.prisma.aktivitasLampiran.count({
      where: { aktivitasId, status: 'APPROVED', deletedAt: null },
    });
  }

  async countPendingByAktivitas(aktivitasId: string): Promise<number> {
    return this.prisma.aktivitasLampiran.count({
      where: { aktivitasId, status: 'PENDING', deletedAt: null },
    });
  }

  async hasRejectedByAktivitas(aktivitasId: string): Promise<boolean> {
    const n = await this.prisma.aktivitasLampiran.count({
      where: { aktivitasId, status: 'REJECTED', deletedAt: null },
    });
    return n > 0;
  }
}
