import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import {
  IKegiatanRKAnggotaRepository,
  AssignRKAnggotaDTO,
} from '@/core/repositories/IKegiatanRKAnggotaRepository';
import { KegiatanRKAnggota } from '@/core/entities/KegiatanRKAnggota';

export class PrismaKegiatanRKAnggotaRepository implements IKegiatanRKAnggotaRepository {
  constructor(private prisma: PrismaClient) {}

  private toDomain(data: any): KegiatanRKAnggota {
    return new KegiatanRKAnggota({
      id: data.id,
      kegiatanId: data.kegiatanId,
      rkAnggotaId: data.rkAnggotaId,
      createdAt: data.createdAt,
      updatedAt: data.updatedAt,
      deletedAt: data.deletedAt,
    });
  }

  async assign(data: AssignRKAnggotaDTO): Promise<KegiatanRKAnggota[]> {
    const existing = await this.prisma.kegiatanRKAnggota.findMany({
      where: {
        kegiatanId: data.kegiatanId,
        deletedAt: null,
        rkAnggotaId: { in: data.rkAnggotaIds },
      },
      select: { rkAnggotaId: true },
    });
    const existingIds = new Set(existing.map((e) => e.rkAnggotaId));
    const toAdd = data.rkAnggotaIds.filter((id) => !existingIds.has(id));

    if (toAdd.length > 0) {
      await this.prisma.kegiatanRKAnggota.createMany({
        data: toAdd.map((rkAnggotaId) => ({
          kegiatanId: data.kegiatanId,
          rkAnggotaId,
        })),
      });
    }

    return this.listByKegiatan(data.kegiatanId);
  }

  async unassign(kegiatanId: string, rkAnggotaId: string): Promise<void> {
    await this.prisma.kegiatanRKAnggota.updateMany({
      where: { kegiatanId, rkAnggotaId, deletedAt: null },
      data: { deletedAt: new Date() },
    });
  }

  async listByKegiatan(kegiatanId: string): Promise<KegiatanRKAnggota[]> {
    const rows = await this.prisma.kegiatanRKAnggota.findMany({
      where: { kegiatanId, deletedAt: null },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map((r) => this.toDomain(r));
  }

  async listByRKAnggota(rkAnggotaId: string): Promise<KegiatanRKAnggota[]> {
    const rows = await this.prisma.kegiatanRKAnggota.findMany({
      where: { rkAnggotaId, deletedAt: null },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map((r) => this.toDomain(r));
  }

  async findById(id: string): Promise<KegiatanRKAnggota | null> {
    const row = await this.prisma.kegiatanRKAnggota.findUnique({ where: { id } });
    return row ? this.toDomain(row) : null;
  }

  async findByPair(kegiatanId: string, rkAnggotaId: string): Promise<KegiatanRKAnggota | null> {
    const row = await this.prisma.kegiatanRKAnggota.findFirst({
      where: { kegiatanId, rkAnggotaId, deletedAt: null },
    });
    return row ? this.toDomain(row) : null;
  }
}
